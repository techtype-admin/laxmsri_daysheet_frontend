import { useEffect, useMemo, useState } from "react";

const OUT_TABS_CONFIG = {
  cashPaymentsOut: {
    label: "Payments Out",
    kind: "nested",
    types: ["cashOut", "bankOut"],
    typeLabels: {
      cashOut: "Cash Out",
      bankOut: "Bank Out",
    },
  },
  expenses: {
    label: "Expenses",
    kind: "array",
    fieldKey: "expenses",
    typeLabel: "Expenses",
  },
  staffExpenses: {
    label: "Staff Expenses",
    kind: "array",
    fieldKey: "staffExpenses",
    typeLabel: "Staff Expenses",
  },
  makingCharges: {
    label: "Making Charges",
    kind: "array",
    fieldKey: "makingCharges",
    typeLabel: "Making Charges",
  },
  parcel: {
    label: "Parcel",
    kind: "array",
    fieldKey: "parcel",
    typeLabel: "Parcel",
  },
  cashPurchases: {
    label: "Cash Purchases",
    kind: "array",
    fieldKey: "cashPurchases",
    typeLabel: "Cash Purchases",
  },
  SLR: {
    label: "SLR",
    kind: "array",
    fieldKey: "SLR",
    typeLabel: "SLR",
  },
  SSR: {
    label: "SSR",
    kind: "array",
    fieldKey: "SSR",
    typeLabel: "SSR",
  },
  otherExpenses: {
    label: "Other Expenses",
    kind: "array",
    fieldKey: "otherExpenses",
    typeLabel: "Other Expenses",
  },
  rent: {
    label: "Rent",
    kind: "array",
    fieldKey: "rent",
    typeLabel: "Rent",
  },
  GST: {
    label: "GST",
    kind: "array",
    fieldKey: "GST",
    typeLabel: "GST",
  },
};

const ARRAY_FIELD_KEYS = [
  "expenses",
  "staffExpenses",
  "makingCharges",
  "parcel",
  "cashPurchases",
  "SLR",
  "SSR",
  "otherExpenses",
  "rent",
  "GST",
];

function mapItems(arr, prefix) {
  if (!Array.isArray(arr)) return [];
  return arr.map((item, idx) => ({
    id: item?._id || `${prefix}-${idx}`,
    name: item?.name ?? "",
    Amount: item?.Amount ?? "",
  }));
}

