// React imports
import { useState, useEffect, useContext, createContext } from "react";
// Function imports
import getCurrentDate from "@/functions/getCurrentDate";
import getCurrentTimeInSeconds from "@/functions/getCurrentTimeInSeconds";
import getDigitalTime from "@/functions/getDigitalTime";
import getURL from "@/functions/getURL";
import isDeliveryNoticeActive from "@/functions/isDeliveryNoticeActive";
import calculateDeliveryFees from "@/functions/calculateDeliveryFees";
// Hook imports
import { useCart } from "@/hooks/useCart";
// Firebase imports
import { db } from "@/firebase/firebase";
import { doc, onSnapshot } from "firebase/firestore";
import axios from "axios";

// First we create a context
const storeInfoContext = createContext();

// We export this context so we can use it in other components.
export const useStoreInfo = () => {
  return useContext(storeInfoContext);
};

// This Hook provides store data to all pages suchs as closing hours, phone number, etc.
const useStoreProvider = () => {
  const { cartState, dispatch } = useCart();
  // Information that we store in state we can let admins change.
  const [storeInfo, setStoreInfo] = useState({
    // True if store is open today. Defaults to true.
    open: true,
    // True if we are open for Delivery. Defaults to true.
    openForDelivery: false,
    // True if asap is available.
    asap: false,
    // The time that the store opens. Defaults to "16:00".
    openingTime: 16 * 3600,
    // The time that the store closes. Defaults to "21:00".
    closingTime: 73800, // 20:30
    // The time we start to deliver. Defaults to "17:00".
    startTimeDelivery: 17 * 3600,
    // The time we stop to deliver. Defaults to "21:00".
    endTimeDelivery: 70200, // 19:30
  });
  const [storeFees, setStoreFees] = useState({
    // The transaction fee. Defaults to 30 cents
    transactionFee: 30,
    // Delivery fee. Defaults to 250 cents
    deliveryFee: 250,
    // Minimum order amount. Defaults to 2000 cents.
    minimumOrderAmount: 2000,
    // Plastic bag fee. Defaults to 10 cents.
    plasticBagFee: 10,
  });
  const [notifications, setNotifications] = useState(false);
  const [printer, setPrinter] = useState(true);
  const [currentDate, setCurrentDate] = useState(getCurrentDate());
  const [currentDay, setCurrentDay] = useState(new Date().getDay());
  const [currentTimeInSeconds, setCurrentTimeInSeconds] = useState(
    getCurrentTimeInSeconds(),
  );

  const [liveMessage, setLiveMessage] = useState("");
  // True as long as we announce that we stopped delivering.
  const [showDeliveryNotice, setShowDeliveryNotice] = useState(false);
  // Chips that admins can use to fill in the remarks of a dish: [{ key, value }].
  const [remarkTranslations, setRemarkTranslations] = useState([]);
  const URL = getURL();

  // These variables are just fixed and can't be changed by admin.
  // Users can order from 8 am while store is still closed.
  const preorderTime = 8 * 3600;

  // True if users can start placing orders.
  const openingSoon =
    currentTimeInSeconds > preorderTime &&
    currentTimeInSeconds < storeInfo.openingTime &&
    storeInfo.open;

  // True if we are closing soon to warn users..
  // In this case it is 30 minutes before closing time.
  // Also only is true when we are still open otherwise we are closed of course.
  const closingSoon =
    currentTimeInSeconds > storeInfo.closingTime - 1800 &&
    currentTimeInSeconds < storeInfo.closingTime &&
    storeInfo.open;

  // The remaining minutes untill we close.
  const remainingMinutes = Math.ceil(
    (storeInfo.closingTime - currentTimeInSeconds) / 60,
  );

  // True if we are closed. // Uncomment this when going in production.
  const closed =
    currentTimeInSeconds > storeInfo.closingTime ||
    currentTimeInSeconds < preorderTime ||
    !storeInfo.open;

  // We stopped delivering on 1 January 2027, whatever the store settings say.
  // /api/createorder refuses delivery orders as well.
  const deliveryAvailable = false;

  const digitalClosingTime = getDigitalTime(storeInfo.closingTime);
  const digitalOpeningTime = getDigitalTime(storeInfo.openingTime);
  const digitalCurrentTime = getDigitalTime(currentTimeInSeconds);

  // This useEffect update the currentTime every minute.
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTimeInSeconds(getCurrentTimeInSeconds());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  // This useEffect fetches the currentDate and currentDay from the server.
  useEffect(() => {
    const fetchCurrentDate = async () => {
      try {
        const { data } = await axios.get(`${URL}/api/fetchdate`);
        // If the dates are the same it means the users pc date is not wrong.
        if (currentDate !== data.currentDate) {
          setCurrentDate(data.currentDate);
        }
        // The same for day.
        if (currentDay !== data.day) {
          setCurrentDay(data.day);
        }
      } catch (e) {
        console.log(e);
      }
    };

    fetchCurrentDate();

    const fetchDatesInterval = setInterval(() => {
      fetchCurrentDate();
      // We refetch the dates every 10 minute.
    }, 600000);

    return () => clearInterval(fetchDatesInterval);
  }, []);

  // A cart saved in localStorage can still be set to delivery, so we switch it to pick up.
  useEffect(() => {
    if (!deliveryAvailable && cartState.delivery !== false) {
      dispatch({ type: "SET_DELIVERY", payload: false });
    }
  }, [deliveryAvailable, cartState.delivery, dispatch]);

  // Set in an effect, because the pages are prerendered with the date of the build.
  useEffect(() => {
    setShowDeliveryNotice(isDeliveryNoticeActive(currentDate));
  }, [currentDate]);

  // // Fetches the store settings from server.
  // // We need new store info every day.
  useEffect(() => {
    const ref = doc(db, "general/settings");
    const unsubscribe = onSnapshot(ref, async (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setStoreInfo({ ...data.openingHours[currentDay] });
        setLiveMessage(data.liveMessage);
        setRemarkTranslations(data.remarkTranslations || []);
      }
    });

    return () => {
      unsubscribe();
    };
    // We refetch if the current date changes.
  }, [currentDate, currentDay]);

  // minimumOrderAmout and deliveryFee depends on the postalcode.
  useEffect(() => {
    // If there is no address in the cart we don't do anything.
    if (!cartState.address.postalcode) return;
    const deliveryFees = calculateDeliveryFees(cartState.address.postalcode);

    setStoreFees((prev) => ({
      ...prev,
      minimumOrderAmount: deliveryFees.minimum,
      deliveryFee: deliveryFees.fee,
    }));
  }, [cartState.address]);

  return {
    storeInfo,
    storeFees,
    currentTimeInSeconds,
    openingSoon,
    closingSoon,
    remainingMinutes,
    closed,
    deliveryAvailable,
    showDeliveryNotice,
    liveMessage,
    remarkTranslations,
    digitalClosingTime,
    digitalOpeningTime,
    digitalCurrentTime,
    currentDay,
    currentDate,
    notifications,
    setNotifications,
    printer,
    setPrinter,
  };
};

// We create the provider that we can rap our components.
export const StoreInfoProvider = ({ children }) => {
  const value = useStoreProvider();
  return (
    <storeInfoContext.Provider value={value}>
      {children}
    </storeInfoContext.Provider>
  );
};
