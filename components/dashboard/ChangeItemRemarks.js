import { useState } from "react";
// Component imports
import RemarkChips from "@/components/RemarkChips";
// Function imports
import translateRemark from "@/functions/translateRemark";
// Firebase imports
import { db } from "@/firebase/firebase";
import { doc, updateDoc } from "firebase/firestore";

const ChangeItemRemarks = ({ item, order }) => {
  const saved = item.remarks || "";
  // null means there are no changes, then we just show what is saved.
  const [draft, setDraft] = useState(null);
  const [focused, setFocused] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const remarks = draft ?? saved;
  const changed = remarks !== saved;

  const cancel = () => {
    setDraft(null);
    setError("");
  };

  // We only save when staff confirm. Without western letters in the remarks the
  // order can be printed automatically, so a half translated remark can't be saved.
  const save = async () => {
    setProcessing(true);
    setError("");
    try {
      await updateDoc(doc(db, `orders/${order.id}`), {
        cart: order.cart.map((x) =>
          x.id === item.id ? { ...x, remarks: remarks.trim() } : x
        ),
      });
      setDraft(null);
    } catch (e) {
      console.log(e);
      setError("Opslaan is niet gelukt, probeer het opnieuw.");
    }
    setProcessing(false);
  };

  return (
    <div className="ml-[13.5px]">
      {changed && saved && (
        <p className="text-xs text-gray-500 px-2 mt-1 whitespace-pre-wrap">
          Origineel: {saved}
        </p>
      )}
      <textarea
        onFocus={() => setFocused(true)}
        onChange={(e) => setDraft(e.target.value)}
        className="appearance-none my-0.5 w-full text-xs focus:outline-none p-2 bg-inherit"
        aria-label={`Opmerkingen ${item.name.nl}`}
        value={remarks}
        disabled={processing}
        rows="1"
        placeholder="opmerkingen"
      />
      {(saved || changed || focused) && !processing && (
        <RemarkChips
          remarks={remarks}
          suggestFor={saved}
          onToggle={(value) =>
            setDraft((prev) => translateRemark(prev ?? saved, saved, value))
          }
        />
      )}
      {changed && (
        <div className="flex space-x-2 my-2">
          <button
            type="button"
            onClick={cancel}
            disabled={processing}
            className="button border text-sm w-full disabled:opacity-50"
          >
            Annuleer
          </button>
          <button
            type="button"
            onClick={save}
            disabled={processing}
            className="button bg-main text-white text-sm w-full disabled:opacity-50"
          >
            Opslaan
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
};

export default ChangeItemRemarks;
