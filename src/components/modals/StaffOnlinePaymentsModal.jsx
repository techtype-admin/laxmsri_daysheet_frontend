import { useEffect, useState } from "react";
import axios from "axios";

const STAFF_KEYS = ["staff1", "staff2", "staff3", "staff4", "staff5"];

const createRow = (id, name = "", amount = "") => ({
  id,
  name,
  amount,
});

const toNum = (val) => {
  if (val === "" || val === null || val === undefined) return 0;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
};

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

const getISTDateString = (input) => {
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  const dateObj = input ? new Date(input) : new Date();
  if (Number.isNaN(dateObj.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dateObj);
};

const normalizeDateStr = (raw) => {
  if (!raw) return "";
  return String(raw).slice(0, 10);
};

const getMonthKey = (dateStr) => {
  const normalized = normalizeDateStr(dateStr);
  return normalized.length >= 7 ? normalized.slice(0, 7) : "";
};

const resolveStaffKey = (staffKey, staffLabel) => {
  const normalizedKey = String(staffKey || "").trim().toLowerCase();
  if (STAFF_KEYS.includes(normalizedKey)) return normalizedKey;

  const match = String(staffLabel || "").match(/([1-5])\s*$/);
  return match ? `staff${match[1]}` : "staff1";
};

const sumEntries = (entries, fallbackTotal = 0) => {
  if (Array.isArray(entries) && entries.length > 0) {
    return entries.reduce((s, r) => s + toNum(r?.amount), 0);
  }
  return toNum(fallbackTotal);
};

const getSheetStaffOpeningCarry = (staffObj) => {
  if (!staffObj || typeof staffObj !== "object") return 0;
  if (staffObj.staffBalance !== undefined && staffObj.staffBalance !== null) {
    return toNum(staffObj.staffBalance);
  }
  if (staffObj.netTotal !== undefined && staffObj.netTotal !== null) {
    return toNum(staffObj.netTotal);
  }
  const inTotal = sumEntries(staffObj.inPayments, staffObj.inGrandTotal);
  const outTotal = sumEntries(staffObj.outPayments, staffObj.outGrandTotal);
  return toNum(staffObj.openingBalance) + inTotal - outTotal;
};

const computeRotatedStaffFromMonthSheets = (sheets, targetDate, activeKey) => {
  const targetMonth = getMonthKey(targetDate);
  const sameMonthPriorSheets = [...(Array.isArray(sheets) ? sheets : [])]
    .filter((s) => {
      const d = normalizeDateStr(s?.sheetDate || s?.fromDate || s?.date);
      if (!d || (targetDate && d >= targetDate)) return false;
      if (targetMonth && getMonthKey(d) !== targetMonth) return false;
      return true;
    })
    .sort((a, b) =>
      normalizeDateStr(a?.sheetDate || a?.fromDate || a?.date).localeCompare(
        normalizeDateStr(b?.sheetDate || b?.fromDate || b?.date)
      )
    );

  let rotatedName = "";
  let rotatedCode = "";
  let hasPriorSheet = false;

  for (const sheet of sameMonthPriorSheets) {
    const entry = sheet?.onlinePayments?.[activeKey];
    if (!entry) continue;

    hasPriorSheet = true;
    if (typeof entry.staffName === "string" && entry.staffName.trim()) {
      rotatedName = entry.staffName.trim();
    }
    if (typeof entry.staffCode === "string" && entry.staffCode.trim()) {
      rotatedCode = entry.staffCode.trim();
    }
  }

  return {
    staffName: rotatedName,
    staffCode: rotatedCode,
    hasPriorSheet,
  };
};

function PaymentColumn({
  title,
  items,
  isLocked = false,
  onAddRow,
  onChangeRow,
  onRemoveRow,
  grandTotal,
}) {
  return (
    <div className="flex flex-col justify-between rounded-xs border border-slate-500/80 bg-[#99a3a3] p-3 shadow-inner">
      <div>
        <div className="mb-2.5 flex items-center justify-between border-b border-slate-500/50 pb-1.5">
          <h4 className="text-[13px] font-bold text-slate-900">{title}</h4>
          <button
            type="button"
            disabled={isLocked}
            onClick={onAddRow}
            title={`Add ${title} row`}
            className="flex h-6 w-6 items-center justify-center rounded-xs border border-slate-500 bg-[#d5dce2] text-[14px] font-bold text-slate-900 shadow-2xs transition hover:bg-[#e3e9ee] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45"
          >
            +
          </button>
        </div>

        <div className="mb-1.5 grid grid-cols-12 gap-1.5 text-[11px] font-bold tracking-wide text-slate-800 uppercase">
          <span className="col-span-6">Name / Ref</span>
          <span className="col-span-4 text-right">Amount</span>
          <span className="col-span-2 text-center">Del</span>
        </div>

        <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
          {items.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-12 items-center gap-1.5"
            >
              <input
                type="text"
                placeholder="Enter name..."
                value={row.name}
                readOnly={isLocked}
                disabled={isLocked}
                onChange={(e) => onChangeRow(row.id, "name", e.target.value)}
                className="col-span-6 h-7 border border-slate-500 bg-white px-2 text-[12px] text-slate-900 focus:border-blue-800 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-700"
              />
              <input
                type="number"
                step="any"
                placeholder="0"
                value={row.amount}
                readOnly={isLocked}
                disabled={isLocked}
                onChange={(e) => onChangeRow(row.id, "amount", e.target.value)}
                className="col-span-4 h-7 border border-slate-500 bg-white px-2 text-right text-[12px] text-slate-900 focus:border-blue-800 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-700"
              />
              <button
                type="button"
                disabled={isLocked}
                onClick={() => onRemoveRow(row.id)}
                title="Remove row"
                className="col-span-2 flex h-7 items-center justify-center rounded-xs border border-slate-500 bg-[#d5dce2] text-[12px] font-bold text-slate-900 transition hover:bg-[#e3e9ee] disabled:cursor-not-allowed disabled:opacity-45"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-500/60 pt-2.5">
        <span className="text-[12px] font-bold tracking-wide text-slate-900 uppercase">
          GRAND Total
        </span>
        <span className="min-w-28 border border-slate-600 bg-white px-2.5 py-1 text-right text-[13px] font-bold text-slate-900">
          {grandTotal.toLocaleString("en-IN")}
        </span>
      </div>
    </div>
  );
}

export default function StaffOnlinePaymentsModal({
  isOpen,
  staffLabel = "STAFF 1",
  staffKey,
  sheetDate,
  openingBalance: propOpeningBalance = 0,
  daysheetEndpoint = "/daysheets",
  initialData,
  isReadOnly = false,
  readOnly = false,
  onClose,
  onSave,
}) {
  const isLocked = Boolean(isReadOnly || readOnly);

  const [staffCode, setStaffCode] = useState(staffLabel);
  const [staffName, setStaffName] = useState("");
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [carriedOpening, setCarriedOpening] = useState(0);
  const [inPayments, setInPayments] = useState([
    createRow(1),
    createRow(2),
    createRow(3),
  ]);
  const [outPayments, setOutPayments] = useState([
    createRow(1),
    createRow(2),
    createRow(3),
  ]);

  useEffect(() => {
    if (!isOpen) return;

    const activeKey = resolveStaffKey(
      staffKey || initialData?.staffKey,
      initialData?.staffCode || staffLabel
    );
    const staffObj =
      initialData?.onlinePayments?.[activeKey] &&
      typeof initialData.onlinePayments[activeKey] === "object"
        ? initialData.onlinePayments[activeKey]
        : initialData;

    const resolvedCode = (
      staffObj?.staffCode ||
      initialData?.staffCode ||
      staffLabel
    ).trim();
    const resolvedName = (
      staffObj?.staffName ||
      initialData?.staffName ||
      ""
    ).trim();

    setStaffCode(resolvedCode);
    setStaffName(resolvedName);

    const initialOpen =
      staffObj?.openingBalance !== undefined && staffObj?.openingBalance !== null
        ? toNum(staffObj.openingBalance)
        : toNum(propOpeningBalance);
    setCarriedOpening(initialOpen);

    const sourceIn = staffObj?.inPayments ?? initialData?.inPayments;
    const sourceOut = staffObj?.outPayments ?? initialData?.outPayments;

    const existingIn =
      Array.isArray(sourceIn) && sourceIn.length > 0
        ? sourceIn.map((r, idx) => ({
            id: r.id ?? idx + 1,
            name: r.name ?? "",
            amount: r.amount ?? "",
          }))
        : [createRow(1), createRow(2), createRow(3)];

    const existingOut =
      Array.isArray(sourceOut) && sourceOut.length > 0
        ? sourceOut.map((r, idx) => ({
            id: r.id ?? idx + 1,
            name: r.name ?? "",
            amount: r.amount ?? "",
          }))
        : [createRow(1), createRow(2), createRow(3)];

    setInPayments(existingIn);
    setOutPayments(existingOut);
  }, [isOpen, initialData, staffKey, staffLabel, propOpeningBalance]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const targetDate = getISTDateString(
      sheetDate || initialData?.sheetDate || initialData?.fromDate || new Date()
    );
    const activeKey = resolveStaffKey(
      staffKey || initialData?.staffKey,
      initialData?.staffCode || staffLabel
    );

    const syncStaffMeta = async () => {
      setLoadingMeta(true);
      try {
        const listRes = await axios.get(`${API}${daysheetEndpoint}`, {
          params: { _t: Date.now() },
        });
        const sheets = Array.isArray(listRes?.data?.data)
          ? listRes.data.data
          : Array.isArray(listRes?.data)
            ? listRes.data
            : [];

        const rotatedFromPrev = computeRotatedStaffFromMonthSheets(
          sheets,
          targetDate,
          activeKey
        );

        if (!cancelled) {
          const priorSheet = sheets
            .filter((s) => {
              const d = normalizeDateStr(s?.sheetDate || s?.fromDate || s?.date);
              return (
                d &&
                (!targetDate || d < targetDate) &&
                (!targetDate || getMonthKey(d) === getMonthKey(targetDate))
              );
            })
            .sort((a, b) =>
              normalizeDateStr(a?.sheetDate || a?.fromDate || a?.date).localeCompare(
                normalizeDateStr(b?.sheetDate || b?.fromDate || b?.date)
              )
            )
            .at(-1);

          const priorCarry = rotatedFromPrev.hasPriorSheet
            ? getSheetStaffOpeningCarry(priorSheet?.onlinePayments?.[activeKey])
            : 0;

          if (rotatedFromPrev.hasPriorSheet) {
            setCarriedOpening(priorCarry);
          }

          setStaffName((prev) =>
            prev?.trim() ? prev : rotatedFromPrev.staffName || ""
          );

          setStaffCode((prev) =>
            prev?.trim() && prev !== staffLabel
              ? prev
              : rotatedFromPrev.staffCode || staffLabel
          );
        }
      } catch {
        // Keep current state on network error
      } finally {
        if (!cancelled) {
          setLoadingMeta(false);
        }
      }
    };

    syncStaffMeta();

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    sheetDate,
    staffKey,
    staffLabel,
    daysheetEndpoint,
    initialData?.sheetDate,
    initialData?.fromDate,
    initialData?.staffKey,
    initialData?.staffCode,
  ]);

  if (!isOpen) return null;

  const openingBalance = carriedOpening;
  const isStaffNameLocked = isLocked || openingBalance !== 0;

  const addRow = (setter) => {
    if (isLocked) return;
    setter((prev) => {
      const nextId =
        prev.length > 0
          ? Math.max(...prev.map((r) => Number(r.id) || 0)) + 1
          : 1;
      return [...prev, createRow(nextId)];
    });
  };

  const updateRow = (setter, id, field, value) => {
    if (isLocked) return;
    setter((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const removeRow = (setter, id) => {
    if (isLocked) return;
    setter((prev) => {
      const filtered = prev.filter((r) => r.id !== id);
      return filtered.length > 0 ? filtered : [createRow(1)];
    });
  };

  const inGrandTotal = inPayments.reduce(
    (sum, row) => sum + toNum(row.amount),
    0
  );
  const outGrandTotal = outPayments.reduce(
    (sum, row) => sum + toNum(row.amount),
    0
  );

  const staffBalance = openingBalance + inGrandTotal - outGrandTotal;

  const handleSave = () => {
    if (isLocked) {
      onClose?.();
      return;
    }
    onSave?.({
      staffCode: staffCode.trim() || staffLabel,
      staffName: staffName.trim(),
      openingBalance,
      inPayments,
      outPayments,
      inGrandTotal,
      outGrandTotal,
      netTotal: staffBalance,
      staffBalance,
    });
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 select-none">
      <div className="w-full max-w-3xl overflow-hidden rounded-xs border border-slate-600 bg-[#99a3a3] text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-500/70 bg-[#99a3a3] px-4 py-2.5">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[14px] font-bold text-slate-900">
                {staffCode || staffLabel} Online Payments
                {staffName ? ` — ${staffName}` : ""}
              </h3>
              {isLocked && (
                <span className="rounded-xs border border-amber-700/50 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                  Read Only
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-slate-800">
              Open: {openingBalance.toLocaleString("en-IN")} | In:{" "}
              {inGrandTotal.toLocaleString("en-IN")} | Out:{" "}
              {outGrandTotal.toLocaleString("en-IN")} | Balance:{" "}
              {staffBalance.toLocaleString("en-IN")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-7 w-7 items-center justify-center rounded-xs border border-slate-500 bg-[#d5dce2] text-sm font-bold text-slate-900 transition hover:bg-[#e3e9ee]"
          >
            ✕
          </button>
        </div>

        {isLocked && (
          <div className="border-b border-amber-800/30 bg-amber-100/90 px-4 py-1.5 text-[11px] font-semibold text-amber-950">
            Previous day sheet is read-only and cannot be edited.
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 border-b border-slate-500/50 bg-[#99a3a3] px-4 py-2.5 sm:grid-cols-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="staff-code"
              className="w-24 shrink-0 text-[12px] font-bold text-slate-900"
            >
              Staff Code:
            </label>
            <input
              id="staff-code"
              type="text"
              readOnly={isLocked}
              disabled={isLocked}
              value={staffCode}
              onChange={(e) => setStaffCode(e.target.value)}
              placeholder="STAFF 1"
              className="h-7 w-full border border-slate-500 bg-white px-2 text-[12px] text-slate-900 focus:border-blue-800 focus:outline-none disabled:cursor-not-allowed disabled:bg-[#c2c9c9]"
            />
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="staff-name"
              className="w-24 shrink-0 text-[12px] font-bold text-slate-900"
            >
              Staff Name:
            </label>
            <input
              id="staff-name"
              type="text"
              readOnly={isStaffNameLocked}
              disabled={isLocked}
              value={staffName}
              onChange={(e) => {
                if (!isStaffNameLocked) setStaffName(e.target.value);
              }}
              title={
                isLocked
                  ? "Previous day sheet is read-only"
                  : openingBalance !== 0
                    ? "Staff Name is locked while opening balance is not zero"
                    : "Enter staff name"
              }
              placeholder="Enter staff name..."
              className={`h-7 w-full border px-2 text-[12px] text-slate-900 focus:outline-none ${
                isStaffNameLocked
                  ? "cursor-not-allowed border-slate-500/80 bg-[#c2c9c9] font-semibold"
                  : "border-slate-500 bg-white focus:border-blue-800"
              }`}
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="w-28 shrink-0 text-[12px] font-bold text-slate-900">
              Opening Bal:
            </span>
            <span
              aria-readonly="true"
              className="flex h-7 w-full cursor-not-allowed items-center justify-end border border-slate-500/80 bg-[#c2c9c9] px-2 text-right text-[12px] font-bold text-slate-900 tabular-nums"
            >
              {loadingMeta ? "..." : openingBalance.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
          <PaymentColumn
            title="In Payments"
            items={inPayments}
            isLocked={isLocked}
            onAddRow={() => addRow(setInPayments)}
            onChangeRow={(id, field, val) =>
              updateRow(setInPayments, id, field, val)
            }
            onRemoveRow={(id) => removeRow(setInPayments, id)}
            grandTotal={inGrandTotal}
          />

          <PaymentColumn
            title="Out Payments"
            items={outPayments}
            isLocked={isLocked}
            onAddRow={() => addRow(setOutPayments)}
            onChangeRow={(id, field, val) =>
              updateRow(setOutPayments, id, field, val)
            }
            onRemoveRow={(id) => removeRow(setOutPayments, id)}
            grandTotal={outGrandTotal}
          />
        </div>

        <div className="flex items-center justify-end border-t border-slate-500/70 bg-[#99a3a3] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-24 rounded-xs border border-slate-500 bg-[#d5dce2] text-[13px] font-medium text-slate-900 shadow-2xs transition hover:bg-[#e3e9ee]"
            >
              {isLocked ? "Close" : "Cancel"}
            </button>
            {!isLocked && (
              <button
                type="button"
                onClick={handleSave}
                className="h-8 w-24 rounded-xs border border-slate-600 bg-[#7b9ab3] text-[13px] font-bold text-slate-900 shadow-2xs transition hover:bg-[#8aa8c0]"
              >
                Save
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}