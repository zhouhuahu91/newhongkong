// Firebase imports
import { db } from "@/firebase/firebase";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { nanoid } from "nanoid";

// Anonymous visitors get a short id stored in localStorage so their adds can be grouped.
const getOrCreateUserId = () => {
  let id = localStorage.getItem("anonId");
  if (!id) {
    id = nanoid(6);
    localStorage.setItem("anonId", id);
  }
  return id;
};

// Logs that a customer added an item to their cart. Admin adds are not logged.
const logItemToCart = (user, itemName) => {
  if (user?.admin) return;

  const guest = JSON.parse(localStorage.getItem("guest"));
  const userName = user?.name || guest?.name || `anon${getOrCreateUserId()}`;

  addDoc(collection(db, "logItemToCart"), {
    item: itemName,
    user: userName,
    timeStamp: serverTimestamp(),
  });
};

export default logItemToCart;
