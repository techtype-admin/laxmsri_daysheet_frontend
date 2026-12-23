import { useCallback, useState } from "react";
import axios from "axios";
import Topbar from "../components/Topbar.jsx";
import CashEntriesModal from "../components/modals/CashEntriesModal.jsx";
import DenominationModal from "../components/modals/denominationModal.jsx";
import StaffOnlinePaymentsModal from "../components/modals/StaffOnlinePaymentsModal.jsx";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000/api";

const STAFF_KEYS = ["staff1", "staff2", "staff3", "staff4", "staff5"];
const EDITABLE_PAST_DAYS = 2;
const BUSINESS_TIME_ZONE = "Asia/Kolkata";

const SHEET_SECTIONS = [
  ["cashPaymentsIn", ["cash", "bank"]],
  ["wholeSaleSales", ["cash", "bank"]],
  ["retailSales", ["cash", "bank"]],
  ["creditSales", ["cash"]],
  ["goodsReturn", ["cash"]],
  ["cashPaymentsOut", ["cash", "bank", "making", "cashPurchase"]],
  ["cashDeposit", ["cash"]],
  [
    "expense",
    ["generalExp", "parcelExp", "gst", "rent", "employeeExp", "otherExp"],
  ],
  ["rent", ["cash", "bank"]],
  ["owners", ["slr", "ssr"]],
  ["purchase", ["pr", "gr"]],
];

const createInitialFormState = () => ({
  cashPaymentsIn: { cash: "", bank: "" },
  goodsReturn: { cash: "" },
  wholeSaleSales: { cash: "", bank: "" },
  retailSales: { cash: "", bank: "" },
  creditSales: { cash: "" },
  cashPaymentsOut: { cash: "", bank: "", making: "", cashPurchase: "" },
  cashDeposit: { cash: "" },
  purchase: { pr: "", gr: "" },
  rent: { cash: "", bank: "" },
  owners: { slr: "", ssr: "" },
  expense: {
    generalExp: "",
    parcelExp: "",
    gst: "",
    rent: "",
    employeeExp: "",
    otherExp: "",
  },
  selectedDate: "",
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

const createEmptyCarriedStaffKeys = () => ({
  staff1: false,
  staff2: false,
  staff3: false,
  staff4: false,
  staff5: false,
});

const toNum = (val) => {
  if (val === "" || val === null || val === undefined) return 0;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
};

const getLocalTodayStr = (timeZone = BUSINESS_TIME_ZONE) => {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to local clock
  }
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getPreviousDateStr = (dateStr) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "")) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
};

const getDayAgeFromToday = (dateStr, todayStr) => {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "") ||
    !/^\d{4}-\d{2}-\d{2}$/.test(todayStr || "")
  ) {
    return Infinity;
  }
  const [ty, tm, td] = todayStr.split("-").map(Number);
  const [sy, sm, sd] = dateStr.split("-").map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const sheetUtc = Date.UTC(sy, sm - 1, sd);
  return Math.floor((todayUtc - sheetUtc) / 86400000);
};

const normalizeSheetDate = (sheet) => {
  const raw = sheet?.sheetDate || sheet?.fromDate || sheet?.date || "";
  return raw ? String(raw).slice(0, 10) : "";
};

const getMonthKey = (dateStr) =>
  typeof dateStr === "string" && dateStr.length >= 7 ? dateStr.slice(0, 7) : "";

const extractOpeningBalance = (resData) => {
  const raw =
    resData?.data?.openingBalance?.amount ??
    resData?.data?.openingBalance ??
    resData?.openingBalance?.amount ??
    resData?.openingBalance ??
    resData?.data?.amount;

  return raw !== undefined && raw !== null ? toNum(raw) : 0;
};

const computeClosingBalance = (openingBalance, form) => {
  const inflows =
    toNum(openingBalance) +
    toNum(form.cashPaymentsIn?.cash) +
    toNum(form.wholeSaleSales?.cash) +
    toNum(form.retailSales?.cash);

  const outflows =
    toNum(form.cashPaymentsOut?.cash) +
    toNum(form.cashPaymentsOut?.making) +
    toNum(form.cashPaymentsOut?.cashPurchase) +
    toNum(form.cashDeposit?.cash) +
    toNum(form.expense?.generalExp) +
    toNum(form.expense?.parcelExp) +
    toNum(form.rent?.cash) +
    toNum(form.expense?.employeeExp) +
    toNum(form.expense?.otherExp) +
    toNum(form.owners?.slr) +
    toNum(form.owners?.ssr);

  return inflows - outflows;
};

