// React imports
import Head from "next/head";
import { useState, useEffect, useRef } from "react";
import { LayoutGroup, AnimatePresence } from "framer-motion";
// Hook imports
import { useStoreInfo } from "@/hooks/useStoreInfo";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/router";
// Component imports
import Header from "@/components/dashboard/DashboardHeader";
import OrderCard from "@/components/dashboard/OrderCard";
import Spinner from "@/components/Spinner";
import DeleteTimeSlotModal from "@/components/dashboard/DeleteTimeSlotModal";
import ToolTip from "@/components/ToolTip";
import PrintIcon from "@/icons/PrintIcon";
import IconBtn from "@/components/IconBtn";
import Switch from "@/components/Switch";
import AlarmIcon from "@/icons/AlarmIcon";
import LastItemAddedToCart from "@/components/dashboard/LastItemAddedToCart";
// Firebase imports
import { db } from "@/firebase/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
} from "firebase/firestore";
// Fucntion imports
import euro from "@/functions/euro";
import { isOpenOrder, summarize } from "@/functions/ledger";
import usePrintQueue, { clearPrintJobs } from "@/hooks/usePrintQueue";

const Dashboard = () => {
  const router = useRouter();
  const { currentDate, notifications, setNotifications, printer, setPrinter } =
    useStoreInfo();
  const { user } = useAuth();
  // We store all orders here
  const [orders, setOrders] = useState([]);
  // IDs of orders we have already shown, and the IDs that arrived in the latest snapshot.
  // Only the latter get an entrance animation.
  const seenOrderIds = useRef(new Set());
  const [newOrderIds, setNewOrderIds] = useState(new Set());
  // We need to keep score of the orders length to know when we play a new order sound.
  const [ordersLength, setOrdersLength] = useState(0);
  const openOrders = orders.filter(isOpenOrder).length;
  // Audio will be stored here
  const [audio, setAudio] = useState(null);

  // Show orders that are completed or not.
  const [showCompletedTakeAway, setShowCompletedTakeAway] = useState(false);
  const [showCompletedDelivery, setShowCompletedDelivery] = useState(false);
  const [showCanceledOrders, setShowCanceledOrders] = useState(false);
  // Dashboard displays the orders made on this date.
  const [date, setDate] = useState(currentDate);
  // This state holds the id of the last selected order.
  const [lastSelectedOrder, setLastSelectedOrder] = useState(null);
  // The job currently in the printer.
  // Should never be more than one.
  const { jobs: printJobs } = usePrintQueue();

  const totalTips = summarize(orders).totals.deliveryTips;

  // IDs of the orders shown in any column. A card that leaves one column but is still in
  // this set has only moved, so it shouldn't fade out (OrderCard reads this on exit).
  const visibleOrderIds = new Set(
    orders
      .filter((order) => {
        if (!order.printed) return !order.canceled || showCanceledOrders;
        if (!order.ready) return true;
        if (!order.completed) return true;
        return order.delivery ? showCompletedDelivery : showCompletedTakeAway;
      })
      .map((order) => order.id),
  );

  // After 5 min we reset the current date to the current date.
  // Usefull because sometimes we look for a order in the past but forget to reset the date
  // Back to the current date and miss now incoming orders.
  useEffect(() => {
    let timer = null;
    if (currentDate !== date) {
      timer = setTimeout(() => {
        setDate(currentDate);
      }, 300000);
    }
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [currentDate, date]);

  // listen for enter key with useEffect
  useEffect(() => {
    if (!lastSelectedOrder) return;

    const handleKeyDown = async (e) => {
      if (e.key !== "Enter") return;

      const order = orders.find((x) => x.id === lastSelectedOrder.id);
      if (!order) return;

      const ref = doc(db, `orders/${order.id}`);

      if (order.printed && order.ready && order.paid) {
        await updateDoc(ref, { completed: true });
        setLastSelectedOrder(null);
        return;
      }

      if (order.printed) {
        await updateDoc(ref, { ready: true });
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [lastSelectedOrder, orders]);

  useEffect(() => {
    // We only need to sounds the audio when there are orders that are not printed
    const newOrders = orders.filter((order) => !order.printed);
    // If the current orders count is bigger than the length of orders
    if (ordersLength > newOrders.length) {
      return setOrdersLength(newOrders.length);
    }
    // If this is true we play the audio and set the new orders counts.
    if (newOrders.length > ordersLength && audio) {
      if (notifications) {
        audio.play();
      }
      setOrdersLength(newOrders.length);
    }
  }, [audio, ordersLength, orders, notifications]);

  useEffect(() => {
    setAudio(new Audio("/handoff.mp3"));
  }, []);

  useEffect(() => {
    const q = query(collection(db, "orders"), where("date", "==", date));
    // The first snapshot (page load or date change) should not animate every card in.
    let firstSnapshot = true;
    const unsubscribe = onSnapshot(q, (snapshot) => {
      // Skip malformed orders (e.g. an empty doc from a bad createorder request)
      // so one bad doc can't crash the whole dashboard.
      const data = snapshot.docs
        .map((doc) => ({ ...doc.data(), id: doc.id }))
        .filter((order) => {
          const valid =
            Array.isArray(order.cart) && typeof order.time === "string";
          if (!valid) console.warn("Skipping malformed order", order.id);
          return valid;
        });
      // We seperate the orders in delivery and pick up.
      const deliveryOrders = data.filter((order) => order.delivery);
      const pickupOrders = data.filter((order) => !order.delivery);
      // We sort the pick up orders by time. 16:00 => 1600.
      const sortedPickUpOrders = pickupOrders.sort((a, b) => {
        return a.time.replace(":", "") - b.time.replace(":", "");
      });
      // Delivery orders we need to check if it is an asap order if it is we just return the createdAt
      // This will return a really high number but we want these order to go on top so we devide it by even a bigger
      // number.
      // We just need the first time to sort the value. We slice the time to get 16:00 and then...
      // replace : with nothing so we eventually get 1600.
      const sortedDeliveryOrders = deliveryOrders.sort((a, b) => {
        let x = a.time.includes(":")
          ? a.time.slice(0, 5).replace(":", "")
          : a.createdAt / 10000000000000;
        let y = b.time.includes(":")
          ? b.time.slice(0, 5).replace(":", "")
          : b.createdAt / 10000000000000;
        return x - y;
      });
      const fresh = new Set();
      data.forEach((order) => {
        if (!seenOrderIds.current.has(order.id)) {
          if (!firstSnapshot) fresh.add(order.id);
          seenOrderIds.current.add(order.id);
        }
      });
      firstSnapshot = false;
      setNewOrderIds(fresh);
      setOrders([...sortedPickUpOrders, ...sortedDeliveryOrders]);
    });

    return () => unsubscribe();
  }, [date]);

  // Dashboard is only for admin...
  // If no user is not fetched yet we show spinner
  // If there is no user we redirect to log in
  // If there is a user but not an admin we redirect to home page.
  if (user === null) {
    return <Spinner />;
  } else if (user === false) {
    router.push("/sign_in");
    return <Spinner />;
  } else if (!user?.admin) {
    router.push("/");
    return <Spinner />;
  }

  return (
    <div>
      <Head>
        <title>
          Dashboard {openOrders > 0 ? `(${openOrders})` : ""}{" "}
          {notifications ? "" : "🔕"}
        </title>
      </Head>
      <LastItemAddedToCart />
      <Header
        date={date}
        setDate={setDate}
        printJobs={printJobs}
        orders={orders}
      />
      <div className="p-4 mt-4 select-none">
        <LayoutGroup>
          <div className="grid grid-cols-12">
            {/* ***** START FIRST COLUMN ****** */}

            <div className="col-span-12 md:col-span-6 xl:col-span-3 flex flex-col px-2">
              <div className="mb-4 border-b flex justify-center items-center gap-2">
                <DeleteTimeSlotModal />
                <IconBtn onClick={() => setNotifications((prev) => !prev)}>
                  <AlarmIcon
                    className={`${notifications ? "" : "fill-main"}`}
                    on={notifications}
                  />
                </IconBtn>
                <Switch
                  toggle={showCanceledOrders}
                  onClick={() => setShowCanceledOrders((prev) => !prev)}
                />
              </div>
              <div className="grid gap-4">
                {/* First column is for all the orders that are not printed aka new orders. */}
                <AnimatePresence custom={visibleOrderIds}>
                  {orders.map((order) => {
                    if (order.canceled && showCanceledOrders === false) return;
                    if (order.printed === false) {
                      // We want the first order in line that hasn't been printed yet and doesn't have remarks.
                      const firstInLine = orders.find((order) => {
                        // We also need to check if one of the items in the cart has remarks
                        const itemsHasWesternRemarks = order.cart.some((item) =>
                          /[a-zA-Z]/.test(item.remarks),
                        );
                        if (order.paymentMethod === "online" && !order.paid)
                          return;
                        if (order.remarks.trim()) return;
                        if (order.printed) return;
                        if (order.delivery) return;
                        if (itemsHasWesternRemarks) return;
                        if (order.canceled) return;
                        return order;
                      });
                      return (
                        <OrderCard
                          isNew={newOrderIds.has(order.id)}
                          printer={printer}
                          firstInLine={firstInLine}
                          key={order.id}
                          order={order}
                          // We use this to disable print if there is already an order printing.
                          printerBusy={printJobs.length > 0}
                          // We want to show a spinner if current order is printing.
                          isPrinting={printJobs
                            .map((job) => job.id)
                            .includes(order.id)}
                          lastSelectedOrder={lastSelectedOrder}
                          setLastSelectedOrder={setLastSelectedOrder}
                        />
                      );
                    }
                  })}
                </AnimatePresence>
              </div>
            </div>

            {/* ***** END FIRST COLUMN ****** */}
            {/* ***** START SECOND COLUMN ****** */}

            <div className="col-span-12 md:col-span-6 xl:col-span-3 flex flex-col px-2">
              <div className="mb-4 flex items-center justify-center gap-2 border-b">
                <span className="text-xl font-medium">Afhaal • Keuken</span>
                <IconBtn
                  onClick={() => {
                    if (printJobs.length > 0) {
                      return clearPrintJobs(printJobs);
                    }
                    setPrinter((prev) => !prev);
                  }}
                >
                  <PrintIcon
                    off={!printer}
                    className={`${printJobs.length > 0 ? "animate-bounce" : ""} ${
                      printer ? "" : "fill-main"
                    }`}
                  />
                </IconBtn>
              </div>
              <div className="grid gap-4">
                {/* these are the orders that are in the kitchen. */}
                <AnimatePresence custom={visibleOrderIds}>
                  {orders.map((order) => {
                    if (order.printed && !order.ready && !order.delivery)
                      return (
                        <OrderCard
                          isNew={newOrderIds.has(order.id)}
                          printer={printer}
                          key={order.id}
                          order={order}
                          // We use this to disable print if there is already an order printing.
                          printerBusy={printJobs.length > 0}
                          // We want to show a spinner if current order is printing.
                          isPrinting={printJobs
                            .map((job) => job.id)
                            .includes(order.id)}
                          lastSelectedOrder={lastSelectedOrder}
                          setLastSelectedOrder={setLastSelectedOrder}
                        />
                      );
                  })}
                </AnimatePresence>
              </div>
            </div>

            {/* ***** END SECOND COLUMN ****** */}
            {/* ***** START THIRD COLUMN ****** */}

            <div className="col-span-12 md:col-span-6 xl:col-span-3 flex flex-col px-2">
              <div className="flex items-center gap-2 justify-center mb-4 border-b">
                <span className="text-xl font-medium">Afhaal • Gereed</span>
                <Switch
                  toggle={showCompletedTakeAway}
                  onClick={() => setShowCompletedTakeAway((prev) => !prev)}
                />
              </div>
              <div className="grid gap-4">
                {/* These are orders that are printed and ready for pickup. */}
                <AnimatePresence custom={visibleOrderIds}>
                  {orders.map((order) => {
                    // If order is already completed and show order is false we return
                    if (order.completed && showCompletedTakeAway === false)
                      return;
                    if (order.printed && order.ready && !order.delivery)
                      return (
                        <OrderCard
                          isNew={newOrderIds.has(order.id)}
                          key={order.id}
                          printer={printer}
                          order={order}
                          // We use this to disable print if there is already an order printing.
                          printerBusy={printJobs.length > 0}
                          // We want to show a spinner if current order is printing.
                          isPrinting={printJobs
                            .map((job) => job.id)
                            .includes(order.id)}
                          lastSelectedOrder={lastSelectedOrder}
                          setLastSelectedOrder={setLastSelectedOrder}
                        />
                      );
                  })}
                </AnimatePresence>
              </div>
            </div>

            {/* ***** END THIRD COLUMN ****** */}
            {/* ***** START FOURTH COLUMN ****** */}

            <div className="col-span-12 md:col-span-6 xl:col-span-3 flex flex-col px-2">
              {orders.filter(
                (order) => order.printed && !order.ready && order.delivery,
              ).length > 0 && (
                <>
                  <div className="mb-4 border-b flex justify-center items-center gap-2">
                    <span className="text-xl font-medium">
                      Bezorgen • Keuken
                    </span>
                  </div>
                  <div className="grid gap-4 pb-2">
                    {/* these are the orders that are in the kitchen. */}
                    <AnimatePresence custom={visibleOrderIds}>
                      {orders.map((order) => {
                        if (order.printed && !order.ready && order.delivery)
                          return (
                            <OrderCard
                              isNew={newOrderIds.has(order.id)}
                              printer={printer}
                              key={order.id}
                              order={order}
                              // We use this to disable print if there is already an order printing.
                              printerBusy={printJobs.length > 0}
                              // We want to show a spinner if current order is printing.
                              isPrinting={printJobs
                                .map((job) => job.id)
                                .includes(order.id)}
                              lastSelectedOrder={lastSelectedOrder}
                              setLastSelectedOrder={setLastSelectedOrder}
                            />
                          );
                      })}
                    </AnimatePresence>
                  </div>
                </>
              )}

              <div className="mb-4 border-b flex justify-center items-center gap-2">
                <span className="text-xl font-medium">Bezorgen</span>
                <ToolTip
                  tip={`total tips: ${euro(totalTips)} ${
                    totalTips > 0 ? "🥳" : "😭"
                  }`}
                  size="big"
                />
                <Switch
                  toggle={showCompletedDelivery}
                  onClick={() => setShowCompletedDelivery((prev) => !prev)}
                />
              </div>
              <div className="grid gap-4">
                {/* These are orders that are on the way */}
                <AnimatePresence custom={visibleOrderIds}>
                  {orders.map((order) => {
                    // If order is already completed and show order is false we return
                    if (order.completed && showCompletedDelivery === false)
                      return;
                    if (order.printed && order.ready && order.delivery)
                      return (
                        <OrderCard
                          isNew={newOrderIds.has(order.id)}
                          key={order.id}
                          printer={printer}
                          order={order}
                          // We use this to disable print if there is already an order printing.
                          printerBusy={printJobs.length > 0}
                          // We want to show a spinner if current order is printing.
                          isPrinting={printJobs
                            .map((job) => job.id)
                            .includes(order.id)}
                          lastSelectedOrder={lastSelectedOrder}
                          setLastSelectedOrder={setLastSelectedOrder}
                        />
                      );
                  })}
                </AnimatePresence>
              </div>
            </div>
            {/* ***** END FOURTH COLUMN ****** */}
          </div>
        </LayoutGroup>
      </div>
    </div>
  );
};

export default Dashboard;
