// plain: no grow-on-hover, a square hit area with a soft background instead.
const IconBtn = ({
  children,
  className,
  onClick,
  roundedFull,
  disabled,
  plain,
  title,
}) => {
  return (
    <button
      disabled={disabled}
      title={title}
      aria-label={title}
      type="button"
      onClick={(e) => {
        if (onClick) {
          onClick(e);
        }
      }}
      className={`${
        plain
          ? "p-2 hover:bg-gray-100 transition-colors flex"
          : "hover:scale-125 transition-transform"
      } red-focus-ring ${
        roundedFull ? "rounded-full" : plain ? "rounded-md" : "rounded"
      }  ${className && className}`}
    >
      {children}
    </button>
  );
};

export default IconBtn;
