// React imports
import { useState } from "react";
// Component imports
import Modal from "@/components/Modal";
import IconBtn from "@/components/IconBtn";
import SubmitButton from "@/components/SubmitButton";
import CloseIcon from "@/icons/CloseIcon";
import DeleteIcon from "@/icons/DeleteIcon";
import LanguageIcon from "@/icons/LanguageIcon";
// Hook imports
import { useStoreInfo } from "@/hooks/useStoreInfo";
// Firebase imports
import { db } from "@/firebase/firebase";
import { doc, updateDoc } from "firebase/firestore";

const hasDuplicates = (list) => new Set(list).size !== list.length;

// Lets admins manage the chips that are shown below the remarks of a dish.
const RemarkTranslationsModal = () => {
  const { remarkTranslations } = useStoreInfo();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);

  // We edit a copy, so closing without saving discards the changes.
  const openModal = () => {
    setRows(
      remarkTranslations.length ? remarkTranslations : [{ key: "", value: "" }]
    );
    setError("");
    setOpen(true);
  };

  const updateRow = (index, change) =>
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...change } : row))
    );

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const translations = rows
      .map(({ key, value }) => ({ key: key.trim(), value: value.trim() }))
      .filter(({ key, value }) => key || value);

    if (translations.some(({ key, value }) => !key || !value)) {
      return setError("Fill in both the button text and the translation.");
    }
    if (
      hasDuplicates(translations.map(({ key }) => key)) ||
      hasDuplicates(translations.map(({ value }) => value))
    ) {
      return setError("Every button text and translation must be unique.");
    }

    setProcessing(true);
    try {
      await updateDoc(doc(db, "general/settings"), {
        remarkTranslations: translations,
      });
      setOpen(false);
    } catch (e) {
      console.log(e);
      setError("Saving failed, please try again.");
    }
    setProcessing(false);
  };

  const inputClassName =
    "appearance-none border rounded-md w-full min-w-0 text-sm py-2 px-3 red-focus-ring";

  return (
    <>
      <IconBtn className="mr-2" title="Remark translations" onClick={openModal}>
        <LanguageIcon />
      </IconBtn>
      <Modal
        toggle={open}
        close={() => setOpen(false)}
        className="bg-white max-w-md w-full mx-2 rounded-lg overflow-hidden"
      >
        <form className="bg-white w-full" onSubmit={onSubmit}>
          <div className="flex justify-between p-4 shadow border-b">
            <h1 className="text-xl font-semibold">Remark translations</h1>
            <IconBtn title="Close" onClick={() => setOpen(false)}>
              <CloseIcon />
            </IconBtn>
          </div>
          <div
            style={{ maxHeight: "calc(100vh - 200px)" }}
            className="bg-neutral-50 p-4 overflow-auto"
          >
            {rows.map((row, index) => (
              <div key={index} className="flex items-center space-x-2 mb-2">
                <input
                  value={row.key}
                  onChange={(e) => updateRow(index, { key: e.target.value })}
                  aria-label="Button text"
                  placeholder="zonder saus"
                  className={inputClassName}
                />
                <input
                  value={row.value}
                  onChange={(e) => updateRow(index, { value: e.target.value })}
                  aria-label="Translation"
                  placeholder="不要汁"
                  className={inputClassName}
                />
                <IconBtn
                  title="Delete"
                  onClick={() =>
                    setRows((prev) => prev.filter((_, i) => i !== index))
                  }
                >
                  <DeleteIcon />
                </IconBtn>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setRows((prev) => [...prev, { key: "", value: "" }])
              }
              className="button border w-full bg-white"
            >
              Add translation
            </button>
            {error && (
              <p role="alert" className="text-sm text-red-400 mt-2">
                {error}
              </p>
            )}
          </div>
          <div className="p-4 border-t flex space-x-4">
            <button
              onClick={() => setOpen(false)}
              type="button"
              className="w-8/12 border button"
            >
              Cancel
            </button>
            <SubmitButton processing={processing}>Save</SubmitButton>
          </div>
        </form>
      </Modal>
    </>
  );
};

export default RemarkTranslationsModal;
