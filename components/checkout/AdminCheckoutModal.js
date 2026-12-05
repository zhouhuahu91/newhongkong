import { useState, useRef, useEffect, useCallback } from "react";
// Component imports
import Modal from "@/components/Modal";
import IconBtn from "@/components/IconBtn";
import CloseIcon from "@/icons/CloseIcon";
import CashIcon from "@/icons/CashIcon";
import CreditCardIcon from "@/icons/CreditCardIcon";
import Cart from "@/components/cart/Cart";
// Hook imports
import { useCart } from "@/hooks/useCart";
import { useStoreInfo } from "@/hooks/useStoreInfo";
// Function imports
import { orderTotal } from "@/functions/ledger";
import euro from "@/functions/euro";
import getCurrentDate from "@/functions/getCurrentDate";
import getCurrentTime from "@/functions/getDigitalTime";
import getCurrentTimeInSeconds from "@/functions/getCurrentTimeInSeconds";
// Firebase imports
import { db } from "@/firebase/firebase";
import { addDoc, collection } from "firebase/firestore";

// Highest amount that can be typed as cash received: € 9.999,99.
const MAX_CASH = 999999;

// Amounts a customer is likely to hand over for `total` (cents): the total
// rounded up to the next €5, €10, €20, €50 and €100. €6,00 gives
// €10 · €20 · €50 · €100; €23,40 gives €25 · €30 · €40 · €50.
const suggestedAmounts = (total) => {
  if (total <= 0) return [];
  const amounts = [500, 1000, 2000, 5000, 10000]
    .map((step) => Math.ceil(total / step) * step)
    .filter((amount) => amount > total);
  return [...new Set(amounts)].sort((a, b) => a - b).slice(0, 4);
};

// Small label that shows the keyboard shortcut of a button.
const Key = ({ children, className = "border-gray-300 text-gray-500" }) => (
  <kbd
    className={`ml-1 rounded border px-1.5 font-sans text-[11px] font-normal leading-4 ${className}`}
  >
    {children}
  </kbd>
);

