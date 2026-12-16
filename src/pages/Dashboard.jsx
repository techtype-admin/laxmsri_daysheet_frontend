import { useMemo, useState } from "react";
import InSheetModal from "../components/modals/inSheetModal.jsx";
import OutSheetModal from "../components/modals/outSheetModal.jsx";
import Table from "../components/Table.jsx";

const INITIAL_LEDGER = {
  date: "2026-12-14",
  openingBalance: {
    cash: 25000,
    bank: 60000,
  },
  inSheet: {
    cashPaymentsIn: {
      cashIn: [{ name: "Morning Counter Cash", Amount: 5000 }],
      bankIn: [{ name: "NEFT - Ramesh", Amount: 15000 }],
    },
    wholeSale: {
      cashIn: [{ name: "Wholesale Cash #12", Amount: 22000 }],
      bankIn: [{ name: "RTGS - Apex Traders", Amount: 45000 }],
      cardIn: [{ name: "POS Batch 1", Amount: 8500 }],
      creditSales: [{ name: "Credit Bill #104", Amount: 12000 }],
      goodsReturn: [{ name: "Return Bill #22", Amount: 1500 }],
    },
    retail: {
      cashIn: [{ name: "Retail Cash Box", Amount: 9200 }],
      bankIn: [{ name: "UPI Store Collection", Amount: 6400 }],
      cardIn: [{ name: "Retail Card Terminal", Amount: 4100 }],
    },
  },
  outSheet: {
    cashPaymentsOut: {
      cashOut: [{ name: "Petty Cash Payout", Amount: 1200 }],
      bankOut: [{ name: "Vendor Bank Transfer", Amount: 18000 }],
    },
    expenses: [{ name: "Packaging Supplies", Amount: 2300 }],
    staffExpenses: [{ name: "Staff Tea & Travel", Amount: 950 }],
    makingCharges: [{ name: "Karigar Making Charge", Amount: 7500 }],
    parcel: [{ name: "Courier Dispatch", Amount: 600 }],
    cashPurchases: [{ name: "Direct Cash Purchase", Amount: 6800 }],
    SLR: [{ name: "SLR Entry", Amount: 3000 }],
    SSR: [{ name: "SSR Entry", Amount: 2500 }],
    otherExpenses: [{ name: "Maintenance", Amount: 1100 }],
    rent: [{ name: "Shop Monthly Rent", Amount: 20000 }],
    GST: [{ name: "Monthly GST Payment", Amount: 4200 }],
  },
};

function sumNestedAmounts(node) {
  if (!node || typeof node !== "object") return 0;
  if (Array.isArray(node)) {
    return node.reduce((acc, item) => acc + (Number(item?.Amount) || 0), 0);
  }
  return Object.values(node).reduce((acc, val) => acc + sumNestedAmounts(val), 0);
}

function formatINR(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export default function Dashboard() {
  const [ledger, setLedger] = useState(INITIAL_LEDGER);
  const [isInModalOpen, setIsInModalOpen] = useState(false);
  const [isOutModalOpen, setIsOutModalOpen] = useState(false);

  const metrics = useMemo(() => {
    const openingTotal =
      ledger.openingBalance.cash + ledger.openingBalance.bank;

    const goodsReturnTotal = sumNestedAmounts(
      ledger.inSheet.wholeSale.goodsReturn
    );
    const grossIn = sumNestedAmounts(ledger.inSheet);
    const inPaymentsTotal = grossIn - goodsReturnTotal;

    const outPaymentsTotal = sumNestedAmounts(ledger.outSheet);
    const closingTotal = openingTotal + inPaymentsTotal - outPaymentsTotal;

    return {
      openingTotal,
      inPaymentsTotal,
      outPaymentsTotal,
      closingTotal,
      netDelta: inPaymentsTotal - outPaymentsTotal,
    };
  }, [ledger]);

  const handleSaveInSheet = (updatedInSheet) => {
    setLedger((prev) => ({
      ...prev,
      inSheet: updatedInSheet,
    }));
  };

  const handleSaveOutSheet = (updatedOutSheet) => {
    setLedger((prev) => ({
      ...prev,
      outSheet: updatedOutSheet,
    }));
  };

  return (
    <div className="space-y-6">
      <section
        aria-label="Daily balance overview"
        className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:p-8"
      >
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12 lg:gap-6">
          {/* Left: Opening Balance */}
          <div className="flex flex-col justify-between rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50 via-white to-slate-50 p-6 shadow-2xs lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                Opening Balance
              </span>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                {ledger.date}
              </span>
            </div>

            <div className="my-6 text-center">
              <p className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                {formatINR(metrics.openingTotal)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-slate-500">
                Brought forward from previous day
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-indigo-100 bg-white/90 p-3 text-xs">
              <div>
                <span className="text-slate-400">Cash</span>
                <p className="mt-0.5 font-bold text-slate-800">
                  {formatINR(ledger.openingBalance.cash)}
                </p>
              </div>
              <div className="border-l border-slate-100 pl-3">
                <span className="text-slate-400">Bank</span>
                <p className="mt-0.5 font-bold text-slate-800">
                  {formatINR(ledger.openingBalance.bank)}
                </p>
              </div>
            </div>
          </div>

          {/* Center: In Payments & Out Payments */}
          <div className="flex flex-col justify-center gap-4 lg:col-span-4">
            <button
              type="button"
              onClick={() => setIsInModalOpen(true)}
              className="group flex w-full flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-emerald-50 px-5 py-5 text-center shadow-2xs transition hover:border-emerald-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
            >
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  In Payments
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-emerald-700 sm:text-3xl">
                + {formatINR(metrics.inPaymentsTotal)}
              </p>
              <span className="mt-1.5 text-[11px] font-semibold text-emerald-700/80 group-hover:underline">
                Click to view &amp; edit breakdown →
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsOutModalOpen(true)}
              className="group flex w-full flex-col items-center justify-center rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 via-amber-50/60 to-rose-50 px-5 py-5 text-center shadow-2xs transition hover:border-rose-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2"
            >
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                <span className="text-xs font-bold uppercase tracking-wider text-rose-800">
                  Out Payments
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-rose-700 sm:text-3xl">
                − {formatINR(metrics.outPaymentsTotal)}
              </p>
              <span className="mt-1.5 text-[11px] font-semibold text-rose-700/80 group-hover:underline">
                Click to view &amp; edit breakdown →
              </span>
            </button>
          </div>

          {/* Right: Closing Balance */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-900 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-sm lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Closing Balance
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  metrics.netDelta >= 0
                    ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
                    : "bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/30"
                }`}
              >
                {metrics.netDelta >= 0 ? "+" : ""}
                {formatINR(metrics.netDelta)} Net
              </span>
            </div>

            <div className="my-6 text-center">
              <p className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {formatINR(metrics.closingTotal)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-slate-400">
                Opening + In Payments − Out Payments
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs">
              <span className="text-slate-300">Ledger Status</span>
              <span className="font-semibold text-emerald-400">Balanced</span>
            </div>
          </div>
        </div>
      </section>

      {/* Combined In Payments & Out Payments Table */}
      <Table inSheet={ledger.inSheet} outSheet={ledger.outSheet} />

      <InSheetModal
        isOpen={isInModalOpen}
        onClose={() => setIsInModalOpen(false)}
        initialData={ledger.inSheet}
        onSave={handleSaveInSheet}
      />

      <OutSheetModal
        isOpen={isOutModalOpen}
        onClose={() => setIsOutModalOpen(false)}
        initialData={ledger.outSheet}
        onSave={handleSaveOutSheet}
      />
    </div>
  );
}