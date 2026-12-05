// NextJs imports
import Link from "next/link";
// Component imports
import DatePicker from "@/components/DatePicker";
import StoreSettings from "@/components/dashboard/StoreSettings";
import BurgerMenu from "@/components/header/BurgerMenu";
import TablesModal from "@/components/dashboard/TablesModal";
import Clock from "@/components/dashboard/Clock";
// Icon imports
import ChartIcon from "@/icons/ChartIcon";

// Three cells: logo + day on the left, the clock exactly centered, tools on the right.
// px-6 matches the board's padding so the header lines up with the outer columns.
const DashboardHeader = ({ date, setDate, orders, printJobs }) => {
  return (
    <header className="bg-white border-b select-none">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center h-16 px-6 gap-4">
        <div className="flex items-center gap-2 min-w-0">
          <BurgerMenu />
          <Link href="/menu">
            <a className="hidden md:block text-2xl font-bold red-focus-ring rounded-md px-1 mr-4 text-main">
              nHK
            </a>
          </Link>
          <DatePicker
            date={date}
            setDate={setDate}
            withNav
            align="left"
            className="!mx-0"
          />
        </div>
        <div>
          <Clock />
        </div>
        <div className="flex items-center justify-end gap-1">
          <Link href="/overview">
            <a
              className="flex p-2 rounded-md hover:bg-gray-100 transition-colors red-focus-ring"
              title="Overzicht"
              aria-label="Overzicht"
            >
              <ChartIcon />
            </a>
          </Link>
          <TablesModal date={date} setDate={setDate} plain />
          <StoreSettings
            date={date}
            orders={orders}
            printJobs={printJobs}
            plain
          />
        </div>
      </div>
    </header>
  );
};

export default DashboardHeader;
