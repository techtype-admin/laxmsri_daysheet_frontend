import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import Topbar from "../components/Topbar.jsx";
import CashEntriesModal from "../components/modals/CashEntriesModal.jsx";
import DenominationModal from "../components/modals/denominationModal.jsx";
import StaffOnlinePaymentsModal from "../components/modals/StaffOnlinePaymentsModal.jsx";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000/api";

const STAFF_KEYS = ["staff1", "staff2", "staff3", "staff4", "staff5"];

const formatLocalDate = (dateObj) => {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getTodayLocalDate = () => formatLocalDate(new Date());

const getCarryForwardBounds = () => {
  const now = new Date();
  const endDate = getTodayLocalDate();
  const startObj = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 90);
  const startDate = formatLocalDate(startObj);
  return {
    label: `Recent Sheets (${startDate} to ${endDate})`,
    startDate,
    endDate,
  };
};

const normalizeSheetDate = (sheet) => {
  const raw = sheet?.sheetDate || sheet?.fromDate || sheet?.date || "";
  if (!raw) return "";
  return String(raw).slice(0, 10);
};

const getMonthKey = (dateStr) => {
  const d = String(dateStr || "").slice(0, 10);
  return d.length >= 7 ? d.slice(0, 7) : "";
};

const filterRecordsByDateRange = (records = [], fromVal, toVal) =>
  (Array.isArray(records) ? records : []).filter((item) => {
    const d = normalizeSheetDate(item);
    if (!d) return false;
    if (fromVal && d < fromVal) return false;
    if (toVal && d > toVal) return false;
    return true;
  });

const createInitialFormState = () => ({
  cashPaymentsIn: {
    cash: "",
    bank: "",
  },
  goodsReturn: {
    cash: "",
  },
  wholeSaleSales: {
    cash: "",
    bank: "",
  },
  retailSales: {
    cash: "",
    bank: "",
  },
  creditSales: {
    cash: "",
  },
  cashPaymentsOut: {
    cash: "",
    bank: "",
    making: "",
    cashPurchase: "",
  },
  cashDeposit: {
    cash: "",
  },
  purchase: {
    pr: "",
    gr: "",
  },
  rent: {
    cash: "",
    bank: "",
  },
  owners: {
    slr: "",
    ssr: "",
  },
  expense: {
    generalExp: "",
    parcelExp: "",
    gst: "",
    rent: "",
    employeeExp: "",
    otherExp: "",
  },
  selectedDate: getTodayLocalDate(),
});

const INITIAL_ITEM_ENTRIES = {
  "cashPaymentsIn.cash": [],
  "cashPaymentsIn.bank": [],
  "wholeSaleSales.cash": [],
  "wholeSaleSales.bank": [],
  "retailSales.cash": [],
  "retailSales.bank": [],
  "creditSales.cash": [],
  "goodsReturn.cash": [],
  "cashPaymentsOut.cash": [],
  "cashPaymentsOut.bank": [],
  "cashPaymentsOut.making": [],
  "cashPaymentsOut.cashPurchase": [],
  "cashDeposit.cash": [],
  "purchase.pr": [],
  "purchase.gr": [],
  "rent.cash": [],
  "rent.bank": [],
  "owners.slr": [],
  "owners.ssr": [],
  "expense.generalExp": [],
  "expense.parcelExp": [],
  "expense.gst": [],
  "expense.rent": [],
  "expense.employeeExp": [],
  "expense.otherExp": [],
};

const createEmptyStaffMap = () => ({
  staff1: null,
  staff2: null,
  staff3: null,
  staff4: null,
  staff5: null,
});

const toNum = (val) => {
  if (val === "" || val === null || val === undefined) return 0;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
};

const computeStaffBalance = (openingBal, inTotal, outTotal) =>
  toNum(openingBal) + toNum(inTotal) - toNum(outTotal);

const getStaffTotalsFromRecord = (sData, fallbackOpening = 0) => {
  const openingBal =
    sData?.openingBalance !== undefined && sData?.openingBalance !== null
      ? toNum(sData.openingBalance)
      : toNum(fallbackOpening);

  const inGrandTotal = Array.isArray(sData?.inPayments)
    ? sData.inPayments.reduce((sum, r) => sum + toNum(r?.amount), 0)
    : toNum(sData?.inGrandTotal);

  const outGrandTotal = Array.isArray(sData?.outPayments)
    ? sData.outPayments.reduce((sum, r) => sum + toNum(r?.amount), 0)
    : toNum(sData?.outGrandTotal);

  const staffBalance = computeStaffBalance(
    openingBal,
    inGrandTotal,
    outGrandTotal
  );

  return {
    openingBalance: openingBal,
    inGrandTotal,
    outGrandTotal,
    staffBalance,
  };
};

const computeCarriedStaffMapFromSheets = (sheets = [], targetDate = "") => {
  const targetMonth = getMonthKey(targetDate);
  const sortedAsc = [...(Array.isArray(sheets) ? sheets : [])]
    .filter((item) => {
      const d = normalizeSheetDate(item);
      if (!d || (targetDate && d >= targetDate)) return false;
      if (targetMonth && getMonthKey(d) !== targetMonth) return false;
      return true;
    })
    .sort((a, b) => normalizeSheetDate(a).localeCompare(normalizeSheetDate(b)));

  const carried = createEmptyStaffMap();

  for (const sheet of sortedAsc) {
    STAFF_KEYS.forEach((sKey, idx) => {
      const sData = sheet?.onlinePayments?.[sKey];
      if (!sData) return;

      const prevEntry = carried[sKey];
      const { staffBalance: nextOpening } = getStaffTotalsFromRecord(
        sData,
        prevEntry?.openingBalance ?? 0
      );

      const resolvedName =
        (typeof sData.staffName === "string" && sData.staffName.trim()) ||
        prevEntry?.staffName ||
        "";
      const resolvedCode =
        (typeof sData.staffCode === "string" && sData.staffCode.trim()) ||
        prevEntry?.staffCode ||
        `STAFF ${idx + 1}`;

      carried[sKey] = {
        staffCode: resolvedCode,
        staffName: resolvedName,
        openingBalance: nextOpening,
        inPayments: [],
        outPayments: [],
        inGrandTotal: 0,
        outGrandTotal: 0,
        netTotal: nextOpening,
        staffBalance: nextOpening,
      };
    });
  }

  return carried;
};

const computeAvailableCash = (nextForm) => {
  const cashIn = toNum(nextForm.cashPaymentsIn.cash);
  const wholesaleCash = toNum(nextForm.wholeSaleSales.cash);
  const retailCash = toNum(nextForm.retailSales.cash);
  const creditCash = toNum(nextForm.creditSales.cash);
  const goodsReturnCash = toNum(nextForm.goodsReturn.cash);

  const cashOutTotal =
    toNum(nextForm.cashPaymentsOut.cash) +
    toNum(nextForm.cashPaymentsOut.making) +
    toNum(nextForm.cashPaymentsOut.cashPurchase) +
    toNum(nextForm.cashDeposit?.cash);

  const expenseTotal =
    toNum(nextForm.expense.generalExp) +
    toNum(nextForm.expense.parcelExp) +
    toNum(nextForm.expense.gst) +
    toNum(nextForm.expense.rent) +
    toNum(nextForm.expense.employeeExp) +
    toNum(nextForm.expense.otherExp);

  return (
    cashIn +
    wholesaleCash +
    retailCash +
    creditCash -
    goodsReturnCash -
    cashOutTotal -
    expenseTotal
  );
};

