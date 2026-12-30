// The last day we tell customers up front (banner and home page) that we stopped delivering.
const LAST_DAY = "2027-01-31";

// Takes the date as useStoreInfo has it, "31-01-2027". True up to and including LAST_DAY.
const isDeliveryNoticeActive = (currentDate) => {
  const [day, month, year] = currentDate.split("-");
  return `${year}-${month}-${day}` <= LAST_DAY;
};

export default isDeliveryNoticeActive;
