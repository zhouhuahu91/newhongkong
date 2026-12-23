import toggleRemark, { hasRemark } from "./toggleRemark";

// Toggles a translation in the draft of a remark that a customer typed.
// original is the remark as it is saved on the order.
const translateRemark = (draft, original, value) => {
  const saved = original || "";
  const current = draft || "";
  const needsTranslation =
    /\p{Script=Latin}/u.test(saved) && !hasRemark(saved, value);

  // The first translation replaces the text of the customer.
  if (needsTranslation && current === saved) return value;

  const next = toggleRemark(current, value);
  // Without any translation left we go back to the text of the customer.
  return needsTranslation && !next.trim() ? saved : next;
};

// Puts the translations first whose key is mentioned in the text.
export const suggestedFirst = (translations, text) => {
  const lowerCaseText = (text || "").toLowerCase();
  const isMentioned = ({ key }) => lowerCaseText.includes(key.toLowerCase());
  return [
    ...translations.filter(isMentioned),
    ...translations.filter((translation) => !isMentioned(translation)),
  ];
};

export default translateRemark;
