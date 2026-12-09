// React imports
import { useEffect, useState } from "react";
import useI18n from "@/hooks/useI18n";
// Hook imports
import { useStoreInfo } from "@/hooks/useStoreInfo";
// Component imports
import IconBtn from "@/components/IconBtn";
// Icon imports
import InfoIcon from "@/icons/InfoIcon";
import CloseIcon from "@/icons/CloseIcon";

const Banner = () => {
  const [show, setShow] = useState(true);
  const [bannerMessage, setBannerMessage] = useState("");
  // Which kind of message is shown. Used to re-show the banner when it changes.
  const [bannerType, setBannerType] = useState("");

  const {
    openingSoon,
    closingSoon,
    remainingMinutes,
    closed,
    digitalClosingTime,
    digitalOpeningTime,
    currentTimeInSeconds,
    liveMessage,
    deliveryAvailable,
  } = useStoreInfo();
  const t = useI18n();

  useEffect(() => {
    const [type, message] = (() => {
      switch (true) {
        case liveMessage.length > 0:
          return ["live", liveMessage];
        case closed:
          return [
            "closed",
            t.store_closed(digitalOpeningTime, digitalClosingTime),
          ];
        case closingSoon:
          return ["closingSoon", t.store_closing_soon(remainingMinutes)];
        case !deliveryAvailable:
          return ["deliveryClosed", t.closed_for_delivery];
        case openingSoon:
          return ["openingSoon", t.store_open_soon(digitalOpeningTime)];
        default:
          return ["", ""];
      }
    })();
    setBannerType(type);
    setBannerMessage(message);
  }, [
    digitalOpeningTime,
    digitalClosingTime,
    closed,
    openingSoon,
    closingSoon,
    currentTimeInSeconds,
    remainingMinutes,
    liveMessage,
    deliveryAvailable,
    t,
  ]);

  // Show the banner again when the kind of message changes, even if it was dismissed.
  // A live message counts as new whenever its text changes.
  useEffect(() => {
    setShow(true);
  }, [bannerType, liveMessage]);

  return (
    <>
      {show && bannerMessage && (
        <div className="bg-amber-50 py-2 px-4 flex items-center justify-between space-x-2">
          <div className="flex space-x-2 items-center">
            <span className="w-6 h-6">
              <InfoIcon className="fill-main" />
            </span>
            <span className="font-normal">{bannerMessage}</span>
          </div>
          <IconBtn onClick={() => setShow(false)}>
            <CloseIcon />
          </IconBtn>
        </div>
      )}
    </>
  );
};

export default Banner;
