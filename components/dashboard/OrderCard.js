// React imports
import { useState, useEffect, useContext } from "react";
// Animation imports
import { motion, usePresence, PresenceContext } from "framer-motion";
// Firebase imports
import { db } from "@/firebase/firebase";
import { doc, updateDoc } from "firebase/firestore";
import { queuePrintJob } from "@/hooks/usePrintQueue";
// Hook imports
import { useAuth } from "@/hooks/useAuth";
import usePath from "@/hooks/usePath";

// Function imports
import euro from "@/functions/euro";
import getDigitalTime from "@/functions/getDigitalTime";
import getCurrentTimeInSeconds from "@/functions/getCurrentTimeInSeconds";
import getCurrentDate from "@/functions/getCurrentDate";
import { usesPaidDate, splitParts } from "@/functions/ledger";

// Component imports
import OrderModal from "@/components/dashboard/OrderModal";
import kroepoekIds from "@/data/options/kroepoek";
import DeliveryOrderModal from "@/components/dashboard/DeliveryOrderModal";
import DeleteOrderModal from "@/components/dashboard/DeleteOrderModal";
import IconBtn from "@/components/IconBtn";
import PrintIcon from "@/icons/PrintIcon";
import CheckIcon from "@/icons/CheckIcon";
import PedalBikeIcon from "@/icons/PedalBikeIcon";
import DeleteIcon from "@/icons/DeleteIcon";
import CloseIcon from "@/icons/CloseIcon";
import CreditCardIcon from "@/icons/CreditCardIcon";
import CookieIcon from "@/icons/CookieIcon";
import CashIcon from "@/icons/CashIcon";
import UndoIcon from "@/icons/UndoIcon";
import WarningIcon from "@/icons/WarningIcon";
import NoBagIcon from "@/icons/NoBagIcon";
import MapIcon from "@/icons/MapIcon";
import PaymentMethodType from "@/components/dashboard/PaymentMethodType";

