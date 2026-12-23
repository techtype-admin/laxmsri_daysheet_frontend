import { useEffect, useMemo, useState } from "react";

const toNum = (val) => {
  if (val === "" || val === null || val === undefined) return 0;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
};

const createRow = (id, name = "", amount = "") => ({
  id,
  name,
  amount,
});

function getDateKeyInTimeZone(dateInput = new Date(), timeZone = "Asia/Kolkata") {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return "";
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(dt);
    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    // Fallback to local clock
  }
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function normalizeDateKey(val, timeZone = "Asia/Kolkata") {
  if (!val) return "";
  if (typeof val === "string") {
    const match = val.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  return getDateKeyInTimeZone(val, timeZone);
}

function getDayAge(todayKey, targetKey) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(todayKey || "") ||
    !/^\d{4}-\d{2}-\d{2}$/.test(targetKey || "")
  ) {
    return 0;
  }
  const [ty, tm, td] = todayKey.split("-").map(Number);
  const [sy, sm, sd] = targetKey.split("-").map(Number);
  return Math.floor(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(sy, sm - 1, sd)) / 86400000
  );
}

export default function CashEntriesModal({
  isOpen,
  title = "Entries",
  entries = [],
  onClose,
  onSave,
  readOnly = false,
  isReadOnly = false,
  isDayCompleted = false,
  entryDate = null,
  editablePastDays = 2,
  timeZone = "Asia/Kolkata",
  lockReason = "",
}) {
  const [rows, setRows] = useState([createRow(1)]);

  const { isLocked, isLateEditable, resolvedLockMessage } = useMemo(() => {
    const effectiveReadOnly = Boolean(readOnly || isReadOnly);
    const todayKey = getDateKeyInTimeZone(new Date(), timeZone);
    const targetKey = entryDate ? normalizeDateKey(entryDate, timeZone) : "";
    const dayAge =
      todayKey && targetKey ? getDayAge(todayKey, targetKey) : 0;
    const isFutureDate = Boolean(todayKey && targetKey && targetKey > todayKey);
    const isPastDate = Boolean(todayKey && targetKey && targetKey < todayKey);
    const isOutsidePastWindow = isPastDate && dayAge > editablePastDays;
    const lateEditable =
      !effectiveReadOnly &&
      !isDayCompleted &&
      isPastDate &&
      dayAge <= editablePastDays;
    const locked = Boolean(
      effectiveReadOnly || isDayCompleted || isFutureDate || isOutsidePastWindow
    );

    let message = lockReason;
    if (!message && locked) {
      if (isFutureDate) {
        message = `Read-only: ${targetKey} is a future date and cannot be edited.`;
      } else if (isOutsidePastWindow) {
        message = `Read-only: Only today and the last ${editablePastDays} days can be edited (${targetKey} is locked).`;
      } else if (isDayCompleted) {
        message = "Read-only: This day is completed and locked.";
      } else {
        message = "Read-only mode enabled.";
      }
    }

    return {
      isLocked: locked,
      isLateEditable: lateEditable,
      resolvedLockMessage: message,
    };
  }, [
    editablePastDays,
    entryDate,
    isDayCompleted,
    isReadOnly,
    lockReason,
    readOnly,
    timeZone,
  ]);

  useEffect(() => {
    if (!isOpen) return;

    if (Array.isArray(entries) && entries.length > 0) {
      setRows(
        entries.map((item, idx) => ({
          id: item.id ?? idx + 1,
          name: item.name ?? "",
          amount:
            item.amount === "" || item.amount === undefined || item.amount === null
              ? ""
              : item.amount,
        }))
      );
    } else {
      setRows([createRow(1)]);
    }
  }, [isOpen, entries]);

  if (!isOpen) return null;

  const handleAddRow = () => {
    if (isLocked) return;
    setRows((prev) => {
      const nextId =
        prev.length > 0
          ? Math.max(...prev.map((r) => Number(r.id) || 0)) + 1
          : 1;
      return [...prev, createRow(nextId)];
    });
  };

  const handleRowChange = (id, field, value) => {
    if (isLocked) return;
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveRow = (id) => {
    if (isLocked) return;
    setRows((prev) => {
      const filtered = prev.filter((row) => row.id !== id);
      return filtered.length > 0 ? filtered : [createRow(1)];
    });
  };

  const totalAmount = rows.reduce((sum, row) => sum + toNum(row.amount), 0);

  const handleSaveClick = () => {
    if (isLocked) return;

    const cleanedEntries = rows.map((row, idx) => ({
      id: row.id ?? idx + 1,
      name: typeof row.name === "string" ? row.name.trim() : "",
      amount: toNum(row.amount),
    }));

    const computedTotal = cleanedEntries.reduce(
      (sum, row) => sum + toNum(row.amount),
      0
    );

    onSave?.(cleanedEntries, computedTotal);
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 select-none">
      <div className="w-full max-w-2xl overflow-hidden rounded-xs border border-slate-600 bg-[#d5dce2] text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-400 bg-[#99a3a3] px-4 py-2.5">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[14px] font-bold text-slate-900">{title}</h3>
              {isLocked && (
                <span className="rounded-xs border border-amber-700/50 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                  Read Only
                </span>
              )}
              {!isLocked && isLateEditable && (
                <span className="rounded-xs border border-sky-700/50 bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-900">
                  Late Edit
                </span>
              )}
            </div>
            <p className="text-[12px] font-semibold text-slate-900">
              Total: {totalAmount.toLocaleString("en-IN")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-xs border border-slate-500 bg-[#d5dce2] text-sm font-bold text-slate-900 hover:bg-[#e3e9ee]"
          >
            ✕
          </button>
        </div>

        {isLocked && (
          <div className="border-b border-amber-700/30 bg-amber-100/90 px-4 py-2 text-[12px] font-semibold text-amber-950">
            {resolvedLockMessage}
          </div>
        )}

        {!isLocked && isLateEditable && (
          <div className="border-b border-sky-700/30 bg-sky-100/90 px-4 py-2 text-[12px] font-semibold text-sky-950">
            Editing past date ({normalizeDateKey(entryDate, timeZone)}) within
            the last {editablePastDays} days window.
          </div>
        )}

        <div className="flex items-center justify-between border-b border-slate-400/70 px-4 py-2.5">
          <span className="text-[12px] font-bold tracking-wide text-slate-800 uppercase">
            ENTRIES ({rows.length})
          </span>
          <button
            type="button"
            onClick={handleAddRow}
            disabled={isLocked}
            className="rounded-xs border border-slate-500 bg-[#cfd7de] px-2 text-[16px] font-semibold text-slate-900 hover:bg-[#dde4ea] disabled:cursor-not-allowed disabled:opacity-45"
          >
            +
          </button>
        </div>

        <div className="space-y-2 border-b border-slate-400/70 px-4 py-3">
          <div className="grid grid-cols-12 gap-2 text-[11px] font-bold tracking-wide text-slate-700 uppercase">
            <span className="col-span-7">NAME / DESCRIPTION</span>
            <span className="col-span-3 text-right">AMOUNT</span>
            <span className="col-span-2 text-center">ACTION</span>
          </div>

          <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
            {rows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-12 items-center gap-2"
              >
                <input
                  type="text"
                  placeholder="Enter name..."
                  value={row.name}
                  readOnly={isLocked}
                  disabled={isLocked}
                  onChange={(e) =>
                    handleRowChange(row.id, "name", e.target.value)
                  }
                  className="col-span-7 h-8 border border-slate-500 bg-white px-2.5 text-[13px] text-slate-900 focus:border-blue-700 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-700"
                />

                <input
                  type="number"
                  step="any"
                  placeholder="0"
                  value={row.amount}
                  readOnly={isLocked}
                  disabled={isLocked}
                  onChange={(e) =>
                    handleRowChange(row.id, "amount", e.target.value)
                  }
                  className="col-span-3 h-8 border border-slate-500 bg-white px-2.5 text-right text-[13px] text-slate-900 focus:border-blue-700 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-700"
                />

                <button
                  type="button"
                  onClick={() => handleRemoveRow(row.id)}
                  disabled={isLocked}
                  className="col-span-2 flex h-8 items-center justify-center rounded-xs border border-slate-500 bg-[#cfd7de] text-[13px] font-bold text-slate-900 hover:bg-[#dde4ea] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <div className="text-[14px] font-bold text-slate-900">
            Total Amount: {totalAmount.toLocaleString("en-IN")}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-20 rounded-xs border border-slate-500 bg-[#cfd7de] text-[13px] font-semibold text-slate-900 hover:bg-[#dde4ea]"
            >
              {isLocked ? "Close" : "Cancel"}
            </button>
            {!isLocked && (
              <button
                type="button"
                onClick={handleSaveClick}
                className="h-8 w-20 rounded-xs border border-slate-600 bg-[#86a8c2] text-[13px] font-bold text-slate-900 hover:bg-[#323435]"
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