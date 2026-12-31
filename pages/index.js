// Next.js imports
import Image from "next/image";
import Link from "next/link";
// Hook imports
import useI18n from "@/hooks/useI18n";
import { useStoreInfo } from "@/hooks/useStoreInfo";
// Icon imports
import ForkAndSpoonIcon from "@/icons/ForkAndSpoonIcon";

// A corner ornament in the style of a Chinese fret (回纹) window lattice.
// It is drawn for the top left corner; rotate it for the other corners.
const FretCorner = ({ className }) => (
  <svg
    viewBox="0 0 48 48"
    className={`fill-none stroke-white/50 ${className}`}
    strokeWidth="1.5"
    aria-hidden="true"
  >
    <path d="M1 47V1h46" />
    <path d="M8 47V8h39" />
    <path d="M15 34V15h19v12h-12v-5h6" />
  </svg>
);

// Wraps content so it fades up into view, `delay` in milliseconds.
const Reveal = ({ delay = 0, className = "", children }) => (
  <div
    className={`animate-fade-up motion-reduce:animate-none ${className}`}
    style={{ animationDelay: `${delay}ms` }}
  >
    {children}
  </div>
);

const Home = () => {
  // This hook provides translations for the different languages.
  const t = useI18n();
  const {
    closed,
    openingSoon,
    digitalOpeningTime,
    digitalClosingTime,
    showDeliveryNotice,
  } = useStoreInfo();

  // The status line under the title, e.g. "Vandaag geopend tot 20:30".
  const status = closed
    ? t.home_closed
    : openingSoon
      ? t.home_opens_at(digitalOpeningTime)
      : t.home_open_until(digitalClosingTime);

  return (
    <div className="relative min-h-[calc(100svh-4rem)] overflow-hidden flex items-center justify-center px-8 py-16">
      {/* ********* BACKGROUND ********* */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none select-none"
      >
        {/* A soft light in the middle and darker edges give the flat color some depth.
            The mask fades it out at the top, so it meets the header without a seam. */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 45%, rgba(255,255,255,0.10), transparent 55%), radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(80,20,10,0.25))",
            maskImage: "linear-gradient(to bottom, transparent, black 30%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent, black 30%)",
          }}
        />
        {/* The logo, faint, tilted and partly off-screen. */}
        <div className="absolute -right-[19vw] -bottom-[8vw] md:-right-[2vw] md:-bottom-[8vw] w-[95vw] md:w-[48vw] aspect-[56/50] -rotate-12 animate-sway motion-reduce:animate-none">
          {/* logo.svg is the vector logo (from logo.ai) with a white fill. */}
          <Image
            src="/logo.svg"
            layout="fill"
            alt=""
            priority
            className="opacity-[0.08]"
          />
        </div>
        {/* A thin frame with fret corners, like a Chinese poster. */}
        <div className="absolute inset-3 md:inset-8 border border-white/25">
          <FretCorner className="absolute -top-px -left-px w-8 md:w-12" />
          <FretCorner className="absolute -top-px -right-px w-8 md:w-12 rotate-90" />
          <FretCorner className="absolute -bottom-px -right-px w-8 md:w-12 rotate-180" />
          <FretCorner className="absolute -bottom-px -left-px w-8 md:w-12 -rotate-90" />
        </div>
      </div>

      {/* ********* CONTENT ********* */}
      <div className="relative flex flex-col items-center">
        {/* Tagline */}
        <Reveal delay={100}>
          <div className="flex items-center gap-3">
            <span className="hidden md:block h-px w-10 bg-white/50" />
            <p className="max-w-[16rem] md:max-w-none text-center text-[10px] md:text-xs leading-relaxed uppercase tracking-[0.3em] text-white/80">
              {t.home_tagline}
            </p>
            <span className="hidden md:block h-px w-10 bg-white/50" />
          </div>
        </Reveal>

        {/* Title: Chinese calligraphy next to the English name. */}
        <div className="mt-10 md:mt-14 flex items-center gap-4 md:gap-9">
          <Reveal delay={300} className="shrink-0">
            {/* An svg so we do not have to load a font just for the title. */}
            <div className="relative w-[78px] md:w-[150px] aspect-[185/283]">
              <Image
                src="/title_chinese.svg"
                layout="fill"
                alt="新香港酒楼"
                priority
              />
            </div>
          </Reveal>
          <Reveal delay={450} className="self-stretch">
            <div className="h-full w-px bg-white/40" />
          </Reveal>
          <Reveal delay={600}>
            <h1 className="font-medium uppercase leading-[0.92] tracking-tight text-white text-[2.85rem] md:text-[5.5rem]">
              New
              <br /> Hong
              <br /> Kong
            </h1>
          </Reveal>
        </div>

        {/* Opening status */}
        <Reveal
          delay={900}
          className="mt-14 md:mt-16 flex flex-col items-center"
        >
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              {!closed && (
                <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-60 animate-ping motion-reduce:animate-none" />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  closed ? "bg-white/40" : "bg-white"
                }`}
              />
            </span>
            <span className="text-sm text-white/90">{status}</span>
          </div>
          {showDeliveryNotice && (
            <p className="mt-2 max-w-xs text-center text-sm text-white/90">
              {t.home_delivery_stopped}
            </p>
          )}
        </Reveal>

        {/* This button pushes to the menu where users can order. */}
        <Reveal delay={1050} className="mt-5">
          <Link href="/menu">
            <a className="flex items-center gap-3 rounded-full bg-cream px-8 py-3 text-main shadow-lg shadow-black/10 transition-transform hover:scale-[1.04] focus:outline-none focus-visible:ring-4 focus-visible:ring-white/40">
              <ForkAndSpoonIcon className="fill-main" />
              <span className="text-sm font-semibold uppercase tracking-[0.2em] text-main">
                {/* When closed you can still browse the menu, but not order. */}
                {closed ? t.home_view_menu : t.order}
              </span>
            </a>
          </Link>
        </Reveal>
      </div>
    </div>
  );
};

export default Home;
