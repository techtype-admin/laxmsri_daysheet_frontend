import { useEffect, useState } from "react";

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

export default function DenominationModal({
  isOpen,
  initialData,
  isReadOnly = false,
  allowUnlock = false,
  onClose,
  onSave,
}) {
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [isUnlocked, setIsUnlocked] = useState(false);

  const effectiveReadOnly = isReadOnly && !isUnlocked;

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
              {effectiveReadOnly ? " · Previous Day (Read-only)" : ""}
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
              {initialData?.isCarriedForward
                ? "Carried-forward cash is read-only on previous days."
                : "Previous day sheet is read-only."}
            </span>
            {allowUnlock && (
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