const getRawStaffFromSheet = (sheet, key, index) => {
  const map = sheet?.onlinePayments;
  if (!map || typeof map !== "object") return null;

  return (
    map[key] ||
    map[key.toUpperCase()] ||
    map[`staff_${index + 1}`] ||
    map[`STAFF ${index + 1}`] ||
    null
  );
};

const normalizeStaffEntry = (staff, index) => {
  if (!staff || typeof staff !== "object") return null;

  const inPayments = Array.isArray(staff.inPayments) ? staff.inPayments : [];
  const outPayments = Array.isArray(staff.outPayments) ? staff.outPayments : [];

  const inGrandTotal =
    staff.inGrandTotal !== undefined && staff.inGrandTotal !== null
      ? toNum(staff.inGrandTotal)
      : inPayments.reduce((s, r) => s + toNum(r?.amount), 0);

  const outGrandTotal =
    staff.outGrandTotal !== undefined && staff.outGrandTotal !== null
      ? toNum(staff.outGrandTotal)
      : outPayments.reduce((s, r) => s + toNum(r?.amount), 0);

  const opening = toNum(staff.openingBalance);
  const rawBalance =
    staff.staffBalance ?? staff.netTotal ?? staff.balance ?? staff.closingBalance;
  const computedBalance =
    rawBalance !== undefined && rawBalance !== null
      ? toNum(rawBalance)
      : opening + inGrandTotal - outGrandTotal;

  return {
    ...staff,
    staffCode: (staff.staffCode || `STAFF ${index + 1}`).trim(),
    staffName: (staff.staffName || "").trim(),
    openingBalance: opening,
    inPayments,
    outPayments,
    inGrandTotal,
    outGrandTotal,
    netTotal: computedBalance,
    staffBalance: computedBalance,
  };
};

const buildNextDayStaffMap = (prevSheet, currentDateStr) => {
  const nextMap = createEmptyStaffMap();
  const carriedKeys = createEmptyCarriedStaffKeys();

  if (!prevSheet?.onlinePayments || typeof prevSheet.onlinePayments !== "object") {
    return { nextMap, carriedKeys };
  }

  const sameMonth =
    !prevSheet.sheetDate ||
    getMonthKey(prevSheet.sheetDate) === getMonthKey(currentDateStr);

  STAFF_KEYS.forEach((key, idx) => {
    const raw = getRawStaffFromSheet(prevSheet, key, idx);
    const normalized = normalizeStaffEntry(raw, idx);
    if (!normalized) return;

    const nextOpening = sameMonth ? toNum(normalized.staffBalance) : 0;
    nextMap[key] = {
      staffCode: normalized.staffCode,
      staffName: normalized.staffName,
      openingBalance: nextOpening,
      inPayments: [],
      outPayments: [],
      inGrandTotal: 0,
      outGrandTotal: 0,
      netTotal: nextOpening,
      staffBalance: nextOpening,
      isCarriedForward: nextOpening !== 0,
    };
    if (nextOpening !== 0) {
      carriedKeys[key] = true;
    }
  });

  return { nextMap, carriedKeys };
};

const buildNextDayDenomination = (prevSheet) => {
  if (!prevSheet || typeof prevSheet !== "object") return null;

  const prevDenom = prevSheet.denomination;
  if (prevDenom && typeof prevDenom === "object") {
    const breakdown = Array.isArray(prevDenom.breakdown)
      ? prevDenom.breakdown.map((row) => ({ ...row }))
      : [];
    const grandTotal =
      prevDenom.grandTotal !== undefined && prevDenom.grandTotal !== null
        ? toNum(prevDenom.grandTotal)
        : breakdown.reduce(
            (sum, row) => sum + toNum(row?.subtotal ?? row?.amount ?? row?.total),
            0
          );

    if (breakdown.length > 0 || grandTotal > 0) {
      return {
        ...prevDenom,
        breakdown,
        grandTotal,
        isCarriedForward: true,
      };
    }
  }

  if (prevSheet.availableCash !== undefined && prevSheet.availableCash !== null) {
    const amt = toNum(prevSheet.availableCash);
    return amt > 0
      ? { grandTotal: amt, breakdown: [], isCarriedForward: true }
      : null;
  }

  return null;
};

