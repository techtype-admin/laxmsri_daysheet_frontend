import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import Topbar from "../components/Topbar.jsx";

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

const getCurrentMonthValue = () => getTodayLocalDate().slice(0, 7);

const getMonthBounds = (dateStr) => {
  const fallback = getTodayLocalDate();
  const [yStr, mStr] = (dateStr || fallback).split("-");
  const year = Number(yStr) || new Date().getFullYear();
  const month = Number(mStr) || new Date().getMonth() + 1;
  const paddedMonth = String(month).padStart(2, "0");
  const lastDay = new Date(year, month, 0).getDate();
  return {
    monthKey: `${year}-${paddedMonth}`,
    minDate: `${year}-${paddedMonth}-01`,
    maxDate: `${year}-${paddedMonth}-${String(lastDay).padStart(2, "0")}`,
  };
};

const getDayDiffInclusive = (startStr, endStr) => {
  if (!startStr || !endStr) return 0;
  const [sy, sm, sd] = startStr.split("-").map(Number);
  const [ey, em, ed] = endStr.split("-").map(Number);
  const startUtc = Date.UTC(sy, (sm || 1) - 1, sd || 1);
  const endUtc = Date.UTC(ey, (em || 1) - 1, ed || 1);
  return Math.floor((endUtc - startUtc) / 86400000) + 1;
};

const toNum = (val) => {
  if (val === "" || val === null || val === undefined) return 0;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
};

const extractAmount = (input, fallback = 0) => {
  if (input && typeof input === "object" && "amount" in input) {
    return toNum(input.amount) || fallback;
  }
  return input !== undefined && input !== null && input !== ""
    ? toNum(input)
    : fallback;
};

const normalizeSheetDate = (sheet) => {
  const raw = sheet?.sheetDate || sheet?.fromDate || sheet?.date || "";
  if (!raw) return "";
  return String(raw).slice(0, 10);
};

const getStaffDisplayValue = (staff) => {
  if (!staff || typeof staff !== "object") return 0;
  if (staff.staffBalance !== undefined && staff.staffBalance !== null) {
    return toNum(staff.staffBalance);
  }
  if (staff.netTotal !== undefined && staff.netTotal !== null) {
    return toNum(staff.netTotal);
  }
  const opening = toNum(staff.openingBalance);
  const inSum = Array.isArray(staff.inPayments)
    ? staff.inPayments.reduce((s, r) => s + toNum(r?.amount), 0)
    : toNum(staff.inGrandTotal);
  const outSum = Array.isArray(staff.outPayments)
    ? staff.outPayments.reduce((s, r) => s + toNum(r?.amount), 0)
    : toNum(staff.outGrandTotal);
  return opening + inSum - outSum;
};

const extractEntryItems = (bucket) => {
  if (!bucket) return [];
  const candidates = Array.isArray(bucket)
    ? bucket
    : Array.isArray(bucket.items)
      ? bucket.items
      : Array.isArray(bucket.entries)
        ? bucket.entries
        : Array.isArray(bucket.rows)
          ? bucket.rows
          : [];

  return candidates
    .map((item, idx) => {
      if (typeof item === "number" || typeof item === "string") {
        const amt = toNum(item);
        return amt !== 0 ? { id: idx + 1, name: `Entry ${idx + 1}`, amount: amt } : null;
      }
      if (!item || typeof item !== "object") return null;
      const name = String(
        item.name ?? item.ref ?? item.title ?? item.label ?? item.note ?? ""
      ).trim();
      const amount = toNum(item.amount ?? item.value ?? item.total ?? 0);
      if (!name && amount === 0) return null;
      return {
        id: item.id ?? item._id ?? idx + 1,
        name: name || `Entry ${idx + 1}`,
        amount,
      };
    })
    .filter(Boolean);
};

const buildDetailedCardsFromSheets = (sheets = []) => {
  const sortedAsc = [...(Array.isArray(sheets) ? sheets : [])].sort((a, b) =>
    normalizeSheetDate(a).localeCompare(normalizeSheetDate(b))
  );

  return sortedAsc.map((sheet, sheetIdx) => {
    const dateStr = normalizeSheetDate(sheet) || `Sheet ${sheetIdx + 1}`;
    const sections = [
      {
        title: "Payments In — Cash",
        total: toNum(sheet?.cashPaymentsIn?.cash?.total),
        entries: extractEntryItems(sheet?.cashPaymentsIn?.cash),
      },
      {
        title: "Payments In — Bank",
        total: toNum(sheet?.cashPaymentsIn?.bank?.total),
        entries: extractEntryItems(sheet?.cashPaymentsIn?.bank),
      },
      {
        title: "Wholesale Sales — Cash",
        total: toNum(sheet?.wholeSaleSales?.cash?.total),
        entries: extractEntryItems(sheet?.wholeSaleSales?.cash),
      },
      {
        title: "Wholesale Sales — Bank",
        total: toNum(sheet?.wholeSaleSales?.bank?.total),
        entries: extractEntryItems(sheet?.wholeSaleSales?.bank),
      },
      {
        title: "Retail Sales — Cash",
        total: toNum(sheet?.retailSales?.cash?.total),
        entries: extractEntryItems(sheet?.retailSales?.cash),
      },
      {
        title: "Retail Sales — Bank",
        total: toNum(sheet?.retailSales?.bank?.total),
        entries: extractEntryItems(sheet?.retailSales?.bank),
      },
      {
        title: "Credit Sales — Cash",
        total: toNum(sheet?.creditSales?.cash?.total),
        entries: extractEntryItems(sheet?.creditSales?.cash),
      },
      {
        title: "Goods Return — Cash",
        total: toNum(sheet?.goodsReturn?.cash?.total),
        entries: extractEntryItems(sheet?.goodsReturn?.cash),
      },
      {
        title: "Payments Out — Cash",
        total: toNum(sheet?.cashPaymentsOut?.cash?.total),
        entries: extractEntryItems(sheet?.cashPaymentsOut?.cash),
      },
      {
        title: "Payments Out — Bank",
        total: toNum(sheet?.cashPaymentsOut?.bank?.total),
        entries: extractEntryItems(sheet?.cashPaymentsOut?.bank),
      },
      {
        title: "Payments Out — Making",
        total: toNum(sheet?.cashPaymentsOut?.making?.total),
        entries: extractEntryItems(sheet?.cashPaymentsOut?.making),
      },
      {
        title: "Payments Out — Cash Purchase",
        total: toNum(sheet?.cashPaymentsOut?.cashPurchase?.total),
        entries: extractEntryItems(sheet?.cashPaymentsOut?.cashPurchase),
      },
      {
        title: "Cash Deposit",
        total: toNum(sheet?.cashDeposit?.cash?.total),
        entries: extractEntryItems(sheet?.cashDeposit?.cash),
      },
      {
        title: "Expense — General",
        total: toNum(sheet?.expense?.generalExp?.total),
        entries: extractEntryItems(sheet?.expense?.generalExp),
      },
      {
        title: "Expense — Parcel",
        total: toNum(sheet?.expense?.parcelExp?.total),
        entries: extractEntryItems(sheet?.expense?.parcelExp),
      },
      {
        title: "Expense — GST",
        total: toNum(sheet?.expense?.gst?.total),
        entries: extractEntryItems(sheet?.expense?.gst),
      },
      {
        title: "Expense — Employee",
        total: toNum(sheet?.expense?.employeeExp?.total),
        entries: extractEntryItems(sheet?.expense?.employeeExp),
      },
      {
        title: "Expense — Other",
        total: toNum(sheet?.expense?.otherExp?.total),
        entries: extractEntryItems(sheet?.expense?.otherExp),
      },
      {
        title: "Rent — Cash",
        total: toNum(sheet?.rent?.cash?.total),
        entries: extractEntryItems(sheet?.rent?.cash),
      },
      {
        title: "Rent — Bank",
        total: toNum(sheet?.rent?.bank?.total),
        entries: extractEntryItems(sheet?.rent?.bank),
      },
      {
        title: "Owners — SL Reddy",
        total: toNum(sheet?.owners?.slr?.total),
        entries: extractEntryItems(sheet?.owners?.slr),
      },
      {
        title: "Owners — SS Reddy",
        total: toNum(sheet?.owners?.ssr?.total),
        entries: extractEntryItems(sheet?.owners?.ssr),
      },
    ];

    const staffCards = STAFF_KEYS.map((key, idx) => {
      const sObj = sheet?.onlinePayments?.[key] || {};
      const label =
        (typeof sObj.staffName === "string" && sObj.staffName.trim()) ||
        (typeof sObj.staffCode === "string" && sObj.staffCode.trim()) ||
        `STAFF ${idx + 1}`;
      const inItems = extractEntryItems(sObj.inPayments);
      const outItems = extractEntryItems(sObj.outPayments);
      const opening = toNum(sObj.openingBalance);
      const balance = getStaffDisplayValue(sObj);

      return {
        key,
        label,
        opening,
        balance,
        inItems,
        outItems,
      };
    });

    return {
      dateStr,
      sections: sections.filter((s) => s.entries.length > 0 || s.total !== 0),
      staffCards: staffCards.filter(
        (sc) =>
          sc.inItems.length > 0 ||
          sc.outItems.length > 0 ||
          sc.opening !== 0 ||
          sc.balance !== 0
      ),
    };
  });
};

