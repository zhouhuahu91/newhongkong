// React imports
import { useState } from "react";
// Hook imports
import useI18n from "@/hooks/useI18n";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
// Function imports
import euro from "@/functions/euro";
import logItemToCart from "@/functions/logItemToCart";
// Component imports
import AddItemToCartModal from "@/components/menu/AddItemToCartModal";
import AddIcon from "@/icons/AddIcon";
import ChevronRightIcon from "@/icons/ChevronRightIcon";

import { motion } from "framer-motion";

const Card = ({ item }) => {
  // This state holds the open or closed modal for ItemModal.
  const [open, setOpen] = useState(false);
  // t is to translate the text.
  const t = useI18n();
  const { dispatch } = useCart();
  const { user } = useAuth();
  // Items with options or sides need a choice in the modal before adding.
  const hasChoices = !!(item.options?.length || item.sides?.length);

  // Adds one of this item straight to the cart, skipping the modal.
  const addDirectly = () => {
    dispatch({
      type: "ADD_ITEM",
      payload: {
        item,
        qwt: 1,
        selectedOptions: [],
        selectedSides: [],
        remarks: "",
      },
    });
    logItemToCart(user, item.name);
  };

  return (
    <>
      <AddItemToCartModal item={item} open={open} setOpen={setOpen} />
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="group relative p-3 flex flex-col rounded-lg bg-white border hover:border-main/40 hover:bg-main/5 transition-colors ease-in"
      >
        {/* Covers the whole card so clicking anywhere opens the modal. */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={item.name[t.locale]}
          className="absolute inset-0 rounded-lg red-focus-ring cursor-pointer"
        />
        <span className="block font-medium capitalize">
          {item.name[t.locale]}
        </span>
        <span className="block text-xs text-gray-500 my-2 flex-grow line-clamp-2">
          {item.description[t.locale]}
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className="font-medium whitespace-nowrap">
            {euro(item.price)}
          </span>
          {hasChoices ? (
            // Visual only: clicks fall through to the card button.
            <span className="shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-[#f6e9e3] group-hover:bg-[#f0dad0] transition-colors">
              <ChevronRightIcon size="20" className="fill-[#9a3b1f]" />
            </span>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.85 }}
              onClick={addDirectly}
              aria-label={`${t.add_to_order}: ${item.name[t.locale]}`}
              className="relative z-10 shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-[#f6e9e3] hover:bg-[#e9cbbe] red-focus-ring transition-colors"
            >
              <AddIcon size="20" className="fill-[#9a3b1f]" />
            </motion.button>
          )}
        </span>
      </motion.div>
    </>
  );
};

export default Card;
