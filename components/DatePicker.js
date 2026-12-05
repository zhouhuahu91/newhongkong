// React imports
import { useState, useRef, useEffect } from "react";
// Hook imports
import useOnClickOutside from "@/hooks/useOnClickOutside";
// Function imports
import getCurrentDate from "@/functions/getCurrentDate";
import getFullDate from "@/functions/getFullDate";
// Date Picker imports
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
// Animation imports
import { motion, AnimatePresence } from "framer-motion";
// Component imports
import CalendarIcon from "@/icons/CalendarIcon";
import ChevronLeftIcon from "@/icons/ChevronLeftIcon";
import ChevronRightIcon from "@/icons/ChevronRightIcon";

// withNav: show chevrons to step one day and a separate calendar button.
// align="left": the calendar opens below the left edge instead of the right.
const DatePickerComponent = ({
  setDate,
  className,
  date,
  top,
  withNav,
  align,
}) => {
  // Split the string into parts
  const parts = date.split("-");
  // Rearrange the parts to match "yyyy-mm-dd" format
  const rearrangedDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
  const [selectedDate, setSelectedDate] = useState(new Date(rearrangedDate));
  const [show, setShow] = useState(false);
  // This is a reference to the div surrounding this component.
  const ref = useRef();
  useOnClickOutside(ref, () => setShow(false));

  useEffect(() => {
    // Split the string into parts
    const parts = date.split("-");
    // Rearrange the parts to match "yyyy-mm-dd" format
    const rearrangedDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
    setSelectedDate(new Date(rearrangedDate));
  }, [date]);

  const notToday = getCurrentDate() !== date;

  // Moves the selected date one day back (-1) or forward (1).
  const shiftDay = (amount) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + amount);
    setDate(getCurrentDate(d));
  };

  return (
    <div ref={ref} className={`relative mx-2 ${className && className} flex`}>
      {withNav ? (
        // Same look as the period controls on the overview page.
        <div className="flex items-center gap-1 text-base text-gray-700 fill-gray-700">
          <button
            type="button"
            onClick={() => shiftDay(-1)}
            aria-label="Vorige dag"
            className="p-1.5 rounded-md hover:bg-gray-100 red-focus-ring"
          >
            <ChevronLeftIcon />
          </button>
          {/* Clicking the date opens the calendar. */}
          <button
            type="button"
            onClick={() => setShow((prev) => !prev)}
            title="Kies datum"
            // Highlight the date when the board is not showing today.
            className={`min-w-[200px] text-center text-lg font-medium capitalize px-2 py-1 rounded-md red-focus-ring hidden sm:block ${
              notToday
                ? "bg-red-50 text-main hover:bg-red-100"
                : "hover:bg-gray-100"
            }`}
          >
            {getFullDate(selectedDate)}
          </button>
          <button
            type="button"
            onClick={() => shiftDay(1)}
            aria-label="Volgende dag"
            className="p-1.5 rounded-md hover:bg-gray-100 red-focus-ring"
          >
            <ChevronRightIcon />
          </button>
          {/* The date is hidden on small screens, so the icon opens the calendar there. */}
          <button
            type="button"
            onClick={() => setShow((prev) => !prev)}
            aria-label="Kies datum"
            className="ml-2 px-1 rounded-md red-focus-ring fill-inherit sm:hidden"
          >
            <CalendarIcon className="fill-inherit hover:scale-125 transition-transform" />
          </button>
          {notToday && (
            <button
              type="button"
              onClick={() => setDate(getCurrentDate())}
              className="ml-1 px-3 py-1 text-sm font-medium rounded-md border border-gray-300 hover:bg-gray-100 red-focus-ring"
            >
              Vandaag
            </button>
          )}
        </div>
      ) : (
        <button
          onClick={() => {
            setShow((prev) => !prev);
          }}
          type="button"
          className={`flex items-center red-focus-ring px-1 rounded-md ${
            notToday ? "fill-main text-main" : ""
          }`}
        >
          <span
            className={`mt-1 mr-2 font-medium hidden sm:block mb-0.5 text-inherit`}
          >
            {getFullDate(selectedDate)}
          </span>
          <CalendarIcon className="fill-inherit hover:scale-125 transition-transform" />
        </button>
      )}
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", damping: 20, stiffness: 300 }}
            exit={{ opacity: 0, scale: 0.85 }}
            className={`absolute ${top ? "-top-64" : "top-10"} ${
              align === "left" ? "left-0" : "-right-10"
            } z-10`}
          >
            <DatePicker
              selected={selectedDate}
              calendarStartDay={1}
              onChange={(d) => {
                setShow(false);
                setSelectedDate(d);
                setDate(getCurrentDate(d));
              }}
              inline
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DatePickerComponent;
