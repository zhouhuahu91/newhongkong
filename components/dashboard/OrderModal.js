// React imports
import { Fragment, useState } from "react";
// Component imports
import DatePicker from "react-datepicker";
import Modal from "@/components/Modal";
import IconBtn from "@/components/IconBtn";
import EmailReadIcon from "@/icons/EmailReadIcon";
import CloseIcon from "@/icons/CloseIcon";
import ChangeItemRemarks from "@/components/dashboard/ChangeItemRemarks";
import Switch from "@/components/Switch";
import CreateCustomerReceipt from "@/components/dashboard/CreateCustomerReceipt";
import ExtraKroepoek from "@/components/dashboard/ExtraKroepoek";
// Function imports
import euro from "@/functions/euro";
import getDigitalTime from "@/functions/getDigitalTime";
import getCurrentDate from "@/functions/getCurrentDate";
import getCurrentTimeInSeconds from "@/functions/getCurrentTimeInSeconds";
import { orderTotal, usesPaidDate, splitParts } from "@/functions/ledger";
// Firebase imports
import { db } from "@/firebase/firebase";
import { doc, updateDoc } from "firebase/firestore";

const checkboxStyling =
  "form-checkbox p-2 rounded shadow border-gray-300 text-main focus:ring-red-200 focus:ring-offset-0 cursor-pointer";

