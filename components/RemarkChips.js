// Hook imports
import { useAuth } from "@/hooks/useAuth";
import { useStoreInfo } from "@/hooks/useStoreInfo";
// Function imports
import toggleRemark, { hasRemark } from "@/functions/toggleRemark";

// Admins only: shows the key of each translation and puts the value in the remarks.
const RemarkChips = ({ remarks, setRemarks }) => {
  const { user } = useAuth();
  const { remarkTranslations } = useStoreInfo();

  if (!user?.admin || !remarkTranslations.length) return null;

  return (
    <div className="flex flex-wrap gap-2 my-1">
      {remarkTranslations.map(({ key, value }) => {
        const selected = hasRemark(remarks, value);
        return (
          <button
            key={key}
            type="button"
            title={value}
            aria-pressed={selected}
            onClick={() => setRemarks((prev) => toggleRemark(prev, value))}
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