const AdminCheckoutModal = ({ open, setOpen }) => {
  const { cartState, dispatch } = useCart();
  const { storeFees } = useStoreInfo();

  const [processing, setProcessing] = useState(false);
  const [name, setName] = useState("");
  const [remarks, setRemarks] = useState("");
  const [errors, setErrors] = useState({});
  // Cash the customer hands over, in cents. Only used to show the change;
  // it is not saved, except as `cashAmount` for a split payment.
  const [cash, setCash] = useState(0);
  const panelRef = useRef(null);

  const total = orderTotal(cartState, storeFees);
  const change = cash - total;
  const short = cash > 0 && change < 0;

  // Start every checkout with an empty cash amount.
  useEffect(() => {
    if (open) setCash(0);
  }, [open]);

  const onSubmit = useCallback(
    async (paid, paymentMethodType, extra = {}) => {
      if (processing) return;
      setProcessing(true);
      const order = {
        ...cartState,
        name: name.length > 0 ? name : "asap",
        remarks,
        paid,
        paymentMethodType,
        // The day the money came in (the payment day used by reports).
        paidDate: paid ? getCurrentDate() : null,
        paymentMethod: "in_person",
        time: getCurrentTime(getCurrentTimeInSeconds()),
        total,
        canceled: false,
        printed: false,
        // We set ready true so that we know the order is placed locally
        ready: true,
        mailSent: false,
        completed: false,
        delivery: false,
        date: getCurrentDate(),
        createdAt: Date.now(),
        storeFees,
        // all this information below is useless but we add it just in case we break the app.
        saveRemarks: false,
        tel: "0252372902",
        email: "info@newhongkong.nl",
        postalcode: "2211EE",
        houseNumber: "13",
        addition: "",
        address: {},
        user: "guest",
        ...extra,
      };
      try {
        await addDoc(collection(db, "orders"), order);
        // If it is a succes we reset every state
        setName("");
        setRemarks("");
        setCash(0);
        setErrors({});
        // We clear the cart and close the modal
        dispatch({ type: "RESET_CART" });
        setOpen(false);
      } catch (e) {
        // If error we log the message.
        console.log(e.message);
      }
      setProcessing(false);
    },
    [processing, cartState, name, remarks, total, storeFees, dispatch, setOpen],
  );

  const payCard = () => onSubmit(true, "card");
  const payCash = () => onSubmit(true, "cash");
  const payLater = () => onSubmit(false, null);
  // Part cash, the rest by card.
  const paySplit = () => onSubmit(true, "split", { cashAmount: cash });

  // Keyboard: digits type the cash amount like a cash register (2000 = € 20,00),
  // P = pinnen, C = contant, N = niet betaald, Enter = contant (or the rest by
  // card when the cash is short). Inactive while typing a name or remarks and
  // while another modal (for example editing an item) is open on top.
  // It listens on window in the capture phase so it runs before the document
  // listeners of the menu page (the search steals focus on Backspace).
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }
      const ownOverlay = panelRef.current?.closest("[data-modal-overlay]");
      const targetOverlay =
        target instanceof Element && target.closest("[data-modal-overlay]");
      if (targetOverlay && targetOverlay !== ownOverlay) return;

      const handled = () => {
        e.preventDefault();
        e.stopPropagation();
      };

      if (/^[0-9]$/.test(e.key)) {
        handled();
        setCash((prev) => {
          const next = prev * 10 + Number(e.key);
          return next > MAX_CASH ? prev : next;
        });
        return;
      }
      if (e.key === "Backspace") {
        handled();
        setCash((prev) => Math.floor(prev / 10));
        return;
      }
      if (processing) return;
      const key = e.key.toLowerCase();
      if (key === "p") {
        handled();
        if (short) paySplit();
        else payCard();
      } else if (key === "c") {
        handled();
        payCash();
      } else if (key === "n") {
        handled();
        payLater();
      } else if (e.key === "Enter") {
        handled();
        if (short) paySplit();
        else payCash();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  });

  return (
    <Modal
      toggle={open}
      close={() => setOpen(false)}
      className="bg-white w-full max-w-5xl rounded-lg mx-2 overflow-hidden"
    >
      <div ref={panelRef}>
        <div className="flex p-4 justify-between items-center border-b shadow">
          <h1 className="font-semibold text-lg">Afrekenen</h1>
          <IconBtn onClick={() => setOpen(false)}>
            <CloseIcon />
          </IconBtn>
        </div>
        <div
          style={{ maxHeight: "calc(100vh - 120px)" }}
          className="overflow-auto bg-neutral-50 md:grid md:grid-cols-2"
        >
          {/* ********* ORDER ********* */}
          <div className="p-4 md:border-r">
            <Cart makeTotalBig />
            <div>
              <label htmlFor="name" className="text-gray-500 text-sm">
                Naam
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                id="name"
                placeholder="Optioneel"
                className="appearance-none my-0.5 border rounded-md w-full text-sm focus:outline-none red-focus-ring py-2 px-3"
              />
              <label htmlFor="name" className="text-red-400 text-sm">
                {errors.name}
              </label>
            </div>
            <div>
              <label htmlFor="remarks" className="text-sm text-gray-500">
                Opmerkingen
              </label>
              <textarea
                className={`h-20 appearance-none my-0.5 border rounded-lg w-full text-sm py-2 px-3 focus:outline-none red-focus-ring`}
                type="text"
                id="remarks"
                value={remarks}
                placeholder="Optioneel"
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>
          </div>
          {/* ********* PAYMENT ********* */}
          <div className="p-4 flex flex-col gap-3 bg-white">
            {/* Cash received and change. Click to clear. */}
            <button
              type="button"
              title="Wissen"
              onClick={() => setCash(0)}
              className="border rounded-lg px-4 py-3 text-left tabular-nums space-y-1"
            >
              <div className="flex justify-between">
                <span className="text-gray-500">Ontvangen</span>
                <span className={cash > 0 ? "" : "text-gray-400"}>
                  {euro(cash)}
                </span>
              </div>
              {cash > 0 && (
                <div className="flex justify-between font-semibold">
                  <span>{short ? "Tekort" : "Wisselgeld"}</span>
                  <span className={short ? "text-main" : "text-green-800"}>
                    {euro(Math.abs(change))}
                  </span>
                </div>
              )}
            </button>
            <div className="flex flex-wrap gap-2">
              {[total, ...suggestedAmounts(total)].map((amount, i) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setCash(amount)}
                  className={`text-sm px-3 py-1 rounded-full border ${
                    cash === amount && amount > 0
                      ? "border-main text-main"
                      : "text-gray-600 hover:border-gray-400"
                  }`}
                >
                  {i === 0 ? "Gepast" : euro(amount).replace(",00", "")}
                </button>
              ))}
            </div>

            <div className="flex-1" />

            {/* ********* PAY BUTTONS ********* */}
            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={processing}
                onClick={short ? paySplit : payCard}
                type="button"
                className="button bg-main text-white w-full gap-2 py-4"
              >
                <CreditCardIcon size="18" className="fill-white" />
                {short ? `Rest pinnen ${euro(-change)}` : "Pinnen"}
                <Key className="border-white/50 text-white">P</Key>
              </button>
              <button
                disabled={processing}
                onClick={payCash}
                type="button"
                className="button border w-full gap-2 py-4"
              >
                <CashIcon size="18" className="fill-green-800" /> Contant
                <Key>C</Key>
              </button>
            </div>
            <button
              disabled={processing}
              onClick={payLater}
              type="button"
              className="button border w-full gap-2 py-3 !shadow-none text-gray-700"
            >
              Niet betaald
              <Key>N</Key>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default AdminCheckoutModal;
