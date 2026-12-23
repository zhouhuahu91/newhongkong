// Hook imports
import { useAuth } from "@/hooks/useAuth";
import { useStoreInfo } from "@/hooks/useStoreInfo";
// Function imports
import { hasRemark } from "@/functions/toggleRemark";
import { suggestedFirst } from "@/functions/translateRemark";

// Admins only: shows the key of each translation and passes the value to onToggle.
// suggestFor: optional text, translations that are mentioned in it are shown first.
const RemarkChips = ({ remarks, onToggle, suggestFor }) => {
  const { user } = useAuth();
  const { remarkTranslations } = useStoreInfo();

  if (!user?.admin || !remarkTranslations.length) return null;

  return (
    <div className="flex flex-wrap gap-2 my-1">
      {suggestedFirst(remarkTranslations, suggestFor).map(({ key, value }) => {
        const selected = hasRemark(remarks, value);
        return (
          <button
            key={key}
            type="button"
            title={value}
            aria-pressed={selected}
            onClick={() => onToggle(value)}
            className={`text-sm px-3 py-1 rounded-full border red-focus-ring ${
              selected
                ? "border-main bg-main/10 text-main"
                : "bg-white text-gray-600 hover:border-gray-400"
            }`}
          >
            {key}
          </button>
        );
      })}
    </div>
  );
};

export default RemarkChips;
