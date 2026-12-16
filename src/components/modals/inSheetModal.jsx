import { useEffect, useMemo, useState } from "react";

const CATEGORY_CONFIG = {
  paymentsIn: {
    label: "Payments In",
    types: ["cashIn", "bankIn"],
    typeLabels: {
      cashIn: "Cash In",
      bankIn: "Bank In",
    },
  },
  wholeSale: {
    label: "Whole sale",
    types: ["cashIn", "bankIn", "cardIn", "creditSales", "goodsReturn"],
    typeLabels: {
      cashIn: "Cash In",
      bankIn: "Bank In",
      cardIn: "Card In",
      creditSales: "Credit Sales",
      goodsReturn: "Goods Return",
    },
  },
  retail: {
    label: "Retail",
    types: ["cashIn", "bankIn", "cardIn"],
    typeLabels: {
      cashIn: "Cash In",
      bankIn: "Bank In",
      cardIn: "Card In",
    },
  },
};

function normalizeInitialData(initialData) {
  const base = {
    paymentsIn: { cashIn: [], bankIn: [] },
    wholeSale: {
      cashIn: [],
      bankIn: [],
      cardIn: [],
      creditSales: [],
      goodsReturn: [],
    },
    retail: { cashIn: [], bankIn: [], cardIn: [] },
  };

  if (!initialData) return base;

  const srcPayments =
    initialData.cashPaymentsIn || initialData.paymentsIn || {};
  for (const t of CATEGORY_CONFIG.paymentsIn.types) {
    if (Array.isArray(srcPayments[t])) {
      base.paymentsIn[t] = srcPayments[t].map((item, idx) => ({
        id: item?._id || `paymentsIn-${t}-${idx}`,
        name: item?.name ?? "",
        Amount: item?.Amount ?? "",
      }));
    }
  }

  const srcWholesale = initialData.wholeSale || {};
  for (const t of CATEGORY_CONFIG.wholeSale.types) {
    if (Array.isArray(srcWholesale[t])) {
      base.wholeSale[t] = srcWholesale[t].map((item, idx) => ({
        id: item?._id || `wholeSale-${t}-${idx}`,
        name: item?.name ?? "",
        Amount: item?.Amount ?? "",
      }));
    }
  }

  const srcRetail = initialData.retail || {};
  for (const t of CATEGORY_CONFIG.retail.types) {
    if (Array.isArray(srcRetail[t])) {
      base.retail[t] = srcRetail[t].map((item, idx) => ({
        id: item?._id || `retail-${t}-${idx}`,
        name: item?.name ?? "",
        Amount: item?.Amount ?? "",
      }));
    }
  }

  return base;
}