const createEmptyAggregatedReport = () => {
  const staffSummary = {};
  STAFF_KEYS.forEach((key, idx) => {
    staffSummary[key] = {
      label: `STAFF ${idx + 1}`,
      value: 0,
    };
  });

  return {
    availableCash: 0,
    cashPaymentsIn: { cash: 0, bank: 0 },
    wholeSaleSales: { cash: 0, bank: 0 },
    retailSales: { cash: 0, bank: 0 },
    creditSales: { cash: 0 },
    goodsReturn: { cash: 0 },
    cashPaymentsOut: {
      cash: 0,
      bank: 0,
      making: 0,
      cashPurchase: 0,
    },
    cashDeposit: { cash: 0 },
    expense: {
      generalExp: 0,
      parcelExp: 0,
      gst: 0,
      employeeExp: 0,
      otherExp: 0,
    },
    rent: { cash: 0, bank: 0 },
    owners: { slr: 0, ssr: 0 },
    onlinePayments: staffSummary,
    dayCalculations: {
      openingBalance: 0,
      closingBalance: 0,
      grandTotal: 0,
      difference: 0,
      source: "",
      sourceDate: "",
    },
  };
};

const aggregateSheets = (
  sheets = [],
  reportDocsByDate = {},
  openingFallback = null
) => {
  const agg = createEmptyAggregatedReport();
  const list = Array.isArray(sheets) ? sheets : [];
  if (list.length === 0) {
    if (openingFallback) {
      agg.dayCalculations.openingBalance = toNum(openingFallback.openingBalance);
      agg.dayCalculations.source = openingFallback.source || "";
      agg.dayCalculations.sourceDate = openingFallback.sourceDate || "";
    }
    return { data: agg, hasRecords: false };
  }

  const sortedAsc = [...list].sort((a, b) =>
    normalizeSheetDate(a).localeCompare(normalizeSheetDate(b))
  );

  let onlineTotalSum = 0;
  let hasAnyReportDoc = false;
  let openingSum = 0;
  let closingSum = 0;
  let grandTotalSum = 0;
  let differenceSum = 0;

  sortedAsc.forEach((sheet, index) => {
    const sheetDate = normalizeSheetDate(sheet);
    const pInCash = toNum(sheet?.cashPaymentsIn?.cash?.total);
    const pInBank = toNum(sheet?.cashPaymentsIn?.bank?.total);
    const wsCash = toNum(sheet?.wholeSaleSales?.cash?.total);
    const wsBank = toNum(sheet?.wholeSaleSales?.bank?.total);
    const rtCash = toNum(sheet?.retailSales?.cash?.total);
    const rtBank = toNum(sheet?.retailSales?.bank?.total);
    const crCash = toNum(sheet?.creditSales?.cash?.total);
    const grCash = toNum(sheet?.goodsReturn?.cash?.total);

    const pOutCash = toNum(sheet?.cashPaymentsOut?.cash?.total);
    const pOutBank = toNum(sheet?.cashPaymentsOut?.bank?.total);
    const makingCash = toNum(sheet?.cashPaymentsOut?.making?.total);
    const cashPurCash = toNum(sheet?.cashPaymentsOut?.cashPurchase?.total);
    const cashDepCash = toNum(sheet?.cashDeposit?.cash?.total);

    const genExp = toNum(sheet?.expense?.generalExp?.total);
    const parExp = toNum(sheet?.expense?.parcelExp?.total);
    const gstExp = toNum(sheet?.expense?.gst?.total);
    const empExp = toNum(sheet?.expense?.employeeExp?.total);
    const othExp = toNum(sheet?.expense?.otherExp?.total);

    const rCash = toNum(sheet?.rent?.cash?.total);
    const rBank = toNum(sheet?.rent?.bank?.total);

    const slrAmt = toNum(sheet?.owners?.slr?.total);
    const ssrAmt = toNum(sheet?.owners?.ssr?.total);

    const cashOutTotal = pOutCash + makingCash + cashPurCash + cashDepCash;
    const expenseTotal = genExp + parExp + gstExp + empExp + othExp;
    const computedCash =
      pInCash + wsCash + rtCash + crCash - grCash - cashOutTotal - expenseTotal;

    const sheetAvailableCash =
      sheet?.denomination &&
      Array.isArray(sheet.denomination.breakdown) &&
      sheet.denomination.breakdown.some((b) => toNum(b?.count) > 0)
        ? toNum(sheet.denomination.grandTotal)
        : sheet?.availableCash !== undefined && sheet?.availableCash !== null
          ? toNum(sheet.availableCash)
          : computedCash;

    agg.availableCash += sheetAvailableCash;
    agg.cashPaymentsIn.cash += pInCash;
    agg.cashPaymentsIn.bank += pInBank;
    agg.wholeSaleSales.cash += wsCash;
    agg.wholeSaleSales.bank += wsBank;
    agg.retailSales.cash += rtCash;
    agg.retailSales.bank += rtBank;
    agg.creditSales.cash += crCash;
    agg.goodsReturn.cash += grCash;

    agg.cashPaymentsOut.cash += pOutCash;
    agg.cashPaymentsOut.bank += pOutBank;
    agg.cashPaymentsOut.making += makingCash;
    agg.cashPaymentsOut.cashPurchase += cashPurCash;
    agg.cashDeposit.cash += cashDepCash;

    agg.expense.generalExp += genExp;
    agg.expense.parcelExp += parExp;
    agg.expense.gst += gstExp;
    agg.expense.employeeExp += empExp;
    agg.expense.otherExp += othExp;

    agg.rent.cash += rCash;
    agg.rent.bank += rBank;

    agg.owners.slr += slrAmt;
    agg.owners.ssr += ssrAmt;

    STAFF_KEYS.forEach((key, idx) => {
      const sObj = sheet?.onlinePayments?.[key];
      if (!sObj) return;
      if (typeof sObj.staffName === "string" && sObj.staffName.trim()) {
        agg.onlinePayments[key].label = sObj.staffName.trim();
      } else if (typeof sObj.staffCode === "string" && sObj.staffCode.trim()) {
        agg.onlinePayments[key].label = sObj.staffCode.trim();
      } else {
        agg.onlinePayments[key].label = `STAFF ${idx + 1}`;
      }
      const staffBal = getStaffDisplayValue(sObj);
      agg.onlinePayments[key].value += staffBal;
      onlineTotalSum += staffBal;
    });

    const reportDoc = sheetDate ? reportDocsByDate[sheetDate] : null;
    if (reportDoc) {
      hasAnyReportDoc = true;
      const docOpen = extractAmount(reportDoc.openingBalance, 0);
      const docClose = extractAmount(reportDoc.closingBalance, 0);
      const docGrand = extractAmount(reportDoc.grandTotal, 0);
      const docDiff = extractAmount(reportDoc.difference, docClose - docGrand);

      if (sortedAsc.length === 1) {
        openingSum = docOpen;
        closingSum = docClose;
        grandTotalSum = docGrand;
        differenceSum = docDiff;
      } else {
        if (index === 0) openingSum = docOpen;
        if (index === sortedAsc.length - 1) closingSum = docClose;
        grandTotalSum += docGrand;
        differenceSum += docDiff;
      }
    } else if (sortedAsc.length === 1) {
      const fallbackOpen =
        openingFallback?.openingBalance !== undefined
          ? toNum(openingFallback.openingBalance)
          : toNum(
              sheet?.dayCalculations?.openingBalance ?? sheet?.openingBalance
            );
      const inflows = fallbackOpen + pInCash + wsCash + rtCash;
      const outflows =
        pOutCash +
        makingCash +
        cashPurCash +
        cashDepCash +
        genExp +
        parExp +
        rCash +
        empExp +
        othExp +
        slrAmt +
        ssrAmt;
      const fallbackClose =
        sheet?.dayCalculations?.closingBalance !== undefined
          ? toNum(sheet.dayCalculations.closingBalance)
          : inflows - outflows;
      const fallbackGrand =
        sheet?.dayCalculations?.grandTotal !== undefined
          ? toNum(sheet.dayCalculations.grandTotal)
          : sheetAvailableCash + onlineTotalSum;
      const fallbackDiff =
        sheet?.dayCalculations?.difference !== undefined
          ? toNum(sheet.dayCalculations.difference)
          : fallbackClose - fallbackGrand;

      openingSum = fallbackOpen;
      closingSum = fallbackClose;
      grandTotalSum = fallbackGrand;
      differenceSum = fallbackDiff;
    } else {
      const sheetGrand = sheetAvailableCash + onlineTotalSum;
      const sheetOpen = toNum(
        sheet?.dayCalculations?.openingBalance ?? sheet?.openingBalance
      );
      const sheetClose = toNum(
        sheet?.dayCalculations?.closingBalance ?? sheet?.closingBalance
      );
      if (index === 0) openingSum = sheetOpen;
      if (index === sortedAsc.length - 1) closingSum = sheetClose;
      grandTotalSum += sheetGrand;
      differenceSum += sheetClose - sheetGrand;
    }
  });

  if (sortedAsc.length === 1) {
    const singleDate = normalizeSheetDate(sortedAsc[0]);
    const singleDoc = singleDate ? reportDocsByDate[singleDate] : null;
    if (singleDoc) {
      agg.dayCalculations.source = "BalanceReport";
      agg.dayCalculations.sourceDate = singleDate;
    } else if (openingFallback?.sourceDate) {
      agg.dayCalculations.source = openingFallback.source || "BalanceReport";
      agg.dayCalculations.sourceDate = openingFallback.sourceDate;
    }
  } else if (hasAnyReportDoc) {
    agg.dayCalculations.source = "BalanceReport";
    agg.dayCalculations.sourceDate = `${normalizeSheetDate(sortedAsc[0])} to ${normalizeSheetDate(
      sortedAsc[sortedAsc.length - 1]
    )}`;
  }

  agg.dayCalculations.openingBalance = openingSum;
  agg.dayCalculations.closingBalance = closingSum;
  agg.dayCalculations.grandTotal = grandTotalSum;
  agg.dayCalculations.difference = differenceSum;

  return { data: agg, hasRecords: true };
};