const computeOnlinePaymentsTotal = (staffPaymentsMap = {}) =>
  STAFF_KEYS.reduce((sum, key, idx) => {
    const normalized = normalizeStaffEntry(staffPaymentsMap[key], idx);
    if (!normalized) return sum;
    return sum + toNum(normalized.staffBalance);
  }, 0);

const hydrateSheetIntoState = (sheet, dateStr) => {
  const nextForm = createInitialFormState();
  nextForm.selectedDate = dateStr;
  const nextEntries = { ...INITIAL_ITEM_ENTRIES };

  for (const [section, fields] of SHEET_SECTIONS) {
    for (const field of fields) {
      const raw = sheet?.[section]?.[field];
      const entries = Array.isArray(raw?.entries)
        ? raw.entries.map((row, idx) => ({
            id: row?.id ?? idx + 1,
            name: row?.name ?? "",
            amount: row?.amount ?? "",
          }))
        : [];
      const total =
        raw?.total !== undefined && raw?.total !== null
          ? String(raw.total)
          : entries.length > 0
            ? String(entries.reduce((s, r) => s + toNum(r.amount), 0))
            : "";

      nextEntries[`${section}.${field}`] = entries;
      nextForm[section][field] = total;
    }
  }

  const nextStaffMap = createEmptyStaffMap();
  STAFF_KEYS.forEach((key, idx) => {
    const rawStaff = getRawStaffFromSheet(sheet, key, idx);
    const normalized = normalizeStaffEntry(rawStaff, idx);
    if (normalized) {
      nextStaffMap[key] = { ...normalized, isCarriedForward: false };
    }
  });

  const hasDenomObj =
    sheet?.denomination && typeof sheet.denomination === "object";
  const denomGrandTotal = hasDenomObj
    ? toNum(sheet.denomination.grandTotal)
    : sheet?.availableCash !== undefined && sheet?.availableCash !== null
      ? toNum(sheet.availableCash)
      : 0;

  const denom = hasDenomObj
    ? {
        ...sheet.denomination,
        grandTotal: denomGrandTotal,
        isCarriedForward: false,
      }
    : denomGrandTotal > 0
      ? { grandTotal: denomGrandTotal, breakdown: [], isCarriedForward: false }
      : null;

  return {
    nextForm,
    nextEntries,
    nextDenomination: denom,
    nextStaffMap,
    fallbackOpening:
      sheet?.openingBalance !== undefined && sheet?.openingBalance !== null
        ? toNum(sheet.openingBalance)
        : null,
  };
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
  const [, setCarriedEntryKeys] = useState({});
  const [activeModal, setActiveModal] = useState(null);
  const [showDenominationModal, setShowDenominationModal] = useState(false);
  const [denominationData, setDenominationData] = useState(null);
  const [, setIsCarriedDenomination] = useState(false);
  const [staffPaymentsMap, setStaffPaymentsMap] = useState(createEmptyStaffMap);
  const [, setCarriedStaffKeys] = useState(createEmptyCarriedStaffKeys);
  const [activeStaffKey, setActiveStaffKey] = useState(null);
  const [openingBalance, setOpeningBalance] = useState(null);
  const [openingMeta, setOpeningMeta] = useState(null);
  const [loadedSheetDate, setLoadedSheetDate] = useState("");
  const [isLoadingOpening, setIsLoadingOpening] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  const todayStr = getLocalTodayStr();
  const dayAge = form.selectedDate
    ? getDayAgeFromToday(form.selectedDate, todayStr)
    : 0;
  const isFutureDate = Boolean(form.selectedDate && form.selectedDate > todayStr);
  const isPastSheetDate = Boolean(
    form.selectedDate && form.selectedDate < todayStr
  );
  const isEditablePastDate =
    isPastSheetDate && dayAge >= 1 && dayAge <= EDITABLE_PAST_DAYS;
  const isSheetReadOnly = Boolean(
    form.selectedDate && (isFutureDate || dayAge > EDITABLE_PAST_DAYS)
  );

  const fetchOpeningBalanceForDate = useCallback(async (selectedDate) => {
    if (!selectedDate) {
      setOpeningBalance(null);
      setOpeningMeta(null);
      return null;
    }

    setIsLoadingOpening(true);
    try {
      const { data: resData } = await axios.get(
        `${API_BASE_URL}/reports/opening-balance`,
        { params: { date: selectedDate, prefer: "report" } }
      );
      const carriedOpening = extractOpeningBalance(resData);
      const meta = {
        source: resData?.data?.source || "",
        sourceDate: resData?.data?.sourceDate || "",
      };
      setOpeningBalance(carriedOpening);
      setOpeningMeta(meta);
      return { amount: carriedOpening, meta };
    } catch {
      setOpeningBalance(0);
      setOpeningMeta(null);
      return { amount: 0, meta: null };
    } finally {
      setIsLoadingOpening(false);
    }
  }, []);

  const findLatestPriorSheet = useCallback(async (dateStr) => {
    const prevDate = getPreviousDateStr(dateStr);
    if (prevDate) {
      try {
        const { data: prevRes } = await axios.get(
          `${API_BASE_URL}/daysheets/${prevDate}`
        );
        const prevSheet = prevRes?.data || prevRes?.sheet || prevRes;
        if (prevSheet && normalizeSheetDate(prevSheet)) return prevSheet;
      } catch {
        // Fall through to multi-day range lookup
      }
    }

    try {
      const { data: listRes } = await axios.get(`${API_BASE_URL}/daysheets`, {
        params: { to: prevDate || dateStr, _t: Date.now() },
      });
      const list = Array.isArray(listRes?.data) ? listRes.data : [];
      const prior = list
        .filter((item) => {
          const d = normalizeSheetDate(item);
          return d && d < dateStr;
        })
        .sort((a, b) =>
          normalizeSheetDate(b).localeCompare(normalizeSheetDate(a))
        );
      return prior[0] || null;
    } catch {
      return null;
    }
  }, []);

  const loadSheetByDate = useCallback(
    async (dateStr, { showNotFoundMessage = false } = {}) => {
      if (!dateStr) return;

      setIsLoadingOpening(true);
      setSaveStatus(null);

      const carriedPromise = fetchOpeningBalanceForDate(dateStr);

      try {
        const { data: resData } = await axios.get(
          `${API_BASE_URL}/daysheets/${dateStr}`
        );
        const sheet = resData?.data || resData?.sheet || resData;
        const hydrated = hydrateSheetIntoState(sheet, dateStr);
        const carried = await carriedPromise;

        setForm(hydrated.nextForm);
        setItemEntriesMap(hydrated.nextEntries);
        setCarriedEntryKeys({});
        setDenominationData(hydrated.nextDenomination);
        setIsCarriedDenomination(false);
        setStaffPaymentsMap(hydrated.nextStaffMap);
        setCarriedStaffKeys(createEmptyCarriedStaffKeys());

        if (carried?.meta?.source && carried.meta.source !== "default") {
          setOpeningBalance(carried.amount);
          setOpeningMeta(carried.meta);
        } else if (hydrated.fallbackOpening !== null) {
          setOpeningBalance(hydrated.fallbackOpening);
        }

        setLoadedSheetDate(dateStr);
        onView?.({ date: dateStr, sheet });
      } catch (err) {
        setLoadedSheetDate("");
        setForm({ ...createInitialFormState(), selectedDate: dateStr });
        setItemEntriesMap(INITIAL_ITEM_ENTRIES);
        setCarriedEntryKeys({});
        setDenominationData(null);
        setIsCarriedDenomination(false);
        setStaffPaymentsMap(createEmptyStaffMap());
        setCarriedStaffKeys(createEmptyCarriedStaffKeys());

        const carried = await carriedPromise;

        if (err?.response?.status === 404) {
          const prevSheet = await findLatestPriorSheet(dateStr);
          if (prevSheet) {
            const { nextMap, carriedKeys } = buildNextDayStaffMap(
              prevSheet,
              dateStr
            );
            const nextDenom = buildNextDayDenomination(prevSheet);
            setStaffPaymentsMap(nextMap);
            setCarriedStaffKeys(carriedKeys);
            setDenominationData(nextDenom);
            setIsCarriedDenomination(Boolean(nextDenom));
          }

          if (showNotFoundMessage) {
            setSaveStatus({
              type: "error",
              message: `No saved DaySheet found for ${dateStr}. Showing carried opening balance.`,
            });
          }
          onView?.({ date: dateStr, openingBalance: carried?.amount ?? 0 });
        } else {
          setSaveStatus({
            type: "error",
            message:
              err?.response?.data?.message ||
              err?.message ||
              "Failed to load DaySheet.",
          });
        }
      } finally {
        setIsLoadingOpening(false);
      }
    },
    [fetchOpeningBalanceForDate, findLatestPriorSheet, onView]
  );

  const openItemModal = (section, field, title) => {
    setActiveModal({ key: `${section}.${field}`, section, field, title });
  };

  const handleSaveItemEntries = (newEntries, totalAmount) => {
    if (isSheetReadOnly || !activeModal) {
      setActiveModal(null);
      return;
    }
    const { key, section, field } = activeModal;
    const rows = Array.isArray(newEntries) ? newEntries : [];
    const total =
      totalAmount !== undefined && totalAmount !== null ? String(totalAmount) : "";

    setItemEntriesMap((prev) => ({ ...prev, [key]: rows }));
    setCarriedEntryKeys((prev) => ({ ...prev, [key]: false }));
    setForm((prev) => ({
      ...prev,
      [section]: { ...prev[section], [field]: total },
    }));
    setSaveStatus(null);
    setActiveModal(null);
  };

  const handleSaveDenomination = (data) => {
    if (isSheetReadOnly) {
      setShowDenominationModal(false);
      return;
    }
    setDenominationData(data ? { ...data, isCarriedForward: false } : null);
    setIsCarriedDenomination(false);
    setSaveStatus(null);
    setShowDenominationModal(false);
  };

  const handleSaveStaffPayment = (payload) => {
    if (isSheetReadOnly || !activeStaffKey) {
      setActiveStaffKey(null);
      return;
    }
    const idx = STAFF_KEYS.indexOf(activeStaffKey);
    const nextStaff = normalizeStaffEntry(payload, idx >= 0 ? idx : 0);

    setStaffPaymentsMap((prev) => ({
      ...prev,
      [activeStaffKey]: nextStaff
        ? { ...nextStaff, isCarriedForward: false }
        : null,
    }));
    setCarriedStaffKeys((prev) => ({ ...prev, [activeStaffKey]: false }));

    if (
      openingBalance === null &&
      nextStaff?.openingBalance !== undefined &&
      nextStaff?.openingBalance !== null
    ) {
      setOpeningBalance(toNum(nextStaff.openingBalance));
    }

    setSaveStatus(null);
    setActiveStaffKey(null);
  };

  const handleClear = () => {
    setForm(createInitialFormState());
    setItemEntriesMap(INITIAL_ITEM_ENTRIES);
    setCarriedEntryKeys({});
    setDenominationData(null);
    setIsCarriedDenomination(false);
    setStaffPaymentsMap(createEmptyStaffMap());
    setCarriedStaffKeys(createEmptyCarriedStaffKeys());
    setOpeningBalance(null);
    setOpeningMeta(null);
    setLoadedSheetDate("");
    setSaveStatus(null);
    onClear?.();
  };

  const handleDateChange = async (e) => {
    const nextDate = e.target.value;
    setForm({ ...createInitialFormState(), selectedDate: nextDate });
    setItemEntriesMap(INITIAL_ITEM_ENTRIES);
    setCarriedEntryKeys({});
    setDenominationData(null);
    setIsCarriedDenomination(false);
    setStaffPaymentsMap(createEmptyStaffMap());
    setCarriedStaffKeys(createEmptyCarriedStaffKeys());
    setLoadedSheetDate("");
    setSaveStatus(null);
    if (!nextDate) {
      setOpeningBalance(null);
      setOpeningMeta(null);
      return;
    }
    await loadSheetByDate(nextDate, { showNotFoundMessage: false });
  };

  const availableCashValue = toNum(denominationData?.grandTotal);
  const onlinePaymentsTotal = computeOnlinePaymentsTotal(staffPaymentsMap);
  const hasDayCalculations = openingBalance !== null;

  const closingBalance = hasDayCalculations
    ? computeClosingBalance(openingBalance, form)
    : null;
  const grandTotal = hasDayCalculations
    ? availableCashValue + onlinePaymentsTotal
    : null;
  const difference =
    hasDayCalculations && closingBalance !== null && grandTotal !== null
      ? closingBalance - grandTotal
      : null;

  const toAmountFieldPayload = (sectionKey, fieldKey) => {
    const key = `${sectionKey}.${fieldKey}`;
    const rawEntries = Array.isArray(itemEntriesMap[key])
      ? itemEntriesMap[key]
      : [];
    const entries = rawEntries.map((row) => ({
      name: typeof row?.name === "string" ? row.name.trim() : "",
      amount: toNum(row?.amount),
    }));
    const total =
      entries.length > 0
        ? entries.reduce((sum, r) => sum + toNum(r.amount), 0)
        : toNum(form[sectionKey]?.[fieldKey]);

    return { total, entries };
  };

  const handleSave = async () => {
    if (!form.selectedDate) {
      setSaveStatus({
        type: "error",
        message: "Please select a Date before saving.",
      });
      return;
    }

    if (isSheetReadOnly) {
      setSaveStatus({
        type: "error",
        message: isFutureDate
          ? `Future DaySheet (${form.selectedDate}) cannot be saved.`
          : `Only today and the last ${EDITABLE_PAST_DAYS} days can be edited. ${form.selectedDate} is locked.`,
      });
      return;
    }

    const onlinePaymentsPayload = STAFF_KEYS.reduce((acc, key, idx) => {
      const saved = normalizeStaffEntry(staffPaymentsMap[key], idx) || {};
      const inPayments = Array.isArray(saved.inPayments)
        ? saved.inPayments.map((r) => ({
            name: typeof r?.name === "string" ? r.name.trim() : "",
            amount: toNum(r?.amount),
          }))
        : [];
      const outPayments = Array.isArray(saved.outPayments)
        ? saved.outPayments.map((r) => ({
            name: typeof r?.name === "string" ? r.name.trim() : "",
            amount: toNum(r?.amount),
          }))
        : [];
      const inGrandTotal =
        saved.inGrandTotal !== undefined && saved.inGrandTotal !== null
          ? toNum(saved.inGrandTotal)
          : inPayments.reduce((s, r) => s + toNum(r.amount), 0);
      const outGrandTotal =
        saved.outGrandTotal !== undefined && saved.outGrandTotal !== null
          ? toNum(saved.outGrandTotal)
          : outPayments.reduce((s, r) => s + toNum(r.amount), 0);
      const staffOpen = toNum(saved.openingBalance);
      const netTotal =
        saved.netTotal !== undefined && saved.netTotal !== null
          ? toNum(saved.netTotal)
          : saved.staffBalance !== undefined && saved.staffBalance !== null
            ? toNum(saved.staffBalance)
            : staffOpen;

      acc[key] = {
        staffCode: (saved.staffCode || `STAFF ${idx + 1}`).trim(),
        staffName: (saved.staffName || "").trim(),
        openingBalance: staffOpen,
        inPayments,
        outPayments,
        inGrandTotal,
        outGrandTotal,
        netTotal,
        staffBalance: netTotal,
      };
      return acc;
    }, {});

    const effectiveOpening = toNum(openingBalance);
    const effectiveClosing = computeClosingBalance(effectiveOpening, form);
    const effectiveGrandTotal = availableCashValue + onlinePaymentsTotal;
    const effectiveDifference = effectiveClosing - effectiveGrandTotal;

    const dayCalculationsPayload = {
      openingBalance: effectiveOpening,
      closingBalance: effectiveClosing,
      grandTotal: effectiveGrandTotal,
      difference: effectiveDifference,
      availableCashTotal: availableCashValue,
      onlinePaymentsTotal,
      source: openingMeta?.source || "",
      sourceDate: openingMeta?.sourceDate || "",
    };

    const payload = {
      sheetDate: form.selectedDate,
      fromDate: form.selectedDate,
      toDate: form.selectedDate,
      cashPaymentsIn: {
        cash: toAmountFieldPayload("cashPaymentsIn", "cash"),
        bank: toAmountFieldPayload("cashPaymentsIn", "bank"),
      },
      wholeSaleSales: {
        cash: toAmountFieldPayload("wholeSaleSales", "cash"),
        bank: toAmountFieldPayload("wholeSaleSales", "bank"),
      },
      retailSales: {
        cash: toAmountFieldPayload("retailSales", "cash"),
        bank: toAmountFieldPayload("retailSales", "bank"),
      },
      creditSales: {
        cash: toAmountFieldPayload("creditSales", "cash"),
      },
      goodsReturn: {
        cash: toAmountFieldPayload("goodsReturn", "cash"),
      },
      cashPaymentsOut: {
        cash: toAmountFieldPayload("cashPaymentsOut", "cash"),
        bank: toAmountFieldPayload("cashPaymentsOut", "bank"),
        making: toAmountFieldPayload("cashPaymentsOut", "making"),
        cashPurchase: toAmountFieldPayload("cashPaymentsOut", "cashPurchase"),
      },
      cashDeposit: {
        cash: toAmountFieldPayload("cashDeposit", "cash"),
      },
      expense: {
        generalExp: toAmountFieldPayload("expense", "generalExp"),
        parcelExp: toAmountFieldPayload("expense", "parcelExp"),
        gst: toAmountFieldPayload("expense", "gst"),
        rent: toAmountFieldPayload("expense", "rent"),
        employeeExp: toAmountFieldPayload("expense", "employeeExp"),
        otherExp: toAmountFieldPayload("expense", "otherExp"),
      },
      rent: {
        cash: toAmountFieldPayload("rent", "cash"),
        bank: toAmountFieldPayload("rent", "bank"),
      },
      owners: {
        slr: toAmountFieldPayload("owners", "slr"),
        ssr: toAmountFieldPayload("owners", "ssr"),
      },
      purchase: {
        pr: toAmountFieldPayload("purchase", "pr"),
        gr: toAmountFieldPayload("purchase", "gr"),
      },
      onlinePayments: onlinePaymentsPayload,
      availableCash: availableCashValue,
      openingBalance: effectiveOpening,
      closingBalance: effectiveClosing,
      denomination: denominationData || {
        grandTotal: availableCashValue,
        breakdown: [],
      },
      dayCalculations: dayCalculationsPayload,
    };

    setIsSaving(true);
    setSaveStatus(null);
    try {
      const { data: resData } = await axios.post(
        `${API_BASE_URL}/daysheets`,
        payload
      );

      let reportSyncFailed = false;
      try {
        await axios.post(`${API_BASE_URL}/reports`, {
          reportDate: form.selectedDate,
          openingBalance: { amount: effectiveOpening },
          grandTotal: { amount: effectiveGrandTotal },
          closingBalance: { amount: effectiveClosing },
          difference: { amount: effectiveDifference },
        });
      } catch {
        reportSyncFailed = true;
      }

      setLoadedSheetDate(form.selectedDate);
      setIsCarriedDenomination(false);
      setCarriedEntryKeys({});
      setCarriedStaffKeys(createEmptyCarriedStaffKeys());
      setSaveStatus(
        reportSyncFailed
          ? {
              type: "error",
              message: `DaySheet saved for ${form.selectedDate}, but BalanceReport calculation sync failed.`,
            }
          : {
              type: "success",
              message:
                resData?.message ||
                `DaySheet & calculations saved for ${form.selectedDate}`,
            }
      );
      onSave?.(resData?.data || payload);
    } catch (err) {
      const status = err?.response?.status;
      setSaveStatus({
        type: "error",
        message:
          status === 409
            ? err?.response?.data?.message ||
              `A DaySheet already exists for ${form.selectedDate}.`
            : err?.response?.data?.message ||
              err?.message ||
              "Failed to save DaySheet",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleView = async () => {
    const dateStr = form.selectedDate;
    if (!dateStr) {
      setSaveStatus({
        type: "error",
        message: "Please select a Date before viewing.",
      });
      return;
    }
    await loadSheetByDate(dateStr, { showNotFoundMessage: true });
  };

  const displayedAvailableCash =
    denominationData?.grandTotal !== undefined &&
    denominationData?.grandTotal !== null
      ? String(denominationData.grandTotal)
      : "";

  const displayedOpeningBalance = isLoadingOpening
    ? "..."
    : openingBalance !== null
      ? String(openingBalance)
      : "—";

  const displayedClosingBalance = isLoadingOpening
    ? "..."
    : closingBalance !== null
      ? String(closingBalance)
      : "—";

  const displayedGrandTotal = isLoadingOpening
    ? "..."
    : grandTotal !== null
      ? String(grandTotal)
      : "—";

  const displayedDifference = isLoadingOpening
    ? "..."
    : difference !== null
      ? String(difference)
      : "—";

  return (
    <>
      <Topbar
        logoSrc="/logo.png"
        businessDate={form.selectedDate}
        activeTab="entries"
      />

      <div className="min-h-screen w-full overflow-x-clip text-slate-900">
        <div className="mx-0 w-full max-w-none rounded-sm border border-slate-500/70 bg-[#99a3a3] p-3 text-slate-900 shadow-md sm:p-5">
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
                    const savedStaff = normalizeStaffEntry(
                      staffPaymentsMap[staffKey],
                      index
                    );
                    const displayVal =
                      savedStaff?.staffBalance !== undefined &&
                      savedStaff?.staffBalance !== null
                        ? String(savedStaff.staffBalance)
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
                    disabled={isSaving || isSheetReadOnly}
                    onClick={handleSave}
                    className="h-8 w-20 rounded-xs border border-sky-800 bg-[#d5dce2] text-[13px] font-semibold text-sky-950 shadow-xs transition hover:border-sky-900 hover:bg-[#e3e9ee] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800"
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

                {saveStatus && (
                  <p
                    className={`rounded-xs border px-2.5 py-1.5 text-[12px] font-medium ${
                      saveStatus.type === "success"
                        ? "border-emerald-800/40 bg-emerald-50 text-emerald-950"
                        : "border-rose-800/40 bg-rose-50 text-rose-950"
                    }`}
                  >
                    {saveStatus.message}
                  </p>
                )}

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
                      value={form.selectedDate}
                      onChange={handleDateChange}
                      className="h-7 w-28 shrink-0 rounded-xs border border-sky-700 bg-[#d8e3ec] px-1.5 text-[12px] font-medium text-sky-950 transition hover:border-sky-800 focus:border-sky-800 focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800 sm:w-32"
                    />

                    <button
                      type="button"
                      onClick={handleView}
                      className="h-8 w-20 shrink-0 rounded-xs border border-slate-600 bg-[#d5dce2] text-[13px] font-semibold text-slate-900 shadow-xs transition hover:border-slate-800 hover:bg-[#e3e9ee] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-800 sm:w-24"
                    >
                      View
                    </button>
                  </div>
                  {loadedSheetDate && (
                    <p className="text-[11px] font-medium text-sky-950">
                      Loaded saved sheet: {loadedSheetDate}
                    </p>
                  )}
                  {isEditablePastDate && (
                    <p className="text-[11px] font-semibold text-amber-950">
                      Late edit allowed ({dayAge}d ago — within last{" "}
                      {EDITABLE_PAST_DAYS} days)
                    </p>
                  )}
                  {isSheetReadOnly && (
                    <p className="text-[11px] font-semibold text-rose-900">
                      {isFutureDate
                        ? "Read-only mode: future date"
                        : `Read-only mode: only today and last ${EDITABLE_PAST_DAYS} days are editable`}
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
                  {displayedOpeningBalance}
                </span>
              </p>
              <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                <span className="font-semibold text-sky-950">
                  CLOSING BALENCE:
                </span>
                <span className="font-semibold text-emerald-950">
                  {displayedClosingBalance}
                </span>
              </p>
              <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                <span className="font-semibold text-sky-950">GRAND TOTAL:</span>
                <span className="font-semibold text-indigo-950">
                  {displayedGrandTotal}
                </span>
              </p>
              <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                <span className="font-semibold text-sky-950">DIFFERNECE:</span>
                <span
                  className={`font-bold ${
                    difference === null
                      ? "text-slate-950"
                      : difference === 0
                        ? "text-emerald-950"
                        : "text-rose-950"
                  }`}
                >
                  {displayedDifference}
                </span>
              </p>
              {openingMeta?.sourceDate && (
                <p className="px-1 text-[11px] font-medium text-slate-900">
                  Carried from {openingMeta.sourceDate} ({openingMeta.source})
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <CashEntriesModal
        isOpen={Boolean(activeModal)}
        title={activeModal?.title}
        entries={activeModal ? itemEntriesMap[activeModal.key] || [] : []}
        entryDate={form.selectedDate}
        editablePastDays={EDITABLE_PAST_DAYS}
        timeZone={BUSINESS_TIME_ZONE}
        isReadOnly={isSheetReadOnly}
        onClose={() => setActiveModal(null)}
        onSave={handleSaveItemEntries}
      />

      <DenominationModal
        isOpen={showDenominationModal}
        initialData={denominationData}
        entryDate={form.selectedDate}
        editablePastDays={EDITABLE_PAST_DAYS}
        timeZone={BUSINESS_TIME_ZONE}
        isReadOnly={isSheetReadOnly}
        allowUnlock={isEditablePastDate}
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
        sheetDate={form.selectedDate}
        editablePastDays={EDITABLE_PAST_DAYS}
        timeZone={BUSINESS_TIME_ZONE}
        openingBalance={openingBalance ?? 0}
        initialData={activeStaffKey ? staffPaymentsMap[activeStaffKey] : null}
        isReadOnly={isSheetReadOnly}
        onClose={() => setActiveStaffKey(null)}
        onSave={handleSaveStaffPayment}
      />
    </>
  );
}