function formatINR(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export default function InSheetModal({
  isOpen,
  onClose,
  initialData,
  onSave,
}) {
  const [activeTab, setActiveTab] = useState("paymentsIn");
  const [entries, setEntries] = useState(() =>
    normalizeInitialData(initialData)
  );

  useEffect(() => {
    if (isOpen) {
      setEntries(normalizeInitialData(initialData));
      setActiveTab("paymentsIn");
    }
  }, [isOpen, initialData]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const currentConfig = CATEGORY_CONFIG[activeTab] || CATEGORY_CONFIG.paymentsIn;

  const getTypeLabel = (typeKey) => {
    return currentConfig.typeLabels[typeKey] || typeKey;
  };

  const activeRows = useMemo(() => {
    const tabBucket = entries[activeTab] || {};
    const flat = [];

    for (const typeKey of currentConfig.types) {
      const list = Array.isArray(tabBucket[typeKey]) ? tabBucket[typeKey] : [];
      list.forEach((row, index) => {
        flat.push({
          ...row,
          typeKey,
          index,
        });
      });
    }

    if (flat.length === 0) {
      const defaultType = currentConfig.types[0] || "cashIn";
      return [
        {
          id: `${activeTab}-${defaultType}-placeholder`,
          typeKey: defaultType,
          index: -1,
          name: "",
          Amount: "",
          isPlaceholder: true,
        },
      ];
    }

    return flat;
  }, [entries, activeTab, currentConfig]);

  const totalPaymentIn = useMemo(() => {
    let sum = 0;
    for (const tabKey of Object.keys(entries)) {
      const bucket = entries[tabKey] || {};
      for (const typeKey of Object.keys(bucket)) {
        const list = Array.isArray(bucket[typeKey]) ? bucket[typeKey] : [];
        for (const item of list) {
          if (tabKey === "wholeSale" && typeKey === "goodsReturn") continue;
          const n = Number(item?.Amount);
          if (!Number.isNaN(n)) sum += n;
        }
      }
    }
    return sum;
  }, [entries]);

  const handleAddRow = () => {
    const targetType = currentConfig.types[0] || "cashIn";
    setEntries((prev) => {
      const bucket = prev[activeTab] || {};
      const list = Array.isArray(bucket[targetType]) ? bucket[targetType] : [];
      return {
        ...prev,
        [activeTab]: {
          ...bucket,
          [targetType]: [
            ...list,
            {
              id: `${activeTab}-${targetType}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: "",
              Amount: "",
            },
          ],
        },
      };
    });
  };

  const handleRemoveRow = (row) => {
    if (row.isPlaceholder) return;
    setEntries((prev) => {
      const bucket = prev[activeTab] || {};
      const list = Array.isArray(bucket[row.typeKey])
        ? [...bucket[row.typeKey]]
        : [];
      list.splice(row.index, 1);
      return {
        ...prev,
        [activeTab]: {
          ...bucket,
          [row.typeKey]: list,
        },
      };
    });
  };

  const handleRowChange = (row, field, value) => {
    setEntries((prev) => {
      const bucket = prev[activeTab] || {};
      const list = Array.isArray(bucket[row.typeKey])
        ? [...bucket[row.typeKey]]
        : [];

      if (row.isPlaceholder) {
        list.push({
          id: `${activeTab}-${row.typeKey}-${Date.now()}`,
          name: field === "name" ? value : "",
          Amount: field === "Amount" ? value : "",
        });
      } else {
        list[row.index] = {
          ...list[row.index],
          [field]: value,
        };
      }

      return {
        ...prev,
        [activeTab]: {
          ...bucket,
          [row.typeKey]: list,
        },
      };
    });
  };

  const handleTypeChange = (row, nextTypeKey) => {
    if (row.isPlaceholder) {
      setEntries((prev) => {
        const bucket = prev[activeTab] || {};
        const nextList = Array.isArray(bucket[nextTypeKey])
          ? [...bucket[nextTypeKey]]
          : [];
        nextList.push({
          id: `${activeTab}-${nextTypeKey}-${Date.now()}`,
          name: row.name,
          Amount: row.Amount,
        });
        return {
          ...prev,
          [activeTab]: {
            ...bucket,
            [nextTypeKey]: nextList,
          },
        };
      });
      return;
    }

    if (row.typeKey === nextTypeKey) return;

    setEntries((prev) => {
      const bucket = prev[activeTab] || {};
      const sourceList = Array.isArray(bucket[row.typeKey])
        ? [...bucket[row.typeKey]]
        : [];
      const [movedItem] = sourceList.splice(row.index, 1);
      const targetList = Array.isArray(bucket[nextTypeKey])
        ? [...bucket[nextTypeKey]]
        : [];

      if (movedItem) {
        targetList.push(movedItem);
      }

      return {
        ...prev,
        [activeTab]: {
          ...bucket,
          [row.typeKey]: sourceList,
          [nextTypeKey]: targetList,
        },
      };
    });
  };

  const handleSave = () => {
    const cleanList = (arr = []) =>
      arr
        .filter(
          (item) =>
            String(item?.name ?? "").trim() !== "" ||
            (item?.Amount !== "" && item?.Amount !== undefined)
        )
        .map((item) => ({
          name: String(item?.name ?? "").trim(),
          Amount: Number(item?.Amount) || 0,
        }));

    const formattedPayload = {
      cashPaymentsIn: {
        cashIn: cleanList(entries.paymentsIn.cashIn),
        bankIn: cleanList(entries.paymentsIn.bankIn),
      },
      wholeSale: {
        cashIn: cleanList(entries.wholeSale.cashIn),
        bankIn: cleanList(entries.wholeSale.bankIn),
        cardIn: cleanList(entries.wholeSale.cardIn),
        creditSales: cleanList(entries.wholeSale.creditSales),
        goodsReturn: cleanList(entries.wholeSale.goodsReturn),
      },
      retail: {
        cashIn: cleanList(entries.retail.cashIn),
        bankIn: cleanList(entries.retail.bankIn),
        cardIn: cleanList(entries.retail.cardIn),
      },
    };

    onSave?.(formattedPayload);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-in-modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Header: Payment In {Value} */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-8">
          <div className="w-8 shrink-0" aria-hidden="true" />

          <h2
            id="payment-in-modal-title"
            className="text-center text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
          >
            Payment In{" "}
            <span className="text-emerald-600">
              {formatINR(totalPaymentIn)}
            </span>
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Payment In modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        {/* Main Content: Left Tab Rail + Right Rows */}
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 sm:p-6 md:flex-row md:items-start md:gap-6">
          {/* Left Tab Container */}
          <div className="flex w-full shrink-0 flex-row gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 md:w-60 md:flex-col md:gap-3 md:p-4">
            {Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => {
              const isActive = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`shrink-0 rounded-xl border px-4 py-3 text-center text-sm font-semibold transition md:w-full ${
                    isActive
                      ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-100/70"
                  }`}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>

          {/* Right Panel: Add Row + Type / Name / value rows */}
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {currentConfig.label}
              </span>

              <button
                type="button"
                onClick={handleAddRow}
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 shadow-2xs transition hover:bg-emerald-100 sm:text-sm"
              >
                + Add Row
              </button>
            </div>

            <div className="space-y-3">
              {activeRows.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-12 sm:items-center sm:bg-transparent sm:p-0"
                >
                  {/* Type */}
                  <div className="sm:col-span-4">
                    <select
                      aria-label="Type"
                      value={row.typeKey}
                      onChange={(e) => handleTypeChange(row, e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-center text-sm font-medium text-slate-800 shadow-2xs focus:border-slate-900 focus:outline-none"
                    >
                      {currentConfig.types.map((typeKey) => (
                        <option key={typeKey} value={typeKey}>
                          {getTypeLabel(typeKey)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Name */}
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      aria-label="Name"
                      placeholder="Name"
                      value={row.name}
                      onChange={(e) =>
                        handleRowChange(row, "name", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-center text-sm font-medium text-slate-900 placeholder:text-slate-500 shadow-2xs focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {/* value (Amount) */}
                  <div className="sm:col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      aria-label="value"
                      placeholder="value"
                      value={row.Amount}
                      onChange={(e) =>
                        handleRowChange(row, "Amount", e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-center text-sm font-semibold text-slate-900 placeholder:text-slate-500 shadow-2xs focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {/* Remove row */}
                  <div className="flex justify-end sm:col-span-1 sm:justify-center">
                    <button
                      type="button"
                      disabled={row.isPlaceholder}
                      onClick={() => handleRemoveRow(row)}
                      aria-label="Remove row"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-8">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 sm:w-auto"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="w-full rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 sm:w-auto"
          >
            Save In Payments
          </button>
        </div>
      </div>
    </div>
  );
}