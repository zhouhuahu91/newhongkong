// Remarks are entries separated by a comma (western or Chinese) or a new line.
// We only match whole entries, so "不要" is not found inside "不要汁".
const entryRegex = (value) => {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[,，\\n])[^\\S\\n]*${escaped}[^\\S\\n]*(?=[,，\\n]|$)`);
};

export const hasRemark = (remarks, value) =>
  entryRegex(value).test(remarks || "");

// Adds the value to the remarks, or removes it if it is already there.
const toggleRemark = (remarks, value) => {
  const current = remarks || "";
  const match = current.match(entryRegex(value));

  if (!match) {
    return current.trim() ? `${current.trimEnd()}, ${value}` : value;
  }

  const before = current.slice(0, match.index);
  const after = current.slice(match.index + match[0].length);
  // The match includes the separator in front of it. The first entry has none,
  // so there we remove the separator behind it.
  return match[1] ? before + after : after.replace(/^[,，\n]\s*/, "");
};

export default toggleRemark;