function normalizeInitialOutData(initialData) {
  const base = {
    cashPaymentsOut: {
      cashOut: [],
      bankOut: [],
    },
  };

  for (const key of ARRAY_FIELD_KEYS) {
    base[key] = [];
  }

  if (!initialData) return base;

  const srcPayments = initialData.cashPaymentsOut || {};
  base.cashPaymentsOut.cashOut = mapItems(srcPayments.cashOut, "cashOut");
  base.cashPaymentsOut.bankOut = mapItems(srcPayments.bankOut, "bankOut");

  for (const key of ARRAY_FIELD_KEYS) {
    base[key] = mapItems(initialData[key], key);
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

export default function OutSheetModal({
  isOpen,
  onClose,
  initialData,
  onSave,
}) {
  const [activeTab, setActiveTab] = useState("cashPaymentsOut");
  const [entries, setEntries] = useState(() =>
    normalizeInitialOutData(initialData)
  );

  useEffect(() => {
    if (isOpen) {
      setEntries(normalizeInitialOutData(initialData));
      setActiveTab("cashPaymentsOut");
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

  const currentConfig =
    OUT_TABS_CONFIG[activeTab] || OUT_TABS_CONFIG.cashPaymentsOut;

  const activeRows = useMemo(() => {
    if (currentConfig.kind === "nested") {
      const bucket = entries.cashPaymentsOut || {};
      const flat = [];
      for (const typeKey of currentConfig.types) {
        const list = Array.isArray(bucket[typeKey]) ? bucket[typeKey] : [];
        list.forEach((row, index) => {
          flat.push({
            ...row,
            typeKey,
            index,
          });
        });
      }

      if (flat.length === 0) {
        return [
          {
            id: "cashPaymentsOut-cashOut-placeholder",
            typeKey: "cashOut",
            index: -1,
            name: "",
            Amount: "",
            isPlaceholder: true,
          },
        ];
      }
      return flat;
    }

    const list = Array.isArray(entries[activeTab]) ? entries[activeTab] : [];
    if (list.length === 0) {
      return [
        {
          id: `${activeTab}-placeholder`,
          typeKey: activeTab,
          index: -1,
          name: "",
          Amount: "",
          isPlaceholder: true,
        },
      ];
    }

    return list.map((row, index) => ({
      ...row,
      typeKey: activeTab,
      index,
    }));
  }, [entries, activeTab, currentConfig]);

  const totalPaymentOut = useMemo(() => {
    let sum = 0;

    const cashOutList = entries.cashPaymentsOut?.cashOut || [];
    const bankOutList = entries.cashPaymentsOut?.bankOut || [];
    for (const item of [...cashOutList, ...bankOutList]) {
      const n = Number(item?.Amount);
      if (!Number.isNaN(n)) sum += n;
    }

    for (const key of ARRAY_FIELD_KEYS) {
      const list = entries[key] || [];
      for (const item of list) {
        const n = Number(item?.Amount);
        if (!Number.isNaN(n)) sum += n;
      }
    }

    return sum;
  }, [entries]);

  const handleAddRow = () => {
    if (currentConfig.kind === "nested") {
      setEntries((prev) => {
        const bucket = prev.cashPaymentsOut || {};
        const list = Array.isArray(bucket.cashOut) ? bucket.cashOut : [];
        return {
          ...prev,
          cashPaymentsOut: {
            ...bucket,
            cashOut: [
              ...list,
              {
                id: `cashOut-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: "",
                Amount: "",
              },
            ],
          },
        };
      });
      return;
    }

    setEntries((prev) => {
      const list = Array.isArray(prev[activeTab]) ? prev[activeTab] : [];
      return {
        ...prev,
        [activeTab]: [
          ...list,
          {
            id: `${activeTab}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: "",
            Amount: "",
          },
        ],
      };
    });
  };

  const handleRemoveRow = (row) => {
    if (row.isPlaceholder) return;

    if (currentConfig.kind === "nested") {
      setEntries((prev) => {
        const bucket = prev.cashPaymentsOut || {};
        const list = Array.isArray(bucket[row.typeKey])
          ? [...bucket[row.typeKey]]
          : [];
        list.splice(row.index, 1);
        return {
          ...prev,
          cashPaymentsOut: {
            ...bucket,
            [row.typeKey]: list,
          },
        };
      });
      return;
    }

    setEntries((prev) => {
      const list = Array.isArray(prev[activeTab]) ? [...prev[activeTab]] : [];
      list.splice(row.index, 1);
      return {
        ...prev,
        [activeTab]: list,
      };
    });
  };

  const handleRowChange = (row, field, value) => {
    if (currentConfig.kind === "nested") {
      setEntries((prev) => {
        const bucket = prev.cashPaymentsOut || {};
        const list = Array.isArray(bucket[row.typeKey])
          ? [...bucket[row.typeKey]]
          : [];

        if (row.isPlaceholder) {
          list.push({
            id: `${row.typeKey}-${Date.now()}`,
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
          cashPaymentsOut: {
            ...bucket,
            [row.typeKey]: list,
          },
        };
      });
      return;
    }

    setEntries((prev) => {
      const list = Array.isArray(prev[activeTab]) ? [...prev[activeTab]] : [];
      if (row.isPlaceholder) {
        list.push({
          id: `${activeTab}-${Date.now()}`,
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
        [activeTab]: list,
      };
    });
  };

  const handleTypeChange = (row, nextTypeKey) => {
    if (currentConfig.kind !== "nested") return;

    if (row.isPlaceholder) {
      setEntries((prev) => {
        const bucket = prev.cashPaymentsOut || {};
        const nextList = Array.isArray(bucket[nextTypeKey])
          ? [...bucket[nextTypeKey]]
          : [];
        nextList.push({
          id: `${nextTypeKey}-${Date.now()}`,
          name: row.name,
          Amount: row.Amount,
        });
        return {
          ...prev,
          cashPaymentsOut: {
            ...bucket,
            [nextTypeKey]: nextList,
          },
        };
      });
      return;
    }

    if (row.typeKey === nextTypeKey) return;

    setEntries((prev) => {
      const bucket = prev.cashPaymentsOut || {};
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
        cashPaymentsOut: {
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
      cashPaymentsOut: {
        cashOut: cleanList(entries.cashPaymentsOut?.cashOut),
        bankOut: cleanList(entries.cashPaymentsOut?.bankOut),
      },
    };

    for (const key of ARRAY_FIELD_KEYS) {
      formattedPayload[key] = cleanList(entries[key]);
    }

    onSave?.(formattedPayload);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-out-modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Header: Payment Out {Value} */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-8">
          <div className="w-8 shrink-0" aria-hidden="true" />

          <h2
            id="payment-out-modal-title"
            className="text-center text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
          >
            Payment Out{" "}
            <span className="text-rose-600">{formatINR(totalPaymentOut)}</span>
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Payment Out modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        {/* Main Content: Left Tab Rail + Right Rows */}
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 sm:p-6 md:flex-row md:items-start md:gap-6">
          {/* Left Side Tabs: All OutSheet fields */}
          <div className="flex w-full shrink-0 flex-row gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 md:max-h-[62dvh] md:w-64 md:flex-col md:gap-2 md:overflow-y-auto md:p-3.5">
            {Object.entries(OUT_TABS_CONFIG).map(([key, cfg]) => {
              const isActive = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`shrink-0 rounded-xl border px-4 py-2.5 text-center text-sm font-semibold transition md:w-full ${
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
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 shadow-2xs transition hover:bg-rose-100 sm:text-sm"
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
                    {currentConfig.kind === "nested" ? (
                      <select
                        aria-label="Type"
                        value={row.typeKey}
                        onChange={(e) => handleTypeChange(row, e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-center text-sm font-medium text-slate-800 shadow-2xs focus:border-slate-900 focus:outline-none"
                      >
                        {currentConfig.types.map((typeKey) => (
                          <option key={typeKey} value={typeKey}>
                            {currentConfig.typeLabels[typeKey] || typeKey}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        readOnly
                        aria-label="Type"
                        value={currentConfig.typeLabel}
                        className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-center text-sm font-medium text-slate-700"
                      />
                    )}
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
            className="w-full rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-rose-700 sm:w-auto"
          >
            Save Out Payments
          </button>
        </div>
      </div>
    </div>
  );
}