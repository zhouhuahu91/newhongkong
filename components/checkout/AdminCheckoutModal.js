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
// rounded up to the next €5, €10, €20, €50 and €100, at most 3, and never
// more than €50 above the total. €6,00 gives €10 · €20 · €50; €34,60 gives
// €35 · €40 · €50.
const suggestedAmounts = (total) => {
  if (total <= 0) return [];
  const amounts = [500, 1000, 2000, 5000, 10000]
    .map((step) => Math.ceil(total / step) * step)
    .filter((amount) => amount > total && amount <= total + 5000);
  return [...new Set(amounts)].sort((a, b) => a - b).slice(0, 3);
};

// Types digits after the cash amount like a cash register: 20 + "00" = 2000.
const addDigits = (cash, digits) => {
  const next = Number(`${cash}${digits}`);
  return next > MAX_CASH ? cash : next;
};

const NUMPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "⌫"];

// Small label that shows the keyboard shortcut of a button.
const Key = ({ children, className = "border-gray-300 text-gray-500" }) => (
  <kbd
    className={`ml-1 whitespace-nowrap rounded border px-1.5 font-sans text-[11px] font-normal leading-4 ${className}`}
  >
    {children}
  </kbd>
);

// Small rounded button for quick amounts.
const Chip = ({ selected, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`text-sm px-3 py-1 rounded-full border focus:outline-none ${
      selected
        ? "border-main bg-main/10 text-main"
        : "text-gray-600 hover:border-gray-400"
    }`}
  >
    {children}
  </button>
);