const OrderCard = ({
  order,
  setLastSelectedOrder,
  lastSelectedOrder,
  isPrinting,
  printerBusy,
  firstInLine,
  printer,
  isNew = false,
}) => {
  const [open, setOpen] = useState(false);
  // A new order flashes a few times when it comes in. We keep it in local state so the
  // flash finishes even when the parent's isNew changes on the next snapshot.
  const [flash, setFlash] = useState(isNew);
  // We handle the exit ourselves instead of with framer's `exit` prop. With `exit`, a card
  // with a layoutId that moves to another column waits for the new card to release it,
  // which doesn't always happen, so a ghost card stayed behind in the old column.
  // On the dashboard, AnimatePresence passes `custom`: the IDs of all visible orders.
  // If this order is still one of them it only moved, so we remove it at once and
  // layoutId glides the new card in. Otherwise it fades out first.
  const [isPresent, safeToRemove] = usePresence();
  const presence = useContext(PresenceContext);
  const moving = !isPresent && presence?.custom?.has(order.id);
  const leaving = !isPresent && !moving;
  useEffect(() => {
    if (moving) safeToRemove?.();
  }, [moving, safeToRemove]);
  const [openDeleteOrderModal, setOpenDeleteOrderModal] = useState(false);
  const { user } = useAuth();
  const { atDashboard } = usePath();
  const [showMap, setShowMap] = useState(!atDashboard);
  // This bolean shows if the order are already tried auto printing or not.
  // If it already tried we don't want it to do it again to prevent infinite looping when printer is offline.
  const [autoPrint, setAutoPrint] = useState(true);
  // We want to show a cookie Icon if orders has kroepoek. ID of kroepoek
  const kroepoek = kroepoekIds;
  const orderHasKroepoek = order.cart
    .filter((item) => kroepoek.includes(item.id))
    .map((item) => item.id);

  // Order remarks or item remarks are shown in a strip at the bottom of the card.
  const hasNotes =
    order.remarks?.trim() || order.cart.some((item) => item.remarks);

  const destination = `${order.address.street}+${order.address.houseNumber}${
    order.address.addition ? `+${order.address.addition}` : ""
  }+${order.address.city}`;
  const origin = "havenstraat+13+2211EE+Noordwijkerhout+Nederland";
  const googleDirectionsLink = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=bicycling`;

  function truncateString(str) {
    if (str.length > 21) {
      return str.slice(0, 21) + "...";
    }
    return str;
  }

  // Check if this order is at the printer
  const sendOrderToPrinter = async (order) => {
    // If printer is offline we retunr
    if (!printer) return;
    // If printer already has this order inside it means it is printing it already.
    if (isPrinting) return;
    // If printer is printing different order.
    if (printerBusy) return;
    // If not we can add this order to the printer.
    // type let's the printer know what type of receipt we want
    await queuePrintJob(order.id, "order", order);
  };

  // There are a lot of reasons not to auto print an order.
  const autoPrintOrder = async (order) => {
    if (!printer) return; // If printer is offline we don't need to auto print
    if (isPrinting) return; // If order is already in process of being printed.
    if (printerBusy) return; // Printer is already in printing different order.
    if (order.delivery) return; // If order is for delivery
    if (!firstInLine) return; // if there is no first in line we return
    if (firstInLine.id !== order.id) return; // We don't want to send multiple orders to the kitchen when dashboard start up.
    // If order already auto printed before and didn't succeed we return
    if (!autoPrint) return;
    // If it passes all these test we can safely send the order to be printed
    setAutoPrint(false);
    try {
      await sendOrderToPrinter(order);
    } catch (error) {
      // Staff can still print the order by hand.
      console.error("Auto-print failed", error);
    }
  };

  useEffect(() => {
    autoPrintOrder(order);
    // autoPrintOrder is redefined every render; it only reads the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, printer, isPrinting, printerBusy, firstInLine, autoPrint]);

  return (
    <>
      {/* We use the modal card for the /delivery page and /dashboard page.*/}
      {/* Depending on where we are we open the correct modal. */}
      {atDashboard ? (
        <OrderModal
          printerBusy={printerBusy}
          open={open}
          setOpen={setOpen}
          order={order}
        />
      ) : (
        <DeliveryOrderModal open={open} setOpen={setOpen} order={order} />
      )}
      {/* This is the modal that popup when you try to delete an order.*/}
      <DeleteOrderModal
        open={openDeleteOrderModal}
        setOpen={setOpenDeleteOrderModal}
        order={order}
      />

      {/* This is the main component. */}
      {/* PresenceContext null: the exit is handled above, not by framer's layout/exit code. */}
      <PresenceContext.Provider value={null}>
        <motion.div
          // This is for the animation of the div.
          whileHover={{ scale: 1.03 }}
          // layoutId lets the card glide from its old column to its new one when the status changes.
          // "position" animates only the position, so the content doesn't stretch when column widths differ.
          layoutId={order.id}
          layout="position"
          // Only orders that just came in get an entrance animation.
          initial={isNew ? { opacity: 0, scale: 0.9 } : false}
          animate={
            leaving
              ? { opacity: 0, scale: 0.9, transition: { duration: 0.25 } }
              : { opacity: 1, scale: 1 }
          }
          onAnimationComplete={() => {
            if (leaving) safeToRemove?.();
          }}
          transition={{ type: "spring", stiffness: 500, damping: 35 }}
          // We want the order to bounce if the order is at New and we haven't intereacted with it
          className={`relative border ${
            order.paid ? "bg-green-50" : "bg-red-50"
          } rounded-xl col-span-12 sm:col-span-6 xl:col-span-4 overflow-hidden ${
            order.id === lastSelectedOrder?.id
              ? // Outer ring: the inset .selected shadow is covered by the notes strip.
                "border-main ring-1 ring-main"
              : "hover:shadow"
          } ${
            // If the paymentMethod is online and not paid yet it means user is in paying process.
            !order.paymentMethod === "online" && !order.paid
              ? "cursor-wait"
              : "cursor-pointer"
          }`}
          onClick={() => {
            if (atDashboard) {
              setLastSelectedOrder(order);
            }
            setOpen(true);
          }}
        >
          {/* Flash a ring around a new order. */}
          {flash && (
            <motion.span
              className="absolute inset-0 rounded-xl ring-4 ring-inset ring-main pointer-events-none z-10"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0, 1, 0, 1, 0] }}
              transition={{ duration: 2.4, ease: "easeInOut" }}
              onAnimationComplete={() => setFlash(false)}
            />
          )}
          {/* Less bottom padding when the notes strip follows. */}
          <div className={`p-4 ${hasNotes ? "pb-2" : ""}`}>
            <div className="flex items-center space-x-3 justify-between">
              {/* ***** THIS PART SHOWS THE NAME AND DELETE ICON ***** */}

              <div className="flex items-center gap-2">
                <div
                  className={`font-semibold text-2xl capitalize flex items-center gap-2 ${
                    order.canceled && "line-through"
                  }`}
                >
                  {truncateString(order.name)}
                </div>
                {/* We do not want to delete orders where the payment method is online. */}
                {!(order.paymentMethod === "online" && order.paid) &&
                  user?.admin && (
                    <IconBtn
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenDeleteOrderModal(true);
                      }}
                    >
                      <DeleteIcon className="fill-gray-100 hover:fill-main" />
                    </IconBtn>
                  )}
              </div>

              {/* ***** END PART NAME AND DELETE ICON ****** */}

              {/* ***** SHOWS PRINT, RECEIPT, CLOSE AND UNDO ICON ***** */}

              {/* If order is not printed we show the print icon */}
              {!order.printed && !isPrinting && (
                <IconBtn
                  // disable button if order is printing.
                  disabled={isPrinting}
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (atDashboard) {
                      setLastSelectedOrder(order);
                    }
                    sendOrderToPrinter(order);
                  }}
                >
                  <PrintIcon />
                </IconBtn>
              )}
              {/* If order is printing we show a spinner. */}
              {isPrinting && !order.printed && (
                <div
                  className={`rounded-full border-white border-t-main border-2 animate-spin w-5 h-5`}
                />
              )}
              {/* If order is rinted but not yet ready we show the shopping bag icon indicating... */}
              {/* the order is ready and packed. */}
              {order.printed && !order.ready && (
                <IconBtn
                  onClick={(e) => {
                    e.stopPropagation();
                    if (atDashboard) {
                      setLastSelectedOrder(order);
                    }
                    const ref = doc(db, `orders/${order.id}`);
                    updateDoc(ref, {
                      ready: true,
                    });
                  }}
                >
                  <CheckIcon className="fill-green-700" />
                </IconBtn>
              )}
              {/* If the order is ready and paid for but not yet completed we show... */}
              {/* the icon that indicates that it can be put on completed. */}
              {order.ready &&
                order.paid &&
                !order.completed &&
                order.printed && (
                  <IconBtn
                    onClick={(e) => {
                      e.stopPropagation();
                      if (atDashboard) {
                        setLastSelectedOrder(null);
                      }
                      const ref = doc(db, `orders/${order.id}`);
                      updateDoc(ref, {
                        completed: true,
                      });
                    }}
                  >
                    <CloseIcon className="fill-main" />
                  </IconBtn>
                )}
              {/* If the order is completed we show the icon that can remove the order from being completed. */}
              {order.completed && (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    if (atDashboard) {
                      setLastSelectedOrder(order);
                    }
                    const ref = doc(db, `orders/${order.id}`);
                    updateDoc(ref, {
                      completed: false,
                    });
                  }}
                >
                  <UndoIcon />
                </span>
              )}
            </div>

            {/* ***** END OF PRINT, RECEIPT, CLOSE AND UNDO ICON ***** */}

            <div className="flex justify-between items-end">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-xl font-semibold">
                    {order.time.includes(":") ? (
                      order.time
                    ) : (
                      <>
                        asap
                        <span className="text-xs ml-2">
                          {getDigitalTime(
                            getCurrentTimeInSeconds(new Date(order.createdAt)),
                          )}
                        </span>
                      </>
                    )}
                  </span>
                  {order.delivery && (
                    <a
                      href={googleDirectionsLink}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="flex red-focus-ring rounded"
                    >
                      <PedalBikeIcon className="hover:scale-125 transition-transform" />
                    </a>
                  )}
                  {!order.delivery && !order.bag && (
                    <NoBagIcon size="20" className="fill-main mb-0.5" />
                  )}
                  {orderHasKroepoek.some((id) => kroepoek.includes(id)) && (
                    <CookieIcon
                      size="22"
                      className={`${
                        orderHasKroepoek.includes("15")
                          ? "fill-main"
                          : "fill-yellow-500"
                      }`}
                    />
                  )}
                </div>
                {order.delivery && (
                  <span
                    className="text-sm flex items-center"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowMap((prev) => !prev);
                    }}
                  >
                    {order.address.street} {order.address.houseNumber}
                    {order.address.addition
                      ? `-${order.address.addition}`
                      : ""}{" "}
                    {/* <MapIcon size="20" className="mb-0.5 ml-1" /> */}
                  </span>
                )}
              </div>
              <div className="flex h-full items-center">
                <span className="text-xl font-semibold mr-3">
                  {euro(order.total)}
                </span>

                {/* ***** SHOWS A SPINNER IF ORDER ONLINE AND NOT PAID ***** */}
                {order.paymentMethod === "online" &&
                  !order.paid &&
                  !order.canceled && (
                    <div
                      className={`rounded-full border-white border-t-main border-2 animate-spin w-5 h-5`}
                    />
                  )}
                {/* ***** SHOWS A SPINNER IF ORDER ONLINE AND NOT PAID ***** */}

                {/* ***** SHOWS A WARNING ICON IF ORDER IS CANCELED ****** */}
                {order.paymentMethod === "online" &&
                  !order.paid &&
                  order.canceled && <WarningIcon className="fill-main" />}
                {/* ***** SHOWS A WARNING ICON IF ORDER IS CANCELED ****** */}

                {/* ***** IF PAYMEND METHOD IS in_person ****** */}
                {/* If method is in person we want to show 2 icons. one if customer pays with cash the other if.... */}
                {/* they pay with card. */}
                {/* We only show both if the paymentMethodType === null or === cash */}
                {order.paymentMethod === "in_person" && (
                  <div className="flex items-center">
                    {/* ***** CASH BUTTON ****** */}
                    {/* We only show both if not paid or === null, we show this one if its paid and === card */}
                    {(!order.paid ||
                      order.paymentMethodType === "cash" ||
                      order.paymentMethodType === null) && (
                      <IconBtn
                        onClick={(e) => {
                          e.stopPropagation();
                          if (atDashboard) {
                            setLastSelectedOrder(order);
                          }

                          if (order.paymentMethod === "online") return;
                          // Removes focus from this element. We do this so that we can still enter complete...
                          // If it is focused and we press enter it just toggle payed off.
                          document.activeElement.blur();
                          const ref = doc(db, `orders/${order.id}`);
                          updateDoc(ref, {
                            // if the order is already paid and you press this icon we should
                            // set payment method back to null
                            paymentMethodType: order.paid ? null : "cash",
                            paid: !order.paid,
                            // The day the money came in; cleared when unpaid.
                            paidDate: order.paid ? null : getCurrentDate(),
                          });
                        }}
                      >
                        <CashIcon
                          off={!order.paid}
                          className={`${
                            order.paid ? "fill-green-700" : "fill-main"
                          }`}
                        />
                      </IconBtn>
                    )}

                    {/* ***** END CASH BUTTON ***** */}
                    {/* We show this devider if order is not paid */}
                    {/* If the order is for delivery and the input comes not from dashboard the only option is cash */}
                    {/* customer can't pay with card when delivered at home */}
                    {/* but they can pay with card if they ordered it beforehand at the store. */}
                    {/* This means we don't need to show this devider if we are not at the dashboard */}
                    {!order.paid && atDashboard && <span>&nbsp;|&nbsp;</span>}
                    {/* ***** CARD ICON ***** */}
                    {/* This also means we don't need to show this payment method if we are not at the dashboard */}
                    {/* We only show both if not paid or === null, we show this one if its paid and === card */}
                    {(!order.paid ||
                      order.paymentMethodType === "card" ||
                      order.paymentMethodType === null) &&
                      atDashboard && (
                        <IconBtn
                          onClick={(e) => {
                            e.stopPropagation();
                            if (atDashboard) {
                              setLastSelectedOrder(order);
                            }
                            if (order.paymentMethod === "online") return;
                            // Removes focus from this element. We do this so that we can still enter complete...
                            // If it is focused and we press enter it just toggle payed off.
                            document.activeElement.blur();
                            const ref = doc(db, `orders/${order.id}`);
                            updateDoc(ref, {
                              // if the order is already paid and you press this icon we should
                              // set payment method back to null
                              paymentMethodType: order.paid ? null : "card",
                              paid: !order.paid,
                              // The day the money came in; cleared when unpaid.
                              paidDate: order.paid ? null : getCurrentDate(),
                            });
                          }}
                        >
                          <CreditCardIcon
                            off={!order.paid}
                            className={`${
                              order.paid ? "fill-green-700" : "fill-main"
                            }`}
                          />
                        </IconBtn>
                      )}

                    {/* ***** END CARD ICON ***** */}

                    {/* ***** SPLIT PAYMENT (part cash, rest by card) ***** */}
                    {/* Clicking it marks the order as not paid again. */}
                    {order.paid && order.paymentMethodType === "split" && (
                      <button
                        type="button"
                        title="Markeer als niet betaald"
                        className="flex items-center gap-1 text-xs text-green-800 rounded px-1 hover:bg-neutral-100"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (atDashboard) {
                            setLastSelectedOrder(order);
                          }
                          document.activeElement.blur();
                          updateDoc(doc(db, `orders/${order.id}`), {
                            paymentMethodType: null,
                            cashAmount: null,
                            paid: false,
                            paidDate: null,
                          });
                        }}
                      >
                        <CashIcon size="18" className="fill-green-700" />
                        {euro(splitParts(order).cash)}
                        <span>+</span>
                        <CreditCardIcon size="18" className="fill-green-700" />
                        {euro(splitParts(order).card)}
                      </button>
                    )}
                  </div>
                )}
                {/* ***** IF PAYMEND METHOD IS in_person ****** */}

                {/* If paymentMethod === "online" && paid we want to display the correct image... */}
                {/* ...depending on the paymentMethodTpye the customer used. */}
                {order.paymentMethod === "online" && order.paid && (
                  <div className="flex items-center">
                    <PaymentMethodType order={order} />
                  </div>
                )}
              </div>
            </div>
            {/* Paid on another day than the order day (e.g. prepaid in the store): */}
            {/* the order counts in that day's report, not in this day's. */}
            {/* Not shown on the delivery page: it's of no use to the delivery staff. */}
            {atDashboard &&
              usesPaidDate(order) &&
              order.paidDate &&
              order.paidDate !== order.date && (
                <div className="text-xs text-gray-500 mt-1">
                  Betaald op {order.paidDate.slice(0, 5)} · telt in rapport van
                  die dag
                </div>
              )}
          </div>
          {/* Notes as an edge-to-edge footer strip: order remarks first, then item remarks. */}
          {/* px-4 matches the card padding so the text lines up with the content above. */}
          {hasNotes && (
            <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 space-y-0.5">
              {order.remarks?.trim() && <div>{order.remarks}</div>}
              {order.cart.map((item) => {
                if (!item.remarks) return null;
                return (
                  <div key={item.id}>
                    <span className="font-semibold">{item.name.nl}:</span>{" "}
                    {item.remarks}
                  </div>
                );
              })}
            </div>
          )}
          {order.delivery && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: showMap ? 380 : 0 }}
              transition={{ ease: "easeInOut", duration: 0.4 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full"
            >
              {showMap && (
                <iframe
                  className="w-full h-full"
                  referrerPolicy="no-referrer-when-downgrade"
                  src={`https://www.google.com/maps/embed/v1/directions?key=${process.env.NEXT_PUBLIC_GOOGLEMAPS_API}&origin=${origin}&destination=${destination}&mode=bicycling&zoom=14`}
                  loading="lazy"
                  title="google maps"
                />
              )}
            </motion.div>
          )}
        </motion.div>
      </PresenceContext.Provider>
    </>
  );
};

export default OrderCard;