const getRangeForMode = (mode, { dailyDate, monthValue, fromDate, toDate }) => {
  if (mode === "daily") {
    const target = dailyDate || getTodayLocalDate();
    return {
      from: target,
      to: target,
      title: `Daily DaySheet Report (${target})`,
    };
  }

  if (mode === "monthly") {
    const [yStr, mStr] = (monthValue || getCurrentMonthValue()).split("-");
    const year = Number(yStr) || new Date().getFullYear();
    const month = Number(mStr) || new Date().getMonth() + 1;
    const paddedMonth = String(month).padStart(2, "0");
    const lastDay = new Date(year, month, 0).getDate();
    const from = `${year}-${paddedMonth}-01`;
    const to = `${year}-${paddedMonth}-${String(lastDay).padStart(2, "0")}`;
    return {
      from,
      to,
      title: `Monthly DaySheet Report (${year}-${paddedMonth})`,
    };
  }

  const start = fromDate || getTodayLocalDate();
  const end = toDate || start;
  const [from, to] = start <= end ? [start, end] : [end, start];
  const labelPrefix =
    mode === "detailed" ? "Detailed DaySheet Report" : "Duration DaySheet Report";
  return {
    from,
    to,
    title: `${labelPrefix} (${from} to ${to})`,
  };
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function ReportFieldRow({
  label,
  value,
  alignRight = false,
  labelWidthClass = "w-24 sm:w-28",
  inputWidthClass = "w-28 sm:w-32",
  accentColor = "sky",
  valueColorClass = "text-slate-900",
}) {
  const hasValue = value !== "" && value !== undefined && value !== null;

  const accentClasses = {
    sky: "border-slate-600",
    rose: "border-slate-600",
    emerald: "border-emerald-700/80",
    indigo: "border-slate-600",
  };

  return (
    <div className="flex items-center justify-between gap-2 sm:justify-start">
      <span
        className={`${labelWidthClass} shrink-0 truncate text-left text-[13px] font-medium text-slate-900`}
      >
        {label}
      </span>

      <span
        className={`${inputWidthClass} flex h-7 shrink-0 items-center border bg-white px-2 text-[13px] shadow-inner tabular-nums ${
          accentClasses[accentColor] || accentClasses.sky
        } ${valueColorClass} ${
          alignRight ? "justify-end text-right" : "justify-start text-left"
        }`}
      >
        {hasValue ? value : ""}
      </span>
    </div>
  );
}

function ReportSectionGroup({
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

export default function Reports() {
  const today = getTodayLocalDate();
  const [reportType, setReportType] = useState("daily");
  const [dailyDate, setDailyDate] = useState(() => getTodayLocalDate());
  const [monthValue, setMonthValue] = useState(() => getCurrentMonthValue());
  const [fromDate, setFromDate] = useState(() => today);
  const [toDate, setToDate] = useState(() => today);
  const [showDurationModal, setShowDurationModal] = useState(false);
  const [sheets, setSheets] = useState([]);
  const [reportDocsByDate, setReportDocsByDate] = useState({});
  const [openingFallback, setOpeningFallback] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [reportTitle, setReportTitle] = useState(
    () => `Daily DaySheet Report (${getTodayLocalDate()})`
  );
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const downloadRef = useRef(null);

  const isDurationLike = reportType === "duration" || reportType === "detailed";
  const isDetailed = reportType === "detailed";

  const isValidDuration = useCallback((startStr, endStr) => {
    if (!startStr || !endStr) return false;
    const startBounds = getMonthBounds(startStr);
    const endBounds = getMonthBounds(endStr);
    if (startBounds.monthKey !== endBounds.monthKey) return false;
    const [from, to] =
      startStr <= endStr ? [startStr, endStr] : [endStr, startStr];
    return getDayDiffInclusive(from, to) <= 31;
  }, []);

  const fetchReport = useCallback(
    async (mode = reportType, overrides = {}) => {
      const nextDaily = overrides.dailyDate ?? dailyDate;
      const nextMonth = overrides.monthValue ?? monthValue;
      const nextFrom = overrides.fromDate ?? fromDate;
      const nextTo = overrides.toDate ?? toDate;

      if (
        (mode === "duration" || mode === "detailed") &&
        !isValidDuration(nextFrom, nextTo)
      ) {
        setShowDurationModal(true);
        return;
      }

      const { from, to, title } = getRangeForMode(mode, {
        dailyDate: nextDaily,
        monthValue: nextMonth,
        fromDate: nextFrom,
        toDate: nextTo,
      });

      setIsLoading(true);
      setErrorMessage("");
      setReportTitle(title);

      try {
        const { data: resData } = await axios.get(`${API_BASE_URL}/daysheets`, {
          params: {
            from,
            to,
            startDate: from,
            endDate: to,
            _t: Date.now(),
          },
        });

        const rawList = Array.isArray(resData?.data) ? resData.data : [];
        const filtered = rawList
          .filter((item) => {
            const d = normalizeSheetDate(item);
            return d && d >= from && d <= to;
          })
          .sort((a, b) =>
            normalizeSheetDate(a).localeCompare(normalizeSheetDate(b))
          );

        setSheets(filtered);

        const datesToLookup =
          mode === "daily"
            ? [from]
            : filtered.map((item) => normalizeSheetDate(item)).filter(Boolean);

        const uniqueDates = [...new Set(datesToLookup)];
        const reportMap = {};

        await Promise.all(
          uniqueDates.map(async (d) => {
            try {
              const { data: rRes } = await axios.get(
                `${API_BASE_URL}/reports/${d}`,
                { params: { _t: Date.now() } }
              );
              if (rRes?.data) {
                reportMap[d] = rRes.data;
              }
            } catch {
              // Ignore missing report docs for individual dates
            }
          })
        );

        setReportDocsByDate(reportMap);

        if (mode === "daily" && !reportMap[from]) {
          try {
            const { data: openRes } = await axios.get(
              `${API_BASE_URL}/reports/opening-balance`,
              { params: { date: from, prefer: "report", _t: Date.now() } }
            );
            setOpeningFallback({
              openingBalance: toNum(
                openRes?.data?.openingBalance ?? openRes?.openingBalance ?? 0
              ),
              source: openRes?.data?.source || "",
              sourceDate: openRes?.data?.sourceDate || "",
            });
          } catch {
            setOpeningFallback(null);
          }
        } else {
          setOpeningFallback(null);
        }
      } catch (err) {
        setSheets([]);
        setReportDocsByDate({});
        setOpeningFallback(null);
        setErrorMessage(
          err.response?.data?.message || err.message || "Failed to load DaySheets"
        );
      } finally {
        setIsLoading(false);
      }
    },
    [dailyDate, fromDate, isValidDuration, monthValue, reportType, toDate]
  );

  useEffect(() => {
    fetchReport(reportType);
  }, [fetchReport, reportType]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (downloadRef.current && !downloadRef.current.contains(e.target)) {
        setDownloadMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const { data: reportData, hasRecords } = useMemo(
    () => aggregateSheets(sheets, reportDocsByDate, openingFallback),
    [sheets, reportDocsByDate, openingFallback]
  );

  const detailedCards = useMemo(
    () => buildDetailedCardsFromSheets(sheets),
    [sheets]
  );

  const handleFromDateChange = (e) => {
    const nextFrom = e.target.value;
    if (!nextFrom) {
      setFromDate("");
      return;
    }
    const fromBounds = getMonthBounds(nextFrom);
    if (toDate && getMonthBounds(toDate).monthKey !== fromBounds.monthKey) {
      setFromDate(nextFrom);
      setShowDurationModal(true);
      return;
    }
    setFromDate(nextFrom);
    if (toDate && nextFrom > toDate) {
      setToDate(nextFrom);
    }
  };

  const handleToDateChange = (e) => {
    const nextTo = e.target.value;
    if (!nextTo) {
      setToDate("");
      return;
    }
    const toBounds = getMonthBounds(nextTo);
    if (fromDate && getMonthBounds(fromDate).monthKey !== toBounds.monthKey) {
      setToDate(nextTo);
      setShowDurationModal(true);
      return;
    }
    setToDate(nextTo);
    if (fromDate && nextTo < fromDate) {
      setFromDate(nextTo);
    }
  };

  const durationMonthBounds = useMemo(
    () => getMonthBounds(fromDate || toDate || today),
    [fromDate, toDate, today]
  );

  const reportRowsForExport = useMemo(
    () => [
      ["Available Cash", reportData.availableCash],
      ["Payments In — Cash", reportData.cashPaymentsIn.cash],
      ["Payments In — Bank", reportData.cashPaymentsIn.bank],
      ["Wholse Sales — Cash", reportData.wholeSaleSales.cash],
      ["Wholse Sales — Bank", reportData.wholeSaleSales.bank],
      ["Retail Sales — Cash", reportData.retailSales.cash],
      ["Retail Sales — Bank", reportData.retailSales.bank],
      ["Credit Sales — Cash", reportData.creditSales.cash],
      ["Goods Return — Cash", reportData.goodsReturn.cash],
      ["Payments Out — Cash", reportData.cashPaymentsOut.cash],
      ["Payments Out — Bank", reportData.cashPaymentsOut.bank],
      ["Payments Out — Making", reportData.cashPaymentsOut.making],
      ["Payments Out — Cash Purchase", reportData.cashPaymentsOut.cashPurchase],
      ["Payments Out — Cash Deposit", reportData.cashDeposit.cash],
      ["Expense — General Exp", reportData.expense.generalExp],
      ["Expense — Parcel Exp", reportData.expense.parcelExp],
      ["Expense — GST", reportData.expense.gst],
      ["Expense — Employee Exp", reportData.expense.employeeExp],
      ["Expense — Other Exp", reportData.expense.otherExp],
      ["Rent — Cash", reportData.rent.cash],
      ["Rent — Bank", reportData.rent.bank],
      ["Owners — SL Reddy", reportData.owners.slr],
      ["Owners — SS Reddy", reportData.owners.ssr],
      ...STAFF_KEYS.map((k) => [
        `Online Payments — ${reportData.onlinePayments[k]?.label || k}`,
        reportData.onlinePayments[k]?.value ?? 0,
      ]),
      ["Opening Balance", reportData.dayCalculations.openingBalance],
      ["Closing Balance", reportData.dayCalculations.closingBalance],
      ["Grand Total", reportData.dayCalculations.grandTotal],
      ["Difference", reportData.dayCalculations.difference],
    ],
    [reportData]
  );

  const handleDownloadExcel = () => {
    if (!hasRecords) return;

    const summaryRowsHtml = reportRowsForExport
      .map(
        ([label, v]) =>
          `<tr><td>${escapeHtml(label)}</td><td style="text-align:right">${escapeHtml(
            v
          )}</td></tr>`
      )
      .join("");

    let detailedHtml = "";
    if (isDetailed) {
      const entryRows = [];
      detailedCards.forEach((dayCard) => {
        dayCard.sections.forEach((sec) => {
          if (sec.entries.length === 0) {
            entryRows.push(
              `<tr><td>${escapeHtml(dayCard.dateStr)}</td><td>${escapeHtml(
                sec.title
              )}</td><td>Summary Total</td><td style="text-align:right">${escapeHtml(
                sec.total
              )}</td></tr>`
            );
          } else {
            sec.entries.forEach((en) => {
              entryRows.push(
                `<tr><td>${escapeHtml(dayCard.dateStr)}</td><td>${escapeHtml(
                  sec.title
                )}</td><td>${escapeHtml(en.name)}</td><td style="text-align:right">${escapeHtml(
                  en.amount
                )}</td></tr>`
              );
            });
          }
        });
        dayCard.staffCards.forEach((sc) => {
          sc.inItems.forEach((en) => {
            entryRows.push(
              `<tr><td>${escapeHtml(dayCard.dateStr)}</td><td>${escapeHtml(
                sc.label
              )} — In</td><td>${escapeHtml(en.name)}</td><td style="text-align:right">${escapeHtml(
                en.amount
              )}</td></tr>`
            );
          });
          sc.outItems.forEach((en) => {
            entryRows.push(
              `<tr><td>${escapeHtml(dayCard.dateStr)}</td><td>${escapeHtml(
                sc.label
              )} — Out</td><td>${escapeHtml(en.name)}</td><td style="text-align:right">${escapeHtml(
                en.amount
              )}</td></tr>`
            );
          });
        });
      });

      detailedHtml = `
        <br/>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Section</th>
              <th>Entry / Ref</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>${entryRows.join("")}</tbody>
        </table>
      `;
    }

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="UTF-8" />
          <style>
            table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; }
            th { background-color: #082f49; color: #ffffff; font-weight: bold; border: 1px solid #64748b; padding: 6px 10px; }
            td { border: 1px solid #94a3b8; padding: 6px 10px; }
          </style>
        </head>
        <body>
          <table>
            <thead><tr><th colspan="2">${escapeHtml(reportTitle)}</th></tr></thead>
            <tbody>${summaryRowsHtml}</tbody>
          </table>
          ${detailedHtml}
        </body>
      </html>
    `;

    const blob = new Blob([excelHtml], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${reportType}-daysheet-report.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadMenuOpen(false);
  };

  const handleDownloadPdf = async () => {
    if (!hasRecords) return;
    setDownloadMenuOpen(false);

    const img = new Image();
    img.src = "/logo.png";
    if (!img.complete) {
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
      });
    }

    window.print();
  };

  const val = (num) => (hasRecords ? String(num) : "");
  const calc = reportData.dayCalculations;

  return (
    <>
      <style>{`
        .print-watermark {
          display: none;
        }
        .print-brand-header {
          display: none;
        }

        @media print {
          @page {
            size: portrait;
            margin: ${isDetailed ? "6mm" : "12mm"};
          }
          html,
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          body * {
            visibility: hidden;
          }
          .print-watermark {
            display: flex !important;
            position: fixed;
            inset: 0;
            z-index: 0;
            align-items: center;
            justify-content: center;
            pointer-events: none;
            visibility: visible;
          }
          .print-watermark img {
            width: 320px;
            max-width: 65vw;
            height: auto;
            opacity: 0.06;
            filter: grayscale(100%) contrast(85%);
            visibility: visible;
          }
          #printable-daysheet-report,
          #printable-daysheet-report * {
            visibility: visible;
          }
          #printable-daysheet-report {
            position: relative;
            z-index: 2;
            width: 100%;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            color: #0f172a !important;
            padding: 0 !important;
            ${
              isDetailed
                ? "zoom: 0.62; page-break-after: avoid; break-after: avoid;"
                : ""
            }
          }
          .print-brand-header {
            display: flex !important;
            align-items: center;
            gap: 12px;
            border-bottom: 1.5px solid #334155;
            padding-bottom: 8px;
            margin-bottom: 10px;
            background: #ffffff !important;
          }
          .print-brand-header img {
            width: 56px;
            height: 56px;
            object-fit: contain;
          }
          #printable-daysheet-report .bg-white {
            background: #ffffff !important;
          }
          .detailed-card {
            break-inside: avoid;
            page-break-inside: avoid;
            background: #ffffff !important;
            box-shadow: none !important;
          }
          #printable-day-calculations {
            break-inside: avoid;
            page-break-inside: avoid;
            background: #f1f5f9 !important;
            border: 1px solid #475569 !important;
            box-shadow: none !important;
            margin-top: 12px !important;
          }
          #printable-day-calculations .bg-\\[\\#d5dce2\\]\\/90 {
            background: #ffffff !important;
          }
          #printable-day-calculations h2 {
            color: #0f172a !important;
            text-shadow: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="print-watermark" aria-hidden="true">
        <img src="/logo.png" alt="" />
      </div>

      <div className="no-print">
        <Topbar
          logoSrc="/logo.png"
          businessDate={dailyDate || getTodayLocalDate()}
          activeTab="reports"
        />
      </div>

      <div className="min-h-screen w-full overflow-x-clip text-slate-900">
        <div className="mx-0 w-full max-w-none space-y-4 rounded-sm border border-slate-500/70 bg-[#99a3a3] p-3 text-slate-900 shadow-md sm:p-5">
          {/* Top Filter Bar */}
          <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-xs border border-slate-500/80 bg-[#889494]/90 px-4 py-3 shadow-md">
            <div className="flex flex-wrap items-center gap-2.5">
              {[
                { id: "daily", label: "Daily Report" },
                { id: "monthly", label: "Monthly Report" },
                { id: "duration", label: "Duration" },
                { id: "detailed", label: "Detailed Report" },
              ].map((tab) => {
                const active = reportType === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setReportType(tab.id)}
                    className={`h-8 rounded-xs border px-3.5 text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800 ${
                      active
                        ? "border-sky-900 bg-sky-950 text-white shadow-xs"
                        : "border-slate-600 bg-[#d5dce2] text-slate-900 hover:border-slate-800 hover:bg-[#e3e9ee]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {reportType === "daily" && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="report-daily-date"
                    className="text-[13px] font-semibold text-sky-950"
                  >
                    Date:
                  </label>
                  <input
                    id="report-daily-date"
                    type="date"
                    value={dailyDate}
                    onChange={(e) => setDailyDate(e.target.value)}
                    className="h-8 rounded-xs border border-sky-700 bg-[#d8e3ec] px-2.5 text-[12px] font-medium text-sky-950 focus:border-sky-800 focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800"
                  />
                </div>
              )}

              {reportType === "monthly" && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="report-month-picker"
                    className="text-[13px] font-semibold text-sky-950"
                  >
                    Month:
                  </label>
                  <input
                    id="report-month-picker"
                    type="month"
                    value={monthValue}
                    onChange={(e) => setMonthValue(e.target.value)}
                    className="h-8 rounded-xs border border-sky-700 bg-[#d8e3ec] px-2.5 text-[12px] font-medium text-sky-950 focus:border-sky-800 focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800"
                  />
                </div>
              )}

              {isDurationLike && (
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="report-from-date"
                    className="text-[13px] font-semibold text-sky-950"
                  >
                    From:
                  </label>
                  <input
                    id="report-from-date"
                    type="date"
                    value={fromDate}
                    min={durationMonthBounds.minDate}
                    max={toDate || durationMonthBounds.maxDate}
                    onChange={handleFromDateChange}
                    className="h-8 rounded-xs border border-sky-700 bg-[#d8e3ec] px-2.5 text-[12px] font-medium text-sky-950 focus:border-sky-800 focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800"
                  />
                  <label
                    htmlFor="report-to-date"
                    className="text-[13px] font-semibold text-sky-950"
                  >
                    To:
                  </label>
                  <input
                    id="report-to-date"
                    type="date"
                    value={toDate}
                    min={fromDate || durationMonthBounds.minDate}
                    max={durationMonthBounds.maxDate}
                    onChange={handleToDateChange}
                    className="h-8 rounded-xs border border-sky-700 bg-[#d8e3ec] px-2.5 text-[12px] font-medium text-sky-950 focus:border-sky-800 focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800"
                  />
                </div>
              )}

              <button
                type="button"
                disabled={isLoading}
                onClick={() => fetchReport(reportType)}
                className="h-8 rounded-xs border border-sky-800 bg-[#d5dce2] px-4 text-[13px] font-semibold text-sky-950 shadow-xs transition hover:border-sky-900 hover:bg-[#e3e9ee] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800 disabled:opacity-60"
              >
                {isLoading ? "Loading..." : "Generate Report"}
              </button>

              <div ref={downloadRef} className="relative">
                <button
                  type="button"
                  disabled={!hasRecords}
                  onClick={() => setDownloadMenuOpen((prev) => !prev)}
                  className="flex h-8 items-center gap-2 rounded-xs border border-slate-700 bg-[#d5dce2] px-3.5 text-[13px] font-semibold text-slate-950 shadow-xs transition hover:border-slate-900 hover:bg-[#e3e9ee] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800 disabled:opacity-50"
                >
                  <span>Download</span>
                  <span aria-hidden="true" className="text-[10px]">
                    ▼
                  </span>
                </button>

                {downloadMenuOpen && hasRecords && (
                  <div
                    role="menu"
                    className="absolute right-0 z-30 mt-1 w-36 rounded-xs border border-slate-700 bg-white py-1 shadow-lg"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleDownloadPdf}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-[12px] font-semibold text-slate-900 hover:bg-sky-50"
                    >
                      <span>PDF (.pdf)</span>
                      <span className="text-[11px] text-rose-800">Print</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleDownloadExcel}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-[12px] font-semibold text-slate-900 hover:bg-sky-50"
                    >
                      <span>Excel (.xls)</span>
                      <span className="text-[11px] text-emerald-800">XL</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {errorMessage && (
            <div className="no-print rounded-xs border border-rose-700 bg-rose-100 px-4 py-2.5 text-[13px] font-semibold text-rose-950">
              {errorMessage}
            </div>
          )}

          {/* Printable Report */}
          <div
            id="printable-daysheet-report"
            className="space-y-4 rounded-xs border border-slate-500/80 bg-[#99a3a3] p-4 shadow-md sm:p-5"
          >
            <div className="print-brand-header">
              <img src="/logo.png" alt="Laxmi Sri Art & Jewellers" />
              <div>
                <p className="text-base font-bold text-slate-950">
                  Laxmi Sri Art & Jewellers
                </p>
                <p className="text-xs font-medium text-slate-700">
                  {reportTitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/60 pb-2">
              <h1 className="text-sm font-bold tracking-wide text-sky-950">
                {reportTitle}
              </h1>
              <span className="text-[12px] font-semibold text-slate-900">
                {isLoading
                  ? "Loading..."
                  : hasRecords
                    ? `Sheets: ${sheets.length}`
                    : "No DaySheet records found"}
              </span>
            </div>

            {isDetailed ? (
              <div className="space-y-4">
                {!hasRecords ? (
                  <div className="rounded-xs border border-slate-500/60 bg-white/80 p-6 text-center text-sm font-semibold text-slate-700">
                    No detailed entries found for the selected range.
                  </div>
                ) : (
                  detailedCards.map((dayCard) => (
                    <div
                      key={dayCard.dateStr}
                      className="space-y-3 rounded-xs border border-slate-600/70 bg-[#889494]/60 p-3"
                    >
                      <div className="flex items-center justify-between border-b border-slate-600/40 pb-1.5">
                        <h2 className="text-[13px] font-bold text-sky-950">
                          Date: {dayCard.dateStr}
                        </h2>
                        <span className="text-[11px] font-semibold text-slate-800">
                          {dayCard.sections.length} Sections •{" "}
                          {dayCard.staffCards.length} Staff
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {dayCard.sections.map((sec) => (
                          <div
                            key={sec.title}
                            className="detailed-card flex flex-col justify-between rounded-xs border border-slate-600/70 bg-white p-2.5 shadow-xs"
                          >
                            <div>
                              <div className="mb-1.5 flex items-center justify-between border-b border-slate-300 pb-1">
                                <h3 className="text-[12px] font-bold text-sky-950">
                                  {sec.title}
                                </h3>
                                <span className="text-[12px] font-bold text-slate-900 tabular-nums">
                                  {sec.total.toLocaleString("en-IN")}
                                </span>
                              </div>
                              {sec.entries.length > 0 ? (
                                <ul className="space-y-1 text-[11px]">
                                  {sec.entries.map((en) => (
                                    <li
                                      key={en.id}
                                      className="flex items-center justify-between gap-2 border-b border-dashed border-slate-200 pb-0.5 last:border-none"
                                    >
                                      <span className="truncate text-slate-800">
                                        {en.name}
                                      </span>
                                      <span className="shrink-0 font-semibold text-slate-950 tabular-nums">
                                        {en.amount.toLocaleString("en-IN")}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[11px] italic text-slate-500">
                                  Summary total only
                                </p>
                              )}
                            </div>
                          </div>
                        ))}

                        {dayCard.staffCards.map((sc) => (
                          <div
                            key={sc.key}
                            className="detailed-card flex flex-col justify-between rounded-xs border border-indigo-700/50 bg-white p-2.5 shadow-xs"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between border-b border-slate-300 pb-1">
                                <h3 className="text-[12px] font-bold text-indigo-950">
                                  {sc.label}
                                </h3>
                                <span className="text-[12px] font-bold text-indigo-950 tabular-nums">
                                  Bal: {sc.balance.toLocaleString("en-IN")}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-700">
                                Opening:{" "}
                                <span className="font-semibold tabular-nums">
                                  {sc.opening.toLocaleString("en-IN")}
                                </span>
                              </div>

                              {sc.inItems.length > 0 && (
                                <div>
                                  <p className="text-[10px] font-bold uppercase text-emerald-900">
                                    In Payments
                                  </p>
                                  <ul className="space-y-0.5 text-[11px]">
                                    {sc.inItems.map((en) => (
                                      <li
                                        key={en.id}
                                        className="flex justify-between gap-2"
                                      >
                                        <span className="truncate text-slate-800">
                                          {en.name}
                                        </span>
                                        <span className="font-semibold text-emerald-950 tabular-nums">
                                          {en.amount.toLocaleString("en-IN")}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {sc.outItems.length > 0 && (
                                <div>
                                  <p className="text-[10px] font-bold uppercase text-rose-900">
                                    Out Payments
                                  </p>
                                  <ul className="space-y-0.5 text-[11px]">
                                    {sc.outItems.map((en) => (
                                      <li
                                        key={en.id}
                                        className="flex justify-between gap-2"
                                      >
                                        <span className="truncate text-slate-800">
                                          {en.name}
                                        </span>
                                        <span className="font-semibold text-rose-950 tabular-nums">
                                          {en.amount.toLocaleString("en-IN")}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 sm:gap-x-8">
                {/* Column 1 */}
                <div className="space-y-3.5">
                  <ReportSectionGroup
                    title="Available Cash"
                    titleColorClass="text-emerald-950 border-emerald-900/30"
                  >
                    <ReportFieldRow
                      label="Available Cash"
                      value={val(reportData.availableCash)}
                      labelWidthClass="w-24"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="emerald"
                      valueColorClass="font-semibold text-emerald-950"
                    />
                  </ReportSectionGroup>

                  <ReportSectionGroup
                    title="Payments In"
                    titleColorClass="text-sky-950 border-sky-900/25"
                  >
                    <ReportFieldRow
                      label="Cash"
                      value={val(reportData.cashPaymentsIn.cash)}
                      alignRight
                      labelWidthClass="w-24"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="sky"
                      valueColorClass="text-sky-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Bank"
                      value={val(reportData.cashPaymentsIn.bank)}
                      alignRight
                      labelWidthClass="w-24"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="sky"
                      valueColorClass="text-sky-950 font-medium"
                    />
                  </ReportSectionGroup>

                  <ReportSectionGroup
                    title="Wholse Sales"
                    titleColorClass="text-sky-950 border-sky-900/25"
                  >
                    <ReportFieldRow
                      label="Cash"
                      value={val(reportData.wholeSaleSales.cash)}
                      alignRight
                      labelWidthClass="w-24"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="sky"
                      valueColorClass="text-sky-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Bank"
                      value={val(reportData.wholeSaleSales.bank)}
                      alignRight
                      labelWidthClass="w-24"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="sky"
                      valueColorClass="text-sky-950 font-medium"
                    />
                  </ReportSectionGroup>

                  <ReportSectionGroup
                    title="Retail Sales"
                    titleColorClass="text-sky-950 border-sky-900/25"
                  >
                    <ReportFieldRow
                      label="Cash"
                      value={val(reportData.retailSales.cash)}
                      alignRight
                      labelWidthClass="w-24"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="sky"
                      valueColorClass="text-sky-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Bank"
                      value={val(reportData.retailSales.bank)}
                      alignRight
                      labelWidthClass="w-24"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="sky"
                      valueColorClass="text-sky-950 font-medium"
                    />
                  </ReportSectionGroup>

                  <ReportSectionGroup
                    title="Credit Sales"
                    titleColorClass="text-sky-950 border-sky-900/25"
                  >
                    <ReportFieldRow
                      label="Cash"
                      value={val(reportData.creditSales.cash)}
                      alignRight
                      labelWidthClass="w-24"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="sky"
                      valueColorClass="text-sky-950 font-medium"
                    />
                  </ReportSectionGroup>

                  <ReportSectionGroup
                    title="Goods Return"
                    titleColorClass="text-amber-950 border-amber-900/25"
                  >
                    <ReportFieldRow
                      label="Cash"
                      value={val(reportData.goodsReturn.cash)}
                      labelWidthClass="w-24"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-amber-950 font-medium"
                    />
                  </ReportSectionGroup>
                </div>

                {/* Column 2 */}
                <div className="space-y-3.5">
                  <ReportSectionGroup
                    title="Payments Out"
                    titleColorClass="text-rose-950 border-rose-900/25"
                  >
                    <ReportFieldRow
                      label="Cash"
                      value={val(reportData.cashPaymentsOut.cash)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-rose-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Bank"
                      value={val(reportData.cashPaymentsOut.bank)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-rose-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Making"
                      value={val(reportData.cashPaymentsOut.making)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-rose-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Cash Purchase"
                      value={val(reportData.cashPaymentsOut.cashPurchase)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-rose-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Cash Deposit"
                      value={val(reportData.cashDeposit.cash)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-rose-950 font-medium"
                    />
                  </ReportSectionGroup>

                  <ReportSectionGroup
                    title="Expense"
                    titleColorClass="text-rose-950 border-rose-900/25"
                  >
                    <ReportFieldRow
                      label="General Exp"
                      value={val(reportData.expense.generalExp)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-rose-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Parcel Exp"
                      value={val(reportData.expense.parcelExp)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-rose-950 font-medium"
                    />
                    <ReportFieldRow
                      label="GST"
                      value={val(reportData.expense.gst)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-rose-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Employee Exp"
                      value={val(reportData.expense.employeeExp)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-rose-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Other Exp"
                      value={val(reportData.expense.otherExp)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="rose"
                      valueColorClass="text-rose-950 font-medium"
                    />
                  </ReportSectionGroup>

                  <ReportSectionGroup
                    title="Rent"
                    titleColorClass="text-indigo-950 border-indigo-900/25"
                  >
                    <ReportFieldRow
                      label="Cash"
                      value={val(reportData.rent.cash)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="indigo"
                      valueColorClass="text-indigo-950 font-medium"
                    />
                    <ReportFieldRow
                      label="Bank"
                      value={val(reportData.rent.bank)}
                      labelWidthClass="w-24 sm:w-28"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="indigo"
                      valueColorClass="text-indigo-950 font-medium"
                    />
                  </ReportSectionGroup>
                </div>

                {/* Column 3 */}
                <div className="space-y-5">
                  <ReportSectionGroup
                    title="Owners"
                    titleColorClass="text-indigo-950 border-indigo-900/25"
                  >
                    <ReportFieldRow
                      label="SL Reddy"
                      value={val(reportData.owners.slr)}
                      labelWidthClass="w-20"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="indigo"
                      valueColorClass="text-indigo-950 font-medium"
                    />
                    <ReportFieldRow
                      label="SS Reddy"
                      value={val(reportData.owners.ssr)}
                      labelWidthClass="w-20"
                      inputWidthClass="w-28 sm:w-32"
                      accentColor="indigo"
                      valueColorClass="text-indigo-950 font-medium"
                    />
                  </ReportSectionGroup>

                  <ReportSectionGroup
                    title="Online Payments"
                    titleColorClass="text-indigo-950 border-indigo-900/25"
                  >
                    {STAFF_KEYS.map((staffKey, index) => {
                      const staffItem = reportData.onlinePayments[staffKey];
                      const label =
                        staffItem?.label?.trim() || `STAFF ${index + 1}`;
                      return (
                        <ReportFieldRow
                          key={staffKey}
                          label={label}
                          value={val(staffItem?.value)}
                          labelWidthClass="w-20"
                          inputWidthClass="w-28 sm:w-32"
                          accentColor="indigo"
                          valueColorClass="text-indigo-950 font-medium"
                        />
                      );
                    })}
                  </ReportSectionGroup>
                </div>
              </div>
            )}

            {/* Day Calculations Below Report (Included in Print) */}
            <div
              id="printable-day-calculations"
              className="mt-4 space-y-3 rounded-xs border border-slate-500/80 bg-[#889494]/90 p-4 text-slate-950 shadow-md"
            >
              <h2 className="border-b border-slate-500/60 pb-1.5 text-center text-sm font-bold tracking-wide text-white drop-shadow-xs">
                Day Calculations
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                  <span className="font-semibold text-sky-950">
                    OPENING BALENCE:
                  </span>
                  <span className="font-semibold text-slate-950 tabular-nums">
                    {isLoading
                      ? "..."
                      : hasRecords || openingFallback
                        ? String(calc.openingBalance)
                        : "—"}
                  </span>
                </p>

                <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                  <span className="font-semibold text-sky-950">
                    CLOSING BALENCE:
                  </span>
                  <span className="font-semibold text-emerald-950 tabular-nums">
                    {isLoading
                      ? "..."
                      : hasRecords
                        ? String(calc.closingBalance)
                        : "—"}
                  </span>
                </p>

                <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                  <span className="font-semibold text-sky-950">
                    GRAND TOTAL:
                  </span>
                  <span className="font-semibold text-indigo-950 tabular-nums">
                    {isLoading
                      ? "..."
                      : hasRecords
                        ? String(calc.grandTotal)
                        : "—"}
                  </span>
                </p>

                <p className="flex items-center justify-between gap-2 rounded-xs border border-slate-500/40 bg-[#d5dce2]/90 px-3 py-1.5 text-[13px] shadow-inner">
                  <span className="font-semibold text-sky-950">
                    DIFFERNECE:
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      !hasRecords
                        ? "text-slate-950"
                        : calc.difference === 0
                          ? "text-emerald-950"
                          : "text-rose-950"
                    }`}
                  >
                    {isLoading
                      ? "..."
                      : hasRecords
                        ? String(calc.difference)
                        : "—"}
                  </span>
                </p>
              </div>

              {calc.sourceDate && (
                <p className="px-1 text-[11px] font-medium text-slate-900">
                  Source: {calc.sourceDate} ({calc.source})
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {showDurationModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-sm space-y-4 rounded-xs border border-slate-700 bg-[#d5dce2] p-5 text-slate-950 shadow-xl">
            <h2 className="border-b border-slate-500/50 pb-2 text-sm font-bold text-sky-950">
              Duration Notice
            </h2>
            <p className="text-[13px] font-semibold text-slate-900">
              select only in the month range will be 31 days
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  const anchor = fromDate || toDate || today;
                  const bounds = getMonthBounds(anchor);
                  setFromDate(bounds.minDate);
                  setToDate(bounds.maxDate);
                  setShowDurationModal(false);
                }}
                className="h-8 rounded-xs border border-sky-800 bg-sky-950 px-4 text-[13px] font-semibold text-white hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-800"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}