const AdminCheckoutModal = ({ open, setOpen }) => {
  const { cartState, dispatch } = useCart();
  const { storeFees } = useStoreInfo();

  const [processing, setProcessing] = useState(false);
  const [name, setName] = useState("");
  const [remarks, setRemarks] = useState("");
  const [errors, setErrors] = useState({});
  // Naam and Opmerkingen are hidden behind a link until needed.
  const [showDetails, setShowDetails] = useState(false);
  // Cash the customer hands over, in cents. Only used to show the change;
  // it is not saved, except as `cashAmount` for a split payment.
  const [cash, setCash] = useState(0);
  const panelRef = useRef(null);
  const nameRef = useRef(null);

  const total = orderTotal(cartState, storeFees);
  const change = cash - total;
  const short = cash > 0 && change < 0;
  // The main (orange) action follows the cash amount: nothing entered means
  // pin, enough cash means contant, too little means the rest by pin.
  const primary = cash === 0 ? "card" : short ? "split" : "cash";

  // Start every checkout with an empty cash amount and the details closed.
  useEffect(() => {
    if (open) {
      setCash(0);
      setShowDetails(false);
      setErrors({});
    }
  }, [open]);

  const openDetails = () => {
    setShowDetails(true);
    setTimeout(() => nameRef.current?.focus(), 0);
  };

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
  // Part cash, the rest by card.
  const paySplit = () => onSubmit(true, "split", { cashAmount: cash });
  // Not paid needs a name, so we know who still owes.
  const payLater = () => {
    if (name.trim().length === 0) {
      setErrors({ name: "Vul een naam in voor niet betaald" });
      openDetails();
      return;
    }
    onSubmit(false, null);
  };
  const pay = { card: payCard, cash: payCash, split: paySplit };

  const pressPad = (key) => {
    if (key === "⌫") setCash((prev) => Math.floor(prev / 10));
    else setCash((prev) => addDigits(prev, key));
  };

  // Keyboard: digits type the cash amount like a cash register (2000 = € 20,00),
  // P = pinnen (the rest by pin when the cash is short), C = contant,
  // N = niet betaald, Enter = the orange main action. Inactive while typing a
  // name or remarks and while another modal (for example editing an item) is
  // open on top. It listens on window in the capture phase so it runs before
  // the document listeners of the menu page (the search steals focus on
  // Backspace).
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
        pressPad(e.key);
        return;
      }
      if (e.key === "Backspace") {
        handled();
        pressPad("⌫");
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
        pay[primary]();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  });

  // Pinnen and Contant keep their place; the one Enter will press is orange.
  // Pinnen becomes "Rest pinnen" when the cash is short.
  const cardIsPrimary = primary !== "cash";
  const payButtons = [
    {
      isPrimary: cardIsPrimary,
      onClick: short ? paySplit : payCard,
      Icon: CreditCardIcon,
      iconColor: "fill-gray-700",
      label: short ? `Rest pinnen ${euro(-change)}` : "Pinnen",
      key: "P",
    },
    {
      isPrimary: !cardIsPrimary,
      onClick: payCash,
      Icon: CashIcon,
      iconColor: "fill-green-800",
      label: "Contant",
      key: "C",
    },
  ];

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
          className="overflow-auto bg-neutral-50 md:grid md:grid-cols-[2fr_3fr]"
        >
          {/* ********* ORDER ********* */}
          <div className="py-4 md:border-r">
            <Cart makeTotalBig />
            {/* mx-4 lines these up with the cart lines above. */}
            <div className="mx-4">
              {!showDetails ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={openDetails}
                    className="px-3 py-1 text-xs  font-medium rounded-md border border-gray-300 hover:bg-gray-100 red-focus-ring"
                  >
                    naam en opmerking
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <label htmlFor="name" className="text-gray-500 text-sm">
                      Naam
                    </label>
                    <input
                      ref={nameRef}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errors.name) setErrors({});
                      }}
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
                </>
              )}
            </div>
          </div>
          {/* ********* PAYMENT ********* */}
          <div className="p-4 flex flex-col gap-3 bg-white">
            {/* ********* CASH RECEIVED AND CHANGE (click to clear) ********* */}
            <button
              type="button"
              title="Wissen"
              onClick={() => setCash(0)}
              className="border rounded-lg px-4 py-3 text-left tabular-nums focus:outline-none"
            >
              <div className="flex justify-between">
                <span className="text-gray-500">Ontvangen</span>
                <span className={cash > 0 ? "" : "text-gray-400"}>
                  {euro(cash)}
                </span>
              </div>
              <div className="flex justify-between items-baseline mt-1 min-h-[2.5rem]">
                {cash > 0 && (
                  <>
                    <span className="text-xl">
                      {short ? "Tekort" : "Wisselgeld"}
                    </span>
                    <span
                      className={`text-4xl font-semibold ${
                        short ? "text-main" : "text-green-800"
                      }`}
                    >
                      {euro(Math.abs(change))}
                    </span>
                  </>
                )}
              </div>
            </button>

            {/* ********* QUICK AMOUNTS ********* */}
            <div className="flex flex-wrap gap-2">
              {[total, ...suggestedAmounts(total)].map((amount, i) => (
                <Chip
                  key={amount}
                  selected={cash === amount && amount > 0}
                  onClick={() => setCash(amount)}
                >
                  {i === 0 ? "Gepast" : euro(amount).replace(",00", "")}
                </Chip>
              ))}
            </div>

            {/* ********* NUMBER PAD ********* */}
            <div className="grid grid-cols-3 gap-2">
              {NUMPAD.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => pressPad(key)}
                  className="border rounded-md py-2 text-lg tabular-nums hover:bg-neutral-50 active:bg-neutral-100 focus:outline-none"
                >
                  {key}
                </button>
              ))}
            </div>

            <div className="flex-1" />

            {/* ********* PAY BUTTONS ********* */}
            <div className="flex gap-2">
              {payButtons.map(
                ({ isPrimary, onClick, Icon, iconColor, label, key }) => (
                  <button
                    key={key}
                    disabled={processing}
                    onClick={onClick}
                    type="button"
                    className={`button flex-1 gap-2 py-4 px-3 whitespace-nowrap ${
                      isPrimary ? "bg-main text-white" : "border"
                    }`}
                  >
                    <Icon
                      size="18"
                      className={isPrimary ? "fill-white" : iconColor}
                    />
                    {label}
                    <Key
                      className={
                        isPrimary
                          ? "border-white/50 text-white"
                          : "border-gray-300 text-gray-500"
                      }
                    >
                      {isPrimary ? `${key} · ↵` : key}
                    </Key>
                  </button>
                ),
              )}
              {/* Niet betaald: kept small, full name on hover. */}
              <button
                disabled={processing}
                onClick={payLater}
                type="button"
                title="Niet betaald"
                aria-label="Niet betaald"
                className="button border px-4 py-4 text-gray-600"
              >
                NB
                <Key>N</Key>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default AdminCheckoutModal;
