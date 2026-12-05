const getFullDate = (date) => {
  const now = date ? date : new Date();

  return now.toLocaleDateString("nl-NL", {
    weekday: "short", // short name of the day of the week ("za")
    day: "numeric", // numeric day of the month
    month: "long", // full name of the month
    year: "numeric",
  });
};

export default getFullDate;
