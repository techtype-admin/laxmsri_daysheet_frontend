import { useEffect, useMemo, useState } from "react";

const DENOMINATIONS = [500, 200, 100, 50, 20, 10];
const MAX_COUNT = 9999;

const EMPTY_COUNTS = {
  500: "",
  200: "",
  100: "",
  50: "",
  20: "",
  10: "",
};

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

export default function DenominationModal({
  isOpen,
  initialData,
  isReadOnly = false,
  allowUnlock = false,
  entryDate = null,
  editablePastDays = 2,
  timeZone = "Asia/Kolkata",
  onClose,
  onSave,
}) {
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [isUnlocked, setIsUnlocked] = useState(false);

  const { baseReadOnly, isFutureDate, isOutsidePastWindow, isLateEditable, targetKey } =
    useMemo(() => {
      const todayKey = getDateKeyInTimeZone(new Date(), timeZone);
      const normalizedTarget = entryDate
        ? normalizeDateKey(entryDate, timeZone)
        : "";
      const dayAge =
        todayKey && normalizedTarget
          ? getDayAge(todayKey, normalizedTarget)
          : 0;
      const future = Boolean(
        todayKey && normalizedTarget && normalizedTarget > todayKey
      );
      const past = Boolean(
        todayKey && normalizedTarget && normalizedTarget < todayKey
      );
      const outsideWindow = past && dayAge > editablePastDays;
      const lateEditable =
        !isReadOnly && !future && !outsideWindow && past && dayAge <= editablePastDays;

      return {
        baseReadOnly: Boolean(isReadOnly || future || outsideWindow),
        isFutureDate: future,
        isOutsidePastWindow: outsideWindow,
        isLateEditable: lateEditable,
        targetKey: normalizedTarget,
      };
    }, [editablePastDays, entryDate, isReadOnly, timeZone]);

  const effectiveReadOnly = baseReadOnly && !isUnlocked;

  useEffect(() => {
    if (!isOpen) return;

    setIsUnlocked(false);

    const nextCounts = { ...EMPTY_COUNTS };
    if (Array.isArray(initialData?.breakdown) && initialData.breakdown.length > 0) {
      initialData.breakdown.forEach((item) => {
        const denom = Number(item?.denomination ?? item?.note);
        if (DENOMINATIONS.includes(denom)) {
          const qty = Math.max(
            0,
            Math.min(MAX_COUNT, parseInt(item?.count, 10) || 0)
          );
          nextCounts[denom] = qty > 0 ? String(qty) : "";
        }
      });
    }
    setCounts(nextCounts);
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleChange = (denom, value) => {
    if (effectiveReadOnly) return;
    const sanitized = value.replace(/[^0-9]/g, "");
    if (!sanitized) {
      setCounts((prev) => ({ ...prev, [denom]: "" }));
      return;
    }
    const clamped = Math.min(MAX_COUNT, parseInt(sanitized, 10) || 0);
    setCounts((prev) => ({
      ...prev,
      [denom]: String(clamped),
    }));
  };

  const getRowTotal = (denom) => {
    const qty = parseInt(counts[denom], 10) || 0;
    return denom * qty;
  };

  const grandTotal = DENOMINATIONS.reduce(
    (sum, denom) => sum + getRowTotal(denom),
    0
  );

  const handleReset = () => {
    if (effectiveReadOnly) return;
    setCounts(EMPTY_COUNTS);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (effectiveReadOnly) {
      onClose?.();
      return;
    }

    const breakdown = DENOMINATIONS.map((denom) => {
      const count = parseInt(counts[denom], 10) || 0;
      return {
        denomination: denom,
        count,
        total: denom * count,
      };
    });

    onSave?.({ breakdown, grandTotal });
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 select-none">
      <div className="w-full max-w-md overflow-hidden rounded-xs border border-slate-600 bg-[#99a3a3] text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-500/70 bg-[#95a3a3] px-4 py-2.5">
          <div>
            <h3 className="text-[14px] font-bold text-slate-900">
              Cash Denomination
            </h3>
            <p className="text-[11px] font-medium text-slate-800">
              Total: {grandTotal.toLocaleString("en-IN")}
              {effectiveReadOnly
                ? " · Read-only"
                : isLateEditable
                  ? ` · Late Edit (${targetKey})`
                  : ""}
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

        {effectiveReadOnly && (
          <div className="flex items-center justify-between gap-2 border-b border-amber-800/30 bg-amber-100/90 px-4 py-1.5 text-[11px] font-semibold text-amber-950">
            <span>
              {isFutureDate
                ? `Future date (${targetKey}) is read-only.`
                : isOutsidePastWindow
                  ? `Only today and last ${editablePastDays} days are editable.`
                  : initialData?.isCarriedForward
                    ? "Carried-forward cash is read-only on previous days."
                    : "Previous day sheet is read-only."}
            </span>
            {allowUnlock && !isFutureDate && !isOutsidePastWindow && (
              <button
                type="button"
                onClick={() => setIsUnlocked(true)}
                className="shrink-0 rounded-xs border border-amber-800 bg-white px-2 py-0.5 text-[11px] font-bold text-amber-950 hover:bg-amber-50"
              >
                Edit
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-12 items-center gap-2 border-b border-slate-500/40 bg-[#99a3a3] px-4 py-2 text-[11px] font-bold tracking-wide text-slate-800 uppercase">
            <span className="col-span-3 text-right">Note</span>
            <span className="col-span-5">Count</span>
            <span className="col-span-4 text-right">Row Total</span>
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto px-4 py-3">
            {DENOMINATIONS.map((denom) => (
              <div
                key={denom}
                className="grid grid-cols-12 items-center gap-2"
              >
                <label
                  htmlFor={`denom-${denom}`}
                  className="col-span-3 pr-1 text-right text-[13px] font-semibold text-slate-900"
                >
                  {denom} *
                </label>

                <input
                  id={`denom-${denom}`}
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  readOnly={effectiveReadOnly}
                  disabled={effectiveReadOnly}
                  value={counts[denom]}
                  onChange={(e) => handleChange(denom, e.target.value)}
                  className={`col-span-5 h-7 w-full border border-slate-500 px-2 text-right text-[13px] font-medium text-slate-900 shadow-inner focus:border-blue-800 focus:outline-none ${
                    effectiveReadOnly
                      ? "cursor-not-allowed bg-slate-200/90 text-slate-700"
                      : "bg-white"
                  }`}
                />

                <div className="col-span-4 flex h-7 items-center justify-end border border-slate-500/70 bg-[#9ab7cd] px-2 text-right text-[13px] font-semibold text-slate-900">
                  ₹ {getRowTotal(denom).toLocaleString("en-IN")}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-500/70 bg-[#99a3a3] px-4 py-2.5">
            <div className="text-[13px] font-bold text-slate-900">
              Grand Total:{" "}
              <span className="ml-1 border border-slate-600 bg-white px-2.5 py-0.5">
                ₹ {grandTotal.toLocaleString("en-IN")}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {!effectiveReadOnly && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="h-8 w-20 rounded-xs border border-slate-500 bg-[#d5dce2] text-[13px] font-medium text-slate-900 shadow-2xs transition hover:bg-[#e3e9ee] active:translate-y-px"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                className="h-8 w-24 rounded-xs border border-slate-600 bg-[#7b9ab3] text-[13px] font-bold text-slate-900 shadow-2xs transition hover:bg-[#8aa8c0] active:translate-y-px"
              >
                {effectiveReadOnly ? "Close" : "Confirm"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}