const OrderModal = ({ open, setOpen, order, printerBusy }) => {
  const [remarks, setRemarks] = useState(order.remarks);
  const [time, setTime] = useState(order.time);
  const [tel, setTel] = useState(order.tel);
  const [tip, setTip] = useState(order.tip);
  const [formattedTip, setFormattedTip] = useState(euro(order.tip));
  // Cash part of a split payment (part cash, the rest by pin), in cents.
  const [cashAmount, setCashAmount] = useState(order.cashAmount || 0);
  const [formattedCash, setFormattedCash] = useState(
    euro(order.cashAmount || 0),
  );

  // Reference to the order in firestire
  const ref = doc(db, `orders/${order.id}`);

  // I need to convert the dutch date of e.g. 01-01-2024 a new date.
  const convertDate = (d) => {
    const parts = d.split("-");
    return new Date(parts[2], parts[1] - 1, +parts[0]);
  };

  const getMonthKey = (d) => {
    const [, mm, yyyy] = d.split("-");
    return `${yyyy}-${mm}`;
  };

  const convertToUTCDate = (d) => {
    // Input format: "dd-mm-yyyy"
    const [day, month, year] = d.split("-");

    // Date.UTC(year, monthIndex, day)
    // month - 1 because JS months are 0-indexed (0 = Jan, 11 = Dec)
    return Date.UTC(Number(year), Number(month) - 1, Number(day));
  };

  // Split payment is only offered for pick-up orders paid in the store.
  // Delivery orders are always paid in full (cash) at the door.
  const isSplit = order.paid && order.paymentMethodType === "split";
  const canSplit =
    order.paymentMethod === "in_person" &&
    !order.delivery &&
    !order.canceled &&
    (order.paid === false || isSplit);
  const validCash = cashAmount > 0 && cashAmount < order.total;
  const pinAmount = splitParts({ ...order, cashAmount }).card;

  const resetCash = () => {
    setCashAmount(order.cashAmount || 0);
    setFormattedCash(euro(order.cashAmount || 0));
  };

  return (
    <Modal
      toggle={open}
      close={() => {
        setOpen(false);
      }}
      className=" max-w-md w-full mx-2 bg-white rounded-lg overflow-hidden"
    >
      {/* THE HEADER OF THE MODAL */}
      <div className="flex items-center justify-between p-4 shadow border-b">
        <h2 className={`text-xl font-bold ${order.canceled && "text-main"}`}>
          {order.name} {order.canceled && "(GEANNULEERD)"}
        </h2>
        <IconBtn
          onClick={() => {
            setOpen(false);
          }}
        >
          <CloseIcon />
        </IconBtn>
      </div>

      {/* HERE ARE ALL THE ITEM IN THE CART */}
      <div
        style={{ maxHeight: "calc(100vh - 265px)" }}
        className="p-4 overflow-y-scroll bg-neutral-50"
      >
        <div className="p-4 bg-white rounded-lg border">
          {order.cart.map((item) => {
            return (
              <Fragment key={item.id}>
                <div className="flex mt-2">
                  <span className="min-w-[10px] max-w-[10px]">{item.qwt}</span>
                  <div className="flex-grow mx-3">
                    <div>
                      <span>{item.name.nl}</span>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">
                        {item.description.nl}
                      </span>
                    </div>
                  </div>
                  <div className="justify-self-end">
                    <span>{euro(item.price)}</span>
                  </div>
                </div>
                <ChangeItemRemarks item={item} order={order} />
              </Fragment>
            );
          })}
          <div className="border-t mt-4">
            <div className="flex justify-between mt-4">
              <span>subtotaal</span>
              <span>{euro(order.cart.reduce((x, y) => x + y.price, 0))}</span>
            </div>
            {/* Only orders for delivery are shown but just in case we check if the order is delivery or not. */}
            {order.delivery && (
              <div className="flex justify-between mt-2">
                <span>bezorgkosten</span>
                <span>{euro(order.storeFees.deliveryFee)}</span>
              </div>
            )}
            {order.paymentMethod === "online" && (
              <div className="flex justify-between mt-2">
                <span>transactiekosten</span>
                <span>{euro(order.storeFees.transactionFee)}</span>
              </div>
            )}
            {/* Just in case bag slips through for delivery. */}
            {!order.delivery && (
              <div className="flex justify-between mt-2">
                <span>tasje</span>
                <span className="flex items-center">
                  {order.paymentMethod === "in_person" && (
                    <Switch
                      onClick={() => {
                        // Removes or adds the bag to the order
                        updateDoc(ref, {
                          bag: !order.bag,
                          total: orderTotal({
                            ...order,
                            bag: !order.bag,
                          }),
                        });
                      }}
                      toggle={order.bag}
                      className="mr-3"
                    />
                  )}
                  {euro(order.storeFees.plasticBagFee)}
                </span>
              </div>
            )}
          </div>

          {/* This is the cointainer for the tip. */}
          <div className="mt-4 border-t">
            <div className="flex justify-between mt-4">
              <span>fooi</span>
              <input
                value={formattedTip}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, ""); // Remove non-digits
                  const number = value === "" ? 0 : parseInt(value, 10);
                  setFormattedTip(euro(number));
                  setTip(number);
                }}
                className="text-right appearance-none focus:outline-none bg-inherit"
                onBlur={() => {
                  updateDoc(ref, {
                    tip: tip,
                    total: orderTotal({ ...order, tip: tip }),
                  });
                }}
              />
            </div>
            {/* This is the container for the total cost*/}
            <div className="flex justify-between my-2">
              <span className="">totaal</span>
              <span className="">{euro(order.total)}</span>
            </div>
          </div>
        </div>

        {/* THE FORM TO ALTER USER DATA STARTS HERE */}
        <div className="mt-4">
          <div className="flex flex-col mt-2">
            <label htmlFor="remarks" className={`text-sm text-gray-500`}>
              Opmerkingen
            </label>
            <textarea
              className={`h-20 appearance-none my-0.5 border rounded-lg w-full text-sm py-2 px-3 focus:outline-none red-focus-ring`}
              type="text"
              id="remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              onBlur={() => updateDoc(ref, { remarks: remarks })}
            />
          </div>
          <ExtraKroepoek order={order} setRemarks={setRemarks} />
          <label htmlFor="time" className="text-gray-500 text-sm">
            Tijd
          </label>
          <input
            className="appearance-none my-0.5 border rounded-md w-full text-sm focus:outline-none red-focus-ring py-2 px-3"
            value={time}
            id="time"
            onChange={(e) => setTime(e.target.value)}
            onBlur={() => updateDoc(ref, { time: time })}
          />
          <span className="text-gray-500 text-sm">Datum</span>
          <DatePicker
            className="appearance-none focus:outline-none red-focus-ring border w-full my-0.5 py-2 px-3 text-sm rounded-md"
            dateFormat="dd-MM-yyyy"
            calendarStartDay={1}
            selected={convertDate(order.date)}
            onChange={(date) => {
              const newDate = getCurrentDate(date);
              updateDoc(ref, {
                date: newDate,
              });
              const oldMonth = getMonthKey(order.date);
              const newMonth = getMonthKey(newDate);
              if (oldMonth === newMonth) return;
              const d1 = convertToUTCDate(newDate);
              const d2 = convertToUTCDate(order.date);
              const diffMs = d1 - d2;
              const updatedCreatedAt = order.createdAt + diffMs;
              updateDoc(ref, {
                createdAt: updatedCreatedAt,
              });
            }}
            inline
          />
          <label htmlFor="tel" className="text-gray-500 text-sm">
            Telefoonnummer
          </label>
          <input
            className="appearance-none my-0.5 border rounded-md w-full text-sm focus:outline-none red-focus-ring py-2 px-3"
            value={tel}
            id="tel"
            onChange={(e) => setTel(e.target.value)}
            onBlur={() => updateDoc(ref, { tel: tel })}
          />
          <h1 className="text-sm text-gray-500">Vaste gegevens</h1>
          <div className="bg-white p-3 border rounded-md">
            <div className="flex flex-col">
              <span className="text-sm text-gray-500">Besteltijd:</span>
              <span className="text-sm">
                {getDigitalTime(
                  getCurrentTimeInSeconds(new Date(order.createdAt)),
                )}
              </span>
            </div>
            {/* The payment day: the day this order counts in the reports. */}
            {/* Moving the order (Datum) doesn't change it. Orders paid before */}
            {/* paidDate existed fall back to the order day. */}
            {usesPaidDate(order) && (
              <div className="flex flex-col mt-2">
                <span className="text-sm text-gray-500">Betaald op:</span>
                <DatePicker
                  className="appearance-none focus:outline-none red-focus-ring border w-full my-0.5 py-1 px-2 text-sm rounded-md"
                  dateFormat="dd-MM-yyyy"
                  calendarStartDay={1}
                  selected={convertDate(order.paidDate || order.date)}
                  maxDate={new Date()}
                  onChange={(date) => {
                    if (!date) return;
                    updateDoc(ref, { paidDate: getCurrentDate(date) });
                  }}
                />
              </div>
            )}
            {order.delivery && (
              <div className="flex flex-col mt-2">
                <span className="text-sm text-gray-500">Adres:</span>
                <span className="text-sm">
                  {order.address.street} {order.address.houseNumber}
                  {order.addition}
                </span>
                <span className="text-sm">
                  {order.address.postalcode} {order.address.city}
                </span>
              </div>
            )}
            <div className="flex flex-col mt-2">
              <span className="text-sm text-gray-500">Email:</span>
              <div className="flex items-center space-x-2">
                <span className="text-sm">{order.email}</span>
                {order.mailSent && (
                  <EmailReadIcon size="18" className="fill-green-700" />
                )}
              </div>
            </div>
          </div>
          {/* ***** SPLIT PAYMENT: part cash, the rest by pin ***** */}
          {canSplit && (
            <div className="m-2">
              <p className="text-sm mb-2 mx-1">
                {isSplit
                  ? "De klant heeft deels contant en deels met pin betaald."
                  : "Betaalt de klant deels contant en de rest met pin? Vul het contante bedrag in."}
              </p>
              <div className="bg-white p-3 border rounded-md text-sm tabular-nums space-y-1">
                <div className="flex justify-between items-center">
                  <label htmlFor="cashAmount">Contant</label>
                  <input
                    id="cashAmount"
                    value={formattedCash}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, "");
                      const number = value === "" ? 0 : parseInt(value, 10);
                      setFormattedCash(euro(number));
                      setCashAmount(number);
                    }}
                    onBlur={() => {
                      // A paid split order saves a changed amount right away.
                      if (!isSplit) return;
                      if (!validCash) return resetCash();
                      if (cashAmount !== order.cashAmount) {
                        updateDoc(ref, { cashAmount });
                      }
                    }}
                    className="text-right appearance-none border rounded-md py-1 px-2 w-28 focus:outline-none red-focus-ring"
                  />
                </div>
                <div className="flex justify-between">
                  <span>Pin</span>
                  <span className={validCash ? "" : "text-gray-400"}>
                    {euro(validCash ? pinAmount : 0)}
                  </span>
                </div>
              </div>
              {isSplit ? (
                <button
                  className="button w-full border text-sm hover:shadow-lg bg-white mt-2"
                  onClick={() => {
                    updateDoc(ref, {
                      paid: false,
                      paymentMethodType: null,
                      cashAmount: null,
                      paidDate: null,
                    });
                    setCashAmount(0);
                    setFormattedCash(euro(0));
                  }}
                >
                  Zet op niet betaald
                </button>
              ) : (
                <button
                  disabled={!validCash}
                  className="button w-full border text-sm hover:shadow-lg bg-white mt-2 disabled:opacity-50 disabled:hover:shadow-none"
                  onClick={() => {
                    updateDoc(ref, {
                      paid: true,
                      paymentMethodType: "split",
                      cashAmount,
                      paidDate: getCurrentDate(),
                    });
                  }}
                >
                  Betaald: contant + pin
                </button>
              )}
            </div>
          )}
          {order.paid === false && (
            <div className="m-2">
              <p className="text-sm mb-2 mx-1">
                De bestelling is nog niet betaald. Als de klant op rekening
                betaalt, druk dan op de knop hieronder.
              </p>
              <button
                className="button w-full border text-sm hover:shadow-lg bg-white"
                onClick={() => {
                  updateDoc(ref, {
                    paid: true,
                    paymentMethod: "online",
                    paymentMethodType: "op rekening",
                    paidDate: null,
                  });
                }}
              >
                Betaald op rekening
              </button>
            </div>
          )}
          <div className="my-2">
            <button
              className="button w-full border text-white text-sm hover:shadow-lg bg-main"
              onClick={() => {
                updateDoc(ref, {
                  canceled: !order.canceled,
                  printed: false,
                  ready: false,
                });
              }}
            >
              {order.canceled
                ? "Annulering ongedaan maken"
                : "Annuleer bestelling"}
            </button>
          </div>
          {order.paid === true && order.paymentMethodType === "op rekening" && (
            <div className="m-2">
              <p className="text-sm mb-2 mx-1">
                De klant heeft op rekening betaald. Klopt dat niet, druk dan op
                de knop hieronder om dit te corrigeren.
              </p>
              <button
                className="button w-full border text-sm hover:shadow-lg bg-white"
                onClick={() => {
                  updateDoc(ref, {
                    paid: false,
                    paymentMethod: "in_person",
                    paymentMethodType: null,
                    paidDate: null,
                  });
                }}
              >
                Zet op niet betaald
              </button>
            </div>
          )}
        </div>
      </div>

      {/* THE LAST PART IS TO CHECK AND UNCHECK THINGS WITHOUT IMPACTING PRINTING AND SUCH */}
      <div className="py-2 px-4 flex justify-evenly shadow border-t">
        <div className="flex items-center space-x-1">
          <input
            className={checkboxStyling}
            type="checkbox"
            id="printed"
            checked={order.printed}
            onChange={() => {
              updateDoc(ref, {
                printed: !order.printed,
              });
            }}
          />
          <label className="cursor-pointer text-sm" htmlFor="printed">
            geprint
          </label>
        </div>
        <div className="flex items-center space-x-1">
          <input
            className={checkboxStyling}
            type="checkbox"
            id="ready"
            checked={order.ready}
            onChange={() => {
              updateDoc(ref, {
                ready: !order.ready,
              });
            }}
          />
          <label className="cursor-pointer text-sm" htmlFor="ready">
            klaar
          </label>
        </div>
        <CreateCustomerReceipt order={order} printerBusy={printerBusy} />
      </div>
    </Modal>
  );
};

export default OrderModal;