const computeClosingBalanceValue = (openingBal, nextForm) =>
  toNum(openingBal) +
  toNum(nextForm.cashPaymentsIn.cash) +
  toNum(nextForm.wholeSaleSales.cash) +
  toNum(nextForm.retailSales.cash) -
  (toNum(nextForm.cashPaymentsOut.cash) +
    toNum(nextForm.cashPaymentsOut.making) +
    toNum(nextForm.cashPaymentsOut.cashPurchase) +
    toNum(nextForm.cashDeposit?.cash) +
    toNum(nextForm.expense.generalExp) +
    toNum(nextForm.expense.parcelExp) +
    toNum(nextForm.rent?.cash) +
    toNum(nextForm.expense.employeeExp) +
    toNum(nextForm.expense.otherExp));

const getSheetClosingBalance = (sheet) => {
  if (!sheet) return 0;
  if (sheet.closingBalance !== undefined && sheet.closingBalance !== null) {
    return toNum(sheet.closingBalance);
  }
  const openVal = toNum(sheet.openingBalance);
  const cashIn = toNum(sheet?.cashPaymentsIn?.cash?.total);
  const wsCash = toNum(sheet?.wholeSaleSales?.cash?.total);
  const rtCash = toNum(sheet?.retailSales?.cash?.total);
  const outCash =
    toNum(sheet?.cashPaymentsOut?.cash?.total) +
    toNum(sheet?.cashPaymentsOut?.making?.total) +
    toNum(sheet?.cashPaymentsOut?.cashPurchase?.total) +
    toNum(sheet?.cashDeposit?.cash?.total) +
    toNum(sheet?.expense?.generalExp?.total) +
    toNum(sheet?.expense?.parcelExp?.total) +
    toNum(sheet?.rent?.cash?.total) +
    toNum(sheet?.expense?.employeeExp?.total) +
    toNum(sheet?.expense?.otherExp?.total);
  return openVal + cashIn + wsCash + rtCash - outCash;
};

const resolveOpeningFromSheets = (sheets = [], targetDateStr = "") => {
  const prevSheets = [...(Array.isArray(sheets) ? sheets : [])]
    .filter((item) => {
      const d = normalizeSheetDate(item);
      return d && (!targetDateStr || d < targetDateStr);
    })
    .sort((a, b) => normalizeSheetDate(b).localeCompare(normalizeSheetDate(a)));

  if (prevSheets.length === 0) return null;
  return getSheetClosingBalance(prevSheets[0]);
};

const propagateCarryForwardClosing = (sheets = [], changedDateStr, newClosing) => {
  const sorted = [...(Array.isArray(sheets) ? sheets : [])].sort((a, b) =>
    normalizeSheetDate(a).localeCompare(normalizeSheetDate(b))
  );

  let runningPrevClosing = null;
  return sorted.map((sheet) => {
    const d = normalizeSheetDate(sheet);
    if (!d) return sheet;

    if (d === changedDateStr) {
      const updated = {
        ...sheet,
        closingBalance: toNum(newClosing),
      };
      runningPrevClosing = toNum(newClosing);
      return updated;
    }

    if (runningPrevClosing !== null && d > changedDateStr) {
      const nextOpen = runningPrevClosing;
      const cashIn = toNum(sheet?.cashPaymentsIn?.cash?.total);
      const wsCash = toNum(sheet?.wholeSaleSales?.cash?.total);
      const rtCash = toNum(sheet?.retailSales?.cash?.total);
      const outCash =
        toNum(sheet?.cashPaymentsOut?.cash?.total) +
        toNum(sheet?.cashPaymentsOut?.making?.total) +
        toNum(sheet?.cashPaymentsOut?.cashPurchase?.total) +
        toNum(sheet?.cashDeposit?.cash?.total) +
        toNum(sheet?.expense?.generalExp?.total) +
        toNum(sheet?.expense?.parcelExp?.total) +
        toNum(sheet?.rent?.cash?.total) +
        toNum(sheet?.expense?.employeeExp?.total) +
        toNum(sheet?.expense?.otherExp?.total);
      const nextClose = nextOpen + cashIn + wsCash + rtCash - outCash;
      runningPrevClosing = nextClose;
      return {
        ...sheet,
        openingBalance: nextOpen,
        closingBalance: nextClose,
      };
    }

    return sheet;
  });
};

const buildAmountWithEntries = (val, entries = []) => ({
  total:
    entries.length > 0
      ? entries.reduce((sum, row) => sum + toNum(row.amount), 0)
      : toNum(val),
  entries: entries.map((row) => ({
    name: typeof row?.name === "string" ? row.name.trim() : "",
    amount: toNum(row?.amount),
  })),
});

const buildOnlinePaymentsPayload = (staffPaymentsMap = {}) => {
  const result = {};
  STAFF_KEYS.forEach((key, index) => {
    const item = staffPaymentsMap[key] || {};
    const openingBal = toNum(item.openingBalance);
    const inPayments = (item.inPayments || []).map((row) => ({
      name: typeof row?.name === "string" ? row.name.trim() : "",
      amount: toNum(row?.amount),
    }));
    const outPayments = (item.outPayments || []).map((row) => ({
      name: typeof row?.name === "string" ? row.name.trim() : "",
      amount: toNum(row?.amount),
    }));
    const inGrandTotal =
      inPayments.length > 0
        ? inPayments.reduce((sum, row) => sum + toNum(row.amount), 0)
        : toNum(item.inGrandTotal);
    const outGrandTotal =
      outPayments.length > 0
        ? outPayments.reduce((sum, row) => sum + toNum(row.amount), 0)
        : toNum(item.outGrandTotal);

    const staffBalance = computeStaffBalance(
      openingBal,
      inGrandTotal,
      outGrandTotal
    );

    result[key] = {
      staffCode: item.staffCode || `STAFF ${index + 1}`,
      staffName: item.staffName || "",
      openingBalance: openingBal,
      inPayments,
      outPayments,
      inGrandTotal,
      outGrandTotal,
      netTotal: staffBalance,
      staffBalance,
    };
  });
  return result;
};

function EntryFieldRow({
  label,
  value,
  onOpenModal,
  alignRight = false,
  labelWidthClass = "w-24 sm:w-28",
  inputWidthClass = "w-28 sm:w-32",
  accentColor = "sky",
  valueColorClass = "text-slate-900",
}) {
  const hasValue = value !== "" && value !== undefined && value !== null;

  const accentClasses = {
    sky: "border-slate-600 hover:border-sky-700 hover:bg-sky-50/70 focus-visible:border-sky-700 focus-visible:outline-sky-700",
    rose: "border-slate-600 hover:border-rose-700 hover:bg-rose-50/70 focus-visible:border-rose-700 focus-visible:outline-rose-700",
    emerald:
      "border-emerald-700/80 hover:border-emerald-800 hover:bg-emerald-50/70 focus-visible:border-emerald-800 focus-visible:outline-emerald-800",
    indigo:
      "border-slate-600 hover:border-indigo-700 hover:bg-indigo-50/70 focus-visible:border-indigo-700 focus-visible:outline-indigo-700",
  };

  return (
    <div className="flex items-center justify-between gap-2 sm:justify-start">
      <button
        type="button"
        onClick={onOpenModal}
        className={`${labelWidthClass} shrink-0 truncate text-left text-[13px] font-medium text-slate-900 underline decoration-slate-600/60 underline-offset-2 hover:text-sky-950 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800`}
      >
        {label}
      </button>

      <button
        type="button"
        onClick={onOpenModal}
        title={`Click to view ${label}`}
        className={`${inputWidthClass} flex h-7 shrink-0 items-center border bg-white px-2 text-[13px] shadow-inner transition focus-visible:outline-2 focus-visible:outline-offset-1 ${
          accentClasses[accentColor] || accentClasses.sky
        } ${valueColorClass} ${
          alignRight ? "justify-end text-right" : "justify-start text-left"
        }`}
      >
        {hasValue ? value : ""}
      </button>
    </div>
  );
}

function SectionGroup({
  title,
  children,
  titleColorClass = "text-sky-950 border-sky-900/25",
}) {
  return (
    <div className="space-y-1.5">
      <h2
        className={`border-b pb-0.5 text-[13px] font-bold tracking-wide ${titleColorClass}`}
      >
        {title}
      </h2>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

export default function DailyEntrySheet({ onSave, onClear, onView }) {
  const [form, setForm] = useState(createInitialFormState);
  const [itemEntriesMap, setItemEntriesMap] = useState(INITIAL_ITEM_ENTRIES);
  const [activeModal, setActiveModal] = useState(null);
  const [showDenominationModal, setShowDenominationModal] = useState(false);
  const [denominationData, setDenominationData] = useState(null);
  const [staffPaymentsMap, setStaffPaymentsMap] = useState(createEmptyStaffMap);
  const [activeStaffKey, setActiveStaffKey] = useState(null);
  const [hasLoadedRecord, setHasLoadedRecord] = useState(false);
  const [activeSheetDate, setActiveSheetDate] = useState(() =>
    getTodayLocalDate()
  );
  const [sheetsList, setSheetsList] = useState([]);
  const [, setTableLabel] = useState(() => getCarryForwardBounds().label);
  const [pendingRemoteSheet, setPendingRemoteSheet] = useState(null);
  const [apiOpeningBalance, setApiOpeningBalance] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const availableCash = computeAvailableCash(form);

  const onlinePaymentsTotal = STAFF_KEYS.reduce((sum, key) => {
    const s = staffPaymentsMap[key];
    if (!s) return sum;
    return sum + getStaffTotalsFromRecord(s, s.openingBalance).staffBalance;
  }, 0);

  const availableCashValue =
    denominationData !== null
      ? toNum(denominationData.grandTotal)
      : availableCash;

  const grandTotal = availableCashValue + onlinePaymentsTotal;

  const targetDate = form.selectedDate || getTodayLocalDate();
  const fallbackOpeningBalance = resolveOpeningFromSheets(sheetsList, targetDate);

  const openingBalance =
    apiOpeningBalance !== null
      ? toNum(apiOpeningBalance)
      : fallbackOpeningBalance !== null
        ? toNum(fallbackOpeningBalance)
        : 0;

  const closingBalance = computeClosingBalanceValue(openingBalance, form);
  const difference = closingBalance - grandTotal;

  const fetchOpeningBalanceFromApi = useCallback(
    async (dateToCheck, candidateSheets = sheetsList) => {
      const dateParam = dateToCheck || getTodayLocalDate();
      const carriedFromPrior = resolveOpeningFromSheets(
        candidateSheets,
        dateParam
      );

      try {
        const { data: resData } = await axios.get(
          `${API_BASE_URL}/reports/opening-balance`,
          {
            params: { date: dateParam, _t: Date.now() },
          }
        );
        const rawValue =
          resData?.data?.openingBalance?.amount ??
          resData?.data?.openingBalance ??
          resData?.openingBalance?.amount ??
          resData?.openingBalance ??
          resData?.data?.amount;

        if (rawValue !== undefined && rawValue !== null) {
          const parsed = toNum(rawValue);
          const resolved =
            parsed === 0 && carriedFromPrior !== null && carriedFromPrior !== 0
              ? carriedFromPrior
              : parsed;
          setApiOpeningBalance(resolved);
          return resolved;
        }
        setApiOpeningBalance(carriedFromPrior);
        return carriedFromPrior;
      } catch {
        setApiOpeningBalance(carriedFromPrior);
        return carriedFromPrior;
      }
    },
    [sheetsList]
  );

  const buildBackendPayload = (
    nextForm = form,
    nextEntriesMap = itemEntriesMap,
    nextDenomData = denominationData,
    nextStaffMap = staffPaymentsMap,
    nextOpening = openingBalance
  ) => {
    const sheetDate = nextForm.selectedDate || getTodayLocalDate();
    const resolvedOpen = toNum(nextOpening);
    const resolvedClose = computeClosingBalanceValue(resolvedOpen, nextForm);

    return {
      sheetDate,
      openingBalance: resolvedOpen,
      closingBalance: resolvedClose,
      cashPaymentsIn: {
        cash: buildAmountWithEntries(
          nextForm.cashPaymentsIn.cash,
          nextEntriesMap["cashPaymentsIn.cash"]
        ),
        bank: buildAmountWithEntries(
          nextForm.cashPaymentsIn.bank,
          nextEntriesMap["cashPaymentsIn.bank"]
        ),
      },
      wholeSaleSales: {
        cash: buildAmountWithEntries(
          nextForm.wholeSaleSales.cash,
          nextEntriesMap["wholeSaleSales.cash"]
        ),
        bank: buildAmountWithEntries(
          nextForm.wholeSaleSales.bank,
          nextEntriesMap["wholeSaleSales.bank"]
        ),
      },
      retailSales: {
        cash: buildAmountWithEntries(
          nextForm.retailSales.cash,
          nextEntriesMap["retailSales.cash"]
        ),
        bank: buildAmountWithEntries(
          nextForm.retailSales.bank,
          nextEntriesMap["retailSales.bank"]
        ),
      },
      creditSales: {
        cash: buildAmountWithEntries(
          nextForm.creditSales.cash,
          nextEntriesMap["creditSales.cash"]
        ),
      },
      goodsReturn: {
        cash: buildAmountWithEntries(
          nextForm.goodsReturn.cash,
          nextEntriesMap["goodsReturn.cash"]
        ),
      },
      cashPaymentsOut: {
        cash: buildAmountWithEntries(
          nextForm.cashPaymentsOut.cash,
          nextEntriesMap["cashPaymentsOut.cash"]
        ),
        bank: buildAmountWithEntries(
          nextForm.cashPaymentsOut.bank,
          nextEntriesMap["cashPaymentsOut.bank"]
        ),
        making: buildAmountWithEntries(
          nextForm.cashPaymentsOut.making,
          nextEntriesMap["cashPaymentsOut.making"]
        ),
        cashPurchase: buildAmountWithEntries(
          nextForm.cashPaymentsOut.cashPurchase,
          nextEntriesMap["cashPaymentsOut.cashPurchase"]
        ),
      },
      cashDeposit: {
        cash: buildAmountWithEntries(
          nextForm.cashDeposit?.cash,
          nextEntriesMap["cashDeposit.cash"]
        ),
      },
      expense: {
        generalExp: buildAmountWithEntries(
          nextForm.expense.generalExp,
          nextEntriesMap["expense.generalExp"]
        ),
        parcelExp: buildAmountWithEntries(
          nextForm.expense.parcelExp,
          nextEntriesMap["expense.parcelExp"]
        ),
        gst: buildAmountWithEntries(
          nextForm.expense.gst,
          nextEntriesMap["expense.gst"]
        ),
        rent: buildAmountWithEntries(
          nextForm.expense.rent,
          nextEntriesMap["expense.rent"]
        ),
        employeeExp: buildAmountWithEntries(
          nextForm.expense.employeeExp,
          nextEntriesMap["expense.employeeExp"]
        ),
        otherExp: buildAmountWithEntries(
          nextForm.expense.otherExp,
          nextEntriesMap["expense.otherExp"]
        ),
      },
      rent: {
        cash: buildAmountWithEntries(
          nextForm.rent?.cash,
          nextEntriesMap["rent.cash"]
        ),
        bank: buildAmountWithEntries(
          nextForm.rent?.bank,
          nextEntriesMap["rent.bank"]
        ),
      },
      owners: {
        slr: buildAmountWithEntries(
          nextForm.owners.slr,
          nextEntriesMap["owners.slr"]
        ),
        ssr: buildAmountWithEntries(
          nextForm.owners.ssr,
          nextEntriesMap["owners.ssr"]
        ),
      },
      purchase: {
        pr: buildAmountWithEntries(
          nextForm.purchase.pr,
          nextEntriesMap["purchase.pr"]
        ),
        gr: buildAmountWithEntries(
          nextForm.purchase.gr,
          nextEntriesMap["purchase.gr"]
        ),
      },
      onlinePayments: buildOnlinePaymentsPayload(nextStaffMap),
      availableCash: computeAvailableCash(nextForm),
      denomination: nextDenomData || { grandTotal: 0, breakdown: [] },
    };
  };

  const loadFullMonthTable = useCallback(async () => {
    const { startDate, endDate, label } = getCarryForwardBounds();
    setIsLoading(true);
    try {
      const { data: resData } = await axios.get(`${API_BASE_URL}/daysheets`, {
        params: {
          from: startDate,
          to: endDate,
          startDate,
          endDate,
          _t: Date.now(),
        },
      });
      const rawRecords = Array.isArray(resData?.data) ? resData.data : [];
      const records = filterRecordsByDateRange(rawRecords, startDate, endDate);
      setSheetsList(records);
      setTableLabel(label);
      return records;
    } catch (err) {
      setStatusMessage(
        err.response?.data?.message || err.message || "Failed to load DaySheets"
      );
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearEntryBoxesKeepDate = useCallback(
    (message = "", carriedStaff = createEmptyStaffMap()) => {
      const today = getTodayLocalDate();
      setForm((prev) => ({
        ...createInitialFormState(),
        selectedDate: prev.selectedDate || today,
      }));
      setItemEntriesMap(INITIAL_ITEM_ENTRIES);
      setDenominationData(null);
      setStaffPaymentsMap(carriedStaff);
      setHasLoadedRecord(false);
      setPendingRemoteSheet(null);
      setStatusMessage(message);
    },
    []
  );

  const hydrateFromSheet = useCallback((sheet) => {
    if (!sheet) return;

    const sectionVal = (sectionKey, fieldKey, fallback = "") => {
      const node = sheet?.[sectionKey]?.[fieldKey];
      if (!node || typeof node !== "object") return fallback;
      const total = node.total;
      return total !== undefined && total !== null ? String(total) : fallback;
    };

    const nextEntries = { ...INITIAL_ITEM_ENTRIES };
    Object.keys(INITIAL_ITEM_ENTRIES).forEach((compositeKey) => {
      const [sec, fld] = compositeKey.split(".");
      const rows = sheet?.[sec]?.[fld]?.entries;
      nextEntries[compositeKey] = Array.isArray(rows)
        ? rows.map((r, idx) => ({
            id: r.id ?? idx + 1,
            name: r.name ?? "",
            amount: r.amount ?? 0,
          }))
        : [];
    });

    const nextStaff = createEmptyStaffMap();
    STAFF_KEYS.forEach((sKey, idx) => {
      const sData = sheet?.onlinePayments?.[sKey];
      if (sData) {
        const totals = getStaffTotalsFromRecord(sData, sData.openingBalance);
        nextStaff[sKey] = {
          staffCode: sData.staffCode ?? `STAFF ${idx + 1}`,
          staffName: sData.staffName ?? "",
          openingBalance: totals.openingBalance,
          inPayments: Array.isArray(sData.inPayments) ? sData.inPayments : [],
          outPayments: Array.isArray(sData.outPayments) ? sData.outPayments : [],
          inGrandTotal: totals.inGrandTotal,
          outGrandTotal: totals.outGrandTotal,
          netTotal: totals.staffBalance,
          staffBalance: totals.staffBalance,
        };
      }
    });

    const sheetDate = normalizeSheetDate(sheet) || getTodayLocalDate();

    setForm((prev) => ({
      ...prev,
      selectedDate: sheetDate,
      cashPaymentsIn: {
        cash: sectionVal("cashPaymentsIn", "cash", ""),
        bank: sectionVal("cashPaymentsIn", "bank", ""),
      },
      wholeSaleSales: {
        cash: sectionVal("wholeSaleSales", "cash", ""),
        bank: sectionVal("wholeSaleSales", "bank", ""),
      },
      retailSales: {
        cash: sectionVal("retailSales", "cash", ""),
        bank: sectionVal("retailSales", "bank", ""),
      },
      creditSales: {
        cash: sectionVal("creditSales", "cash", ""),
      },
      goodsReturn: {
        cash: sectionVal("goodsReturn", "cash", ""),
      },
      cashPaymentsOut: {
        cash: sectionVal("cashPaymentsOut", "cash", ""),
        bank: sectionVal("cashPaymentsOut", "bank", ""),
        making: sectionVal("cashPaymentsOut", "making", ""),
        cashPurchase: sectionVal("cashPaymentsOut", "cashPurchase", ""),
      },
      cashDeposit: {
        cash: sectionVal("cashDeposit", "cash", ""),
      },
      purchase: {
        pr: sectionVal("purchase", "pr", ""),
        gr: sectionVal("purchase", "gr", ""),
      },
      rent: {
        cash: sectionVal("rent", "cash", ""),
        bank: sectionVal("rent", "bank", ""),
      },
      owners: {
        slr: sectionVal("owners", "slr", ""),
        ssr: sectionVal("owners", "ssr", ""),
      },
      expense: {
        generalExp: sectionVal("expense", "generalExp", ""),
        parcelExp: sectionVal("expense", "parcelExp", ""),
        gst: sectionVal("expense", "gst", ""),
        rent: sectionVal("expense", "rent", ""),
        employeeExp: sectionVal("expense", "employeeExp", ""),
        otherExp: sectionVal("expense", "otherExp", ""),
      },
    }));

    setItemEntriesMap(nextEntries);
    setStaffPaymentsMap(nextStaff);
    setDenominationData(sheet.denomination || null);
    if (sheet.openingBalance !== undefined && sheet.openingBalance !== null) {
      setApiOpeningBalance(toNum(sheet.openingBalance));
    }
    setActiveSheetDate(sheetDate);
    setHasLoadedRecord(true);
    setPendingRemoteSheet(null);
  }, []);

  const loadSheetForDate = useCallback(
    async (dateToLoad = getTodayLocalDate(), availableSheets = sheetsList) => {
      setActiveSheetDate(dateToLoad);
      const carriedOpen = await fetchOpeningBalanceFromApi(
        dateToLoad,
        availableSheets
      );

      try {
        const { data: resData } = await axios.get(`${API_BASE_URL}/daysheets`, {
          params: {
            from: dateToLoad,
            to: dateToLoad,
            startDate: dateToLoad,
            endDate: dateToLoad,
            _t: Date.now(),
          },
        });
        const rawRecords = Array.isArray(resData?.data) ? resData.data : [];
        const records = filterRecordsByDateRange(
          rawRecords,
          dateToLoad,
          dateToLoad
        );
        const exactMatch =
          records.find((r) => normalizeSheetDate(r) === dateToLoad) ||
          records[0];

        if (exactMatch) {
          hydrateFromSheet(exactMatch);
          if (
            carriedOpen !== null &&
            exactMatch.openingBalance !== undefined &&
            toNum(exactMatch.openingBalance) !== toNum(carriedOpen)
          ) {
            setApiOpeningBalance(toNum(carriedOpen));
          }
          setStatusMessage(`Loaded sheet for ${dateToLoad}`);
          return exactMatch;
        }

        const carriedStaff = computeCarriedStaffMapFromSheets(
          availableSheets,
          dateToLoad
        );
        clearEntryBoxesKeepDate("", carriedStaff);
        return null;
      } catch (err) {
        setStatusMessage(
          err.response?.data?.message ||
            err.message ||
            "Failed to load sheet for selected date"
        );
        return null;
      }
    },
    [
      clearEntryBoxesKeepDate,
      fetchOpeningBalanceFromApi,
      hydrateFromSheet,
      sheetsList,
    ]
  );

  const persistSheetToBackend = async (
    nextForm = form,
    nextEntriesMap = itemEntriesMap,
    nextDenomData = denominationData,
    nextStaffMap = staffPaymentsMap,
    sourceLabel = "DaySheet"
  ) => {
    setIsSaving(true);
    setStatusMessage("");
    try {
      const sheetDateStr = nextForm.selectedDate || getTodayLocalDate();
      const carriedFromPrior = resolveOpeningFromSheets(
        sheetsList,
        sheetDateStr
      );
      const effectiveOpening =
        carriedFromPrior !== null ? toNum(carriedFromPrior) : toNum(openingBalance);
      const nextClosing = computeClosingBalanceValue(effectiveOpening, nextForm);

      const nextAvailableCash =
        nextDenomData !== null
          ? toNum(nextDenomData.grandTotal)
          : computeAvailableCash(nextForm);

      const nextOnlineTotal = STAFF_KEYS.reduce((sum, key) => {
        const s = nextStaffMap[key];
        if (!s) return sum;
        return sum + getStaffTotalsFromRecord(s, s.openingBalance).staffBalance;
      }, 0);

      const nextGrandTotal = nextAvailableCash + nextOnlineTotal;
      const nextDifference = nextClosing - nextGrandTotal;

      const payload = buildBackendPayload(
        nextForm,
        nextEntriesMap,
        nextDenomData,
        nextStaffMap,
        effectiveOpening
      );

      const balanceReportPayload = {
        reportDate: sheetDateStr,
        openingBalance: { amount: effectiveOpening },
        closingBalance: { amount: nextClosing },
        grandTotal: { amount: nextGrandTotal },
        difference: { amount: nextDifference },
      };

      const [sheetRes] = await Promise.all([
        axios.post(`${API_BASE_URL}/daysheets`, payload),
        axios.post(`${API_BASE_URL}/reports`, balanceReportPayload),
      ]);

      const savedDoc = {
        ...(sheetRes?.data?.data || payload),
        openingBalance: effectiveOpening,
        closingBalance: nextClosing,
      };

      setApiOpeningBalance(effectiveOpening);
      setSheetsList((prev) => {
        const exists = prev.some(
          (item) => normalizeSheetDate(item) === sheetDateStr
        );
        const baseList = exists
          ? prev.map((item) =>
              normalizeSheetDate(item) === sheetDateStr ? savedDoc : item
            )
          : [...prev, savedDoc];
        return propagateCarryForwardClosing(baseList, sheetDateStr, nextClosing);
      });

      setActiveSheetDate(sheetDateStr);
      setHasLoadedRecord(true);
      setPendingRemoteSheet(null);
      setStatusMessage(
        `${sourceLabel} & Balance Report saved for ${sheetDateStr} (Closing: ${nextClosing})`
      );
      await loadFullMonthTable();
      onSave?.(savedDoc);
      return savedDoc;
    } catch (err) {
      setStatusMessage(
        err.response?.data?.message ||
          err.message ||
          "Failed to save DaySheet and Balance Report"
      );
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const openItemModal = (section, field, title) => {
    const key = `${section}.${field}`;
    setActiveModal({ key, section, field, title });
  };

  const handleSaveItemEntries = async (newEntries, totalAmount) => {
    if (!activeModal) return;
    const { key, section, field, title } = activeModal;

    const normalizedRows = (newEntries || []).map((row, idx) => ({
      id: row.id ?? idx + 1,
      name: typeof row?.name === "string" ? row.name : "",
      amount: toNum(row?.amount),
    }));

    const computedTotal =
      totalAmount !== undefined && totalAmount !== null
        ? toNum(totalAmount)
        : normalizedRows.reduce((sum, r) => sum + toNum(r.amount), 0);

    const nextEntriesMap = {
      ...itemEntriesMap,
      [key]: normalizedRows,
    };
    const nextForm = {
      ...form,
      selectedDate: form.selectedDate || getTodayLocalDate(),
      [section]: {
        ...form[section],
        [field]: String(computedTotal),
      },
    };

    setHasLoadedRecord(true);
    setItemEntriesMap(nextEntriesMap);
    setForm(nextForm);
    await persistSheetToBackend(
      nextForm,
      nextEntriesMap,
      denominationData,
      staffPaymentsMap,
      title || "Modal"
    );
  };

  const handleSaveDenomination = async ({
    breakdown,
    grandTotal: denomGrandTotal,
  }) => {
    const nextDenom = { breakdown, grandTotal: toNum(denomGrandTotal) };
    const nextForm = {
      ...form,
      selectedDate: form.selectedDate || getTodayLocalDate(),
    };
    setHasLoadedRecord(true);
    setForm(nextForm);
    setDenominationData(nextDenom);
    await persistSheetToBackend(
      nextForm,
      itemEntriesMap,
      nextDenom,
      staffPaymentsMap,
      "Cash Denomination"
    );
  };

  const handleSaveStaffPayment = async (payload) => {
    if (!activeStaffKey) return;
    const nextForm = {
      ...form,
      selectedDate: form.selectedDate || getTodayLocalDate(),
    };
    const prevStaff = staffPaymentsMap[activeStaffKey] || {};
    const openingBal =
      payload?.openingBalance !== undefined && payload?.openingBalance !== null
        ? toNum(payload.openingBalance)
        : toNum(prevStaff.openingBalance);
    const inGrandTotal =
      payload?.inGrandTotal !== undefined
        ? toNum(payload.inGrandTotal)
        : (payload?.inPayments || []).reduce((s, r) => s + toNum(r?.amount), 0);
    const outGrandTotal =
      payload?.outGrandTotal !== undefined
        ? toNum(payload.outGrandTotal)
        : (payload?.outPayments || []).reduce(
            (s, r) => s + toNum(r?.amount),
            0
          );
    const staffBalance = computeStaffBalance(
      openingBal,
      inGrandTotal,
      outGrandTotal
    );

    const nextStaffMap = {
      ...staffPaymentsMap,
      [activeStaffKey]: {
        ...prevStaff,
        ...payload,
        staffCode:
          (typeof payload?.staffCode === "string" && payload.staffCode.trim()) ||
          prevStaff.staffCode ||
          `STAFF ${activeStaffKey.replace("staff", "")}`,
        staffName:
          typeof payload?.staffName === "string"
            ? payload.staffName.trim()
            : prevStaff.staffName || "",
        openingBalance: openingBal,
        inGrandTotal,
        outGrandTotal,
        netTotal: staffBalance,
        staffBalance,
      },
    };
    setHasLoadedRecord(true);
    setForm(nextForm);
    setStaffPaymentsMap(nextStaffMap);
    await persistSheetToBackend(
      nextForm,
      itemEntriesMap,
      denominationData,
      nextStaffMap,
      payload?.staffName?.trim() ||
        payload?.staffCode ||
        `STAFF ${activeStaffKey.replace("staff", "")}`
    );
  };

  const handleClear = async () => {
    const today = getTodayLocalDate();
    setForm(createInitialFormState());
    setItemEntriesMap(INITIAL_ITEM_ENTRIES);
    setDenominationData(null);
    setStaffPaymentsMap(createEmptyStaffMap());
    setHasLoadedRecord(false);
    setActiveSheetDate(today);
    setPendingRemoteSheet(null);
    setStatusMessage("");
    const latestSheets = await loadFullMonthTable();
    await loadSheetForDate(today, latestSheets);
    onClear?.();
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      const today = getTodayLocalDate();
      const initialDate = form.selectedDate || today;
      const allSheets = await loadFullMonthTable();
      if (!active) return;
      await loadSheetForDate(initialDate, allSheets);
    };
    init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const eventSource = new EventSource(`${API_BASE_URL}/daysheets/stream`);

    const handleSheetUpdated = (event) => {
      try {
        const payload = JSON.parse(event.data);
        const updatedSheet = payload?.data;
        const updatedDate = normalizeSheetDate(
          updatedSheet || { sheetDate: payload?.sheetDate }
        );

        if (!updatedDate) return;

        setSheetsList((prev) => {
          const exists = prev.some(
            (item) => normalizeSheetDate(item) === updatedDate
          );
          if (payload?.type === "delete") {
            return prev.filter(
              (item) => normalizeSheetDate(item) !== updatedDate
            );
          }
          if (!updatedSheet) return prev;
          const nextList = exists
            ? prev.map((item) =>
                normalizeSheetDate(item) === updatedDate ? updatedSheet : item
              )
            : [updatedSheet, ...prev];
          return propagateCarryForwardClosing(
            nextList,
            updatedDate,
            getSheetClosingBalance(updatedSheet)
          );
        });

        const currentDate = form.selectedDate || getTodayLocalDate();
        if (updatedDate > currentDate) {
          const carried = resolveOpeningFromSheets(
            [
              ...sheetsList.filter((s) => normalizeSheetDate(s) !== updatedDate),
              ...(payload?.type === "delete" ? [] : [updatedSheet]),
            ],
            currentDate
          );
          if (carried !== null) {
            setApiOpeningBalance(carried);
          }
        }

        if (updatedDate === currentDate) {
          const isUserEditing = Boolean(
            activeModal ||
              showDenominationModal ||
              activeStaffKey ||
              document.activeElement?.closest("input, textarea, select")
          );

          if (payload?.type === "delete") {
            clearEntryBoxesKeepDate(`Deleted sheet for ${updatedDate}`);
          } else if (updatedSheet) {
            if (isUserEditing) {
              setPendingRemoteSheet(updatedSheet);
              setStatusMessage(
                `New update saved for ${updatedDate} — click Sync now`
              );
            } else {
              hydrateFromSheet(updatedSheet);
              setStatusMessage(`Live synced for ${updatedDate}`);
            }
          }
        }
      } catch (err) {
        console.error("Failed to parse daysheet SSE event:", err);
      }
    };

    eventSource.addEventListener("daysheet-updated", handleSheetUpdated);

    return () => {
      eventSource.removeEventListener("daysheet-updated", handleSheetUpdated);
      eventSource.close();
    };
  }, [
    activeModal,
    activeStaffKey,
    clearEntryBoxesKeepDate,
    form.selectedDate,
    hydrateFromSheet,
    sheetsList,
    showDenominationModal,
  ]);

  const handleDateChange = async (e) => {
    const nextDate = e.target.value || getTodayLocalDate();
    setForm((prev) => ({ ...prev, selectedDate: nextDate }));
    await loadSheetForDate(nextDate, sheetsList);
  };

  const handleSave = () => {
    persistSheetToBackend(
      { ...form, selectedDate: form.selectedDate || getTodayLocalDate() },
      itemEntriesMap,
      denominationData,
      staffPaymentsMap,
      "DaySheet"
    );
  };

  const handleView = async () => {
    const effectiveDate = form.selectedDate || getTodayLocalDate();
    setIsLoading(true);
    await fetchOpeningBalanceFromApi(effectiveDate, sheetsList);
    try {
      const { data: resData } = await axios.get(`${API_BASE_URL}/daysheets`, {
        params: {
          from: effectiveDate,
          to: effectiveDate,
          startDate: effectiveDate,
          endDate: effectiveDate,
          _t: Date.now(),
        },
      });
      const rawRecords = Array.isArray(resData?.data) ? resData.data : [];
      const records = filterRecordsByDateRange(
        rawRecords,
        effectiveDate,
        effectiveDate
      );
      setSheetsList(records);
      setTableLabel(`Date: ${effectiveDate}`);
      setStatusMessage(
        records.length > 0
          ? `Showing record for ${effectiveDate}`
          : `No DaySheet found for ${effectiveDate}`
      );
      onView?.({
        date: effectiveDate,
        data: records,
      });
    } catch (err) {
      setStatusMessage(
        err.response?.data?.message || err.message || "Failed to load DaySheet"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const displayedAvailableCash = !hasLoadedRecord
    ? ""
    : denominationData !== null
      ? String(denominationData.grandTotal)
      : String(availableCash);

  return (
    <>
      <Topbar
        logoSrc="/logo.png"
        businessDate={
          activeSheetDate || form.selectedDate || getTodayLocalDate()
        }
      />

      <div className="min-h-screen w-full overflow-x-clip text-slate-900">
        <div className="mx-0 w-full max-w-none rounded-sm border border-slate-500/70 bg-[#99a3a3] p-3 text-slate-900 shadow-md sm:p-5">
          {pendingRemoteSheet && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xs border border-amber-700 bg-amber-100 px-3 py-1.5 text-[12px] font-semibold text-amber-950">
              <span>
                Another user saved changes for {pendingRemoteSheet.sheetDate}.
              </span>
              <button
                type="button"
                onClick={() => {
                  hydrateFromSheet(pendingRemoteSheet);
                  setStatusMessage(
                    `Live synced for ${pendingRemoteSheet.sheetDate}`
                  );
                }}
                className="rounded-xs border border-amber-800 bg-white px-2.5 py-0.5 text-[12px] font-bold text-amber-950 hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-800"
              >
                Sync now
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-x-8">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 sm:gap-x-6 lg:col-span-8">
              <div className="space-y-3.5">
                <SectionGroup
                  title="Available Cash"
                  titleColorClass="text-emerald-950 border-emerald-900/30"
                >
                  <EntryFieldRow
                    label="Available Cash"
                    value={displayedAvailableCash}
                    onOpenModal={() => setShowDenominationModal(true)}
                    labelWidthClass="w-24"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="emerald"
                    valueColorClass="font-semibold text-emerald-950"
                  />
                </SectionGroup>

                <SectionGroup
                  title="Payments In"
                  titleColorClass="text-sky-950 border-sky-900/25"
                >
                  <EntryFieldRow
                    label="Cash"
                    value={form.cashPaymentsIn.cash}
                    onOpenModal={() =>
                      openItemModal(
                        "cashPaymentsIn",
                        "cash",
                        "Cash Payments In — Cash"
                      )
                    }
                    alignRight
                    labelWidthClass="w-24"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="sky"
                    valueColorClass="text-sky-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Bank"
                    value={form.cashPaymentsIn.bank}
                    onOpenModal={() =>
                      openItemModal(
                        "cashPaymentsIn",
                        "bank",
                        "Cash Payments In — Bank"
                      )
                    }
                    alignRight
                    labelWidthClass="w-24"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="sky"
                    valueColorClass="text-sky-950 font-medium"
                  />
                </SectionGroup>

                <SectionGroup
                  title="Wholse Sales"
                  titleColorClass="text-sky-950 border-sky-900/25"
                >
                  <EntryFieldRow
                    label="Cash"
                    value={form.wholeSaleSales.cash}
                    onOpenModal={() =>
                      openItemModal(
                        "wholeSaleSales",
                        "cash",
                        "Wholse Sales — Cash"
                      )
                    }
                    alignRight
                    labelWidthClass="w-24"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="sky"
                    valueColorClass="text-sky-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Bank"
                    value={form.wholeSaleSales.bank}
                    onOpenModal={() =>
                      openItemModal(
                        "wholeSaleSales",
                        "bank",
                        "Wholse Sales — Bank"
                      )
                    }
                    alignRight
                    labelWidthClass="w-24"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="sky"
                    valueColorClass="text-sky-950 font-medium"
                  />
                </SectionGroup>

                <SectionGroup
                  title="Retail Sales"
                  titleColorClass="text-sky-950 border-sky-900/25"
                >
                  <EntryFieldRow
                    label="Cash"
                    value={form.retailSales.cash}
                    onOpenModal={() =>
                      openItemModal(
                        "retailSales",
                        "cash",
                        "Retail Sales — Cash"
                      )
                    }
                    alignRight
                    labelWidthClass="w-24"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="sky"
                    valueColorClass="text-sky-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Bank"
                    value={form.retailSales.bank}
                    onOpenModal={() =>
                      openItemModal(
                        "retailSales",
                        "bank",
                        "Retail Sales — Bank"
                      )
                    }
                    alignRight
                    labelWidthClass="w-24"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="sky"
                    valueColorClass="text-sky-950 font-medium"
                  />
                </SectionGroup>

                <SectionGroup
                  title="Credit Sales"
                  titleColorClass="text-sky-950 border-sky-900/25"
                >
                  <EntryFieldRow
                    label="Cash"
                    value={form.creditSales.cash}
                    onOpenModal={() =>
                      openItemModal(
                        "creditSales",
                        "cash",
                        "Credit Sales — Cash"
                      )
                    }
                    alignRight
                    labelWidthClass="w-24"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="sky"
                    valueColorClass="text-sky-950 font-medium"
                  />
                </SectionGroup>

                <SectionGroup
                  title="Goods Return"
                  titleColorClass="text-amber-950 border-amber-900/25"
                >
                  <EntryFieldRow
                    label="Cash"
                    value={form.goodsReturn.cash}
                    onOpenModal={() =>
                      openItemModal(
                        "goodsReturn",
                        "cash",
                        "Goods Return — Cash"
                      )
                    }
                    labelWidthClass="w-24"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-amber-950 font-medium"
                  />
                </SectionGroup>
              </div>

              <div className="space-y-3.5">
                <SectionGroup
                  title="Payments Out"
                  titleColorClass="text-rose-950 border-rose-900/25"
                >
                  <EntryFieldRow
                    label="Cash"
                    value={form.cashPaymentsOut.cash}
                    onOpenModal={() =>
                      openItemModal(
                        "cashPaymentsOut",
                        "cash",
                        "Cash Payments Out — Cash"
                      )
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-rose-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Bank"
                    value={form.cashPaymentsOut.bank}
                    onOpenModal={() =>
                      openItemModal(
                        "cashPaymentsOut",
                        "bank",
                        "Cash Payments Out — Bank"
                      )
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-rose-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Making"
                    value={form.cashPaymentsOut.making}
                    onOpenModal={() =>
                      openItemModal(
                        "cashPaymentsOut",
                        "making",
                        "Cash Payments Out — Making"
                      )
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-rose-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Cash Purchase"
                    value={form.cashPaymentsOut.cashPurchase}
                    onOpenModal={() =>
                      openItemModal(
                        "cashPaymentsOut",
                        "cashPurchase",
                        "Cash Payments Out — Cash Purchase"
                      )
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-rose-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Cash Deposit"
                    value={form.cashDeposit.cash}
                    onOpenModal={() =>
                      openItemModal(
                        "cashDeposit",
                        "cash",
                        "Cash Payments Out — Cash Deposit"
                      )
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-rose-950 font-medium"
                  />
                </SectionGroup>

                <SectionGroup
                  title="Expense"
                  titleColorClass="text-rose-950 border-rose-900/25"
                >
                  <EntryFieldRow
                    label="General Exp"
                    value={form.expense.generalExp}
                    onOpenModal={() =>
                      openItemModal(
                        "expense",
                        "generalExp",
                        "Expense — General Exp"
                      )
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-rose-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Parcel Exp"
                    value={form.expense.parcelExp}
                    onOpenModal={() =>
                      openItemModal(
                        "expense",
                        "parcelExp",
                        "Expense — Parcel Exp"
                      )
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-rose-950 font-medium"
                  />
                  <EntryFieldRow
                    label="GST"
                    value={form.expense.gst}
                    onOpenModal={() =>
                      openItemModal("expense", "gst", "Expense — GST")
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-rose-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Employee Exp"
                    value={form.expense.employeeExp}
                    onOpenModal={() =>
                      openItemModal(
                        "expense",
                        "employeeExp",
                        "Expense — Employee Exp"
                      )
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-rose-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Other Exp"
                    value={form.expense.otherExp}
                    onOpenModal={() =>
                      openItemModal(
                        "expense",
                        "otherExp",
                        "Expense — Other Exp"
                      )
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="rose"
                    valueColorClass="text-rose-950 font-medium"
                  />
                </SectionGroup>

                <SectionGroup
                  title="Rent"
                  titleColorClass="text-indigo-950 border-indigo-900/25"
                >
                  <EntryFieldRow
                    label="Cash"
                    value={form.rent.cash}
                    onOpenModal={() =>
                      openItemModal("rent", "cash", "Rent — Cash")
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="indigo"
                    valueColorClass="text-indigo-950 font-medium"
                  />
                  <EntryFieldRow
                    label="Bank"
                    value={form.rent.bank}
                    onOpenModal={() =>
                      openItemModal("rent", "bank", "Rent — Bank")
                    }
                    labelWidthClass="w-24 sm:w-28"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="indigo"
                    valueColorClass="text-indigo-950 font-medium"
                  />
                </SectionGroup>
              </div>

              <div className="space-y-5">
                <SectionGroup
                  title="Owners"
                  titleColorClass="text-indigo-950 border-indigo-900/25"
                >
                  <EntryFieldRow
                    label="SL Reddy"
                    value={form.owners.slr}
                    onOpenModal={() =>
                      openItemModal("owners", "slr", "Owners — SLR")
                    }
                    labelWidthClass="w-20"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="indigo"
                    valueColorClass="text-indigo-950 font-medium"
                  />
                  <EntryFieldRow
                    label="SS Reddy"
                    value={form.owners.ssr}
                    onOpenModal={() =>
                      openItemModal("owners", "ssr", "Owners — SSR")
                    }
                    labelWidthClass="w-20"
                    inputWidthClass="w-28 sm:w-32"
                    accentColor="indigo"
                    valueColorClass="text-indigo-950 font-medium"
                  />
                </SectionGroup>

                <SectionGroup
                  title="Online Payments"
                  titleColorClass="text-indigo-950 border-indigo-900/25"
                >
                  {STAFF_KEYS.map((staffKey, index) => {
                    const staffLabel = `STAFF ${index + 1}`;
                    const savedStaff = staffPaymentsMap[staffKey];
                    const hasSavedRows =
                      Array.isArray(savedStaff?.inPayments) ||
                      Array.isArray(savedStaff?.outPayments);
                    const computed = savedStaff
                      ? getStaffTotalsFromRecord(
                          savedStaff,
                          savedStaff.openingBalance
                        )
                      : null;
                    const displayVal =
                      computed && hasLoadedRecord && hasSavedRows
                        ? String(computed.staffBalance)
                        : "";

                    return (
                      <EntryFieldRow
                        key={staffKey}
                        label={savedStaff?.staffName?.trim() || staffLabel}
                        value={displayVal}
                        onOpenModal={() => setActiveStaffKey(staffKey)}
                        labelWidthClass="w-20"
                        inputWidthClass="w-28 sm:w-32"
                        accentColor="indigo"
                        valueColorClass="text-indigo-950 font-medium"
                      />
                    );
                  })}
                </SectionGroup>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSave}
                    className="h-8 w-20 rounded-xs border border-sky-800 bg-[#d5dce2] text-[13px] font-semibold text-sky-950 shadow-xs transition hover:border-sky-900 hover:bg-[#e3e9ee] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800 disabled:opacity-60"
                  >
                    {isSaving ? "Saving..." : "Save"}
                  </button>

                  <button
                    type="button"
                    onClick={handleClear}
                    className="h-8 w-20 rounded-xs border border-slate-600 bg-[#d5dce2] text-[13px] font-medium text-slate-900 shadow-xs transition hover:border-slate-800 hover:bg-[#e3e9ee] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-800"
                  >
                    Clear
                  </button>
                </div>

                <div className="space-y-2 pt-2">
                  <div className="flex flex-wrap items-center justify-start gap-2">
                    <label
                      htmlFor="sheet-date"
                      className="w-16 shrink-0 text-left text-[13px] font-semibold text-sky-950 sm:w-20"
                    >
                      Date:
                    </label>
                    <input
                      id="sheet-date"
                      type="date"
                      value={form.selectedDate || getTodayLocalDate()}
                      onChange={handleDateChange}
                      className="h-7 w-28 shrink-0 rounded-xs border border-sky-700 bg-[#d8e3ec] px-1.5 text-[12px] font-medium text-sky-950 transition hover:border-sky-800 focus:border-sky-800 focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800 sm:w-32"
                    />

                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={handleView}
                      className="h-8 w-20 shrink-0 rounded-xs border border-slate-600 bg-[#d5dce2] text-[13px] font-semibold text-slate-900 shadow-xs transition hover:border-slate-800 hover:bg-[#e3e9ee] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-800 disabled:opacity-60 sm:w-24"
                    >
                      {isLoading ? "Loading..." : "View"}
                    </button>
                  </div>

                  {statusMessage && (
                    <p className="pt-1 text-[12px] font-semibold text-sky-950">
                      {statusMessage}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-xs border border-slate-500/80 bg-[#889494]/90 p-4 text-slate-950 shadow-lg lg:col-span-4">
              <h2 className="border-b border-slate-500/60 pb-1.5 text-center text-sm font-bold tracking-wide text-white drop-shadow-xs">
                Day Calculations
              </h2>
              <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                <span className="font-semibold text-sky-950">
                  OPENING BALENCE:
                </span>
                <span className="font-semibold text-slate-950">
                  {openingBalance}
                </span>
              </p>
              <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                <span className="font-semibold text-sky-950">
                  CLOSING BALENCE:
                </span>
                <span className="font-semibold text-emerald-950">
                  {closingBalance}
                </span>
              </p>
              <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                <span className="font-semibold text-sky-950">GRAND TOTAL:</span>
                <span className="font-semibold text-indigo-950">
                  {grandTotal}
                </span>
              </p>
              <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                <span className="font-semibold text-sky-950">DIFFERNECE:</span>
                <span
                  className={`font-bold ${
                    difference === 0 ? "text-emerald-950" : "text-rose-950"
                  }`}
                >
                  {difference}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <CashEntriesModal
        isOpen={Boolean(activeModal)}
        title={activeModal?.title}
        entries={activeModal ? itemEntriesMap[activeModal.key] || [] : []}
        onClose={() => setActiveModal(null)}
        onSave={handleSaveItemEntries}
      />

      <DenominationModal
        isOpen={showDenominationModal}
        initialData={denominationData}
        onClose={() => setShowDenominationModal(false)}
        onSave={handleSaveDenomination}
      />

      <StaffOnlinePaymentsModal
        isOpen={Boolean(activeStaffKey)}
        staffKey={activeStaffKey}
        staffLabel={
          activeStaffKey
            ? `STAFF ${activeStaffKey.replace("staff", "")}`
            : "STAFF 1"
        }
        sheetDate={form.selectedDate || getTodayLocalDate()}
        openingBalance={
          activeStaffKey
            ? toNum(staffPaymentsMap[activeStaffKey]?.openingBalance)
            : 0
        }
        initialData={activeStaffKey ? staffPaymentsMap[activeStaffKey] : null}
        onClose={() => setActiveStaffKey(null)}
        onSave={handleSaveStaffPayment}
      />
    </>
  );
}