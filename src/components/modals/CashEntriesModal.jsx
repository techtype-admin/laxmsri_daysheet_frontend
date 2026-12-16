import { useEffect, useState } from "react";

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

export default function CashEntriesModal({
  isOpen,
  title = "Entries",
  entries = [],
  onClose,
  onSave,
}) {
  const [rows, setRows] = useState([createRow(1)]);

  useEffect(() => {
    if (!isOpen) return;

    if (Array.isArray(entries) && entries.length > 0) {
      setRows(
        entries.map((item, idx) => ({
          id: item.id ?? idx + 1,
          name: item.name ?? "",
          // Keep "" when empty/0 on blank new rows, or show numeric amount when saved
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
    setRows((prev) => {
      const nextId =
        prev.length > 0
          ? Math.max(...prev.map((r) => Number(r.id) || 0)) + 1
          : 1;
      return [...prev, createRow(nextId)];
    });
  };

  const handleRowChange = (id, field, value) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveRow = (id) => {
    setRows((prev) => {
      const filtered = prev.filter((row) => row.id !== id);
      return filtered.length > 0 ? filtered : [createRow(1)];
    });
  };

  const totalAmount = rows.reduce((sum, row) => sum + toNum(row.amount), 0);

  const handleSaveClick = () => {
    const cleanedEntries = rows.map((row, idx) => ({
      id: row.id ?? idx + 1,
      name: typeof row.name === "string" ? row.name.trim() : "",
      amount: toNum(row.amount),
      
    }));

    

    const computedTotal = cleanedEntries.reduce(
      (sum, row) => sum + toNum(row.amount),
      0
    );

    console.log("modal save:", cleanedEntries, computedTotal)

    onSave?.(cleanedEntries, computedTotal);
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 select-none">
      <div className="w-full max-w-2xl overflow-hidden rounded-xs border border-slate-600 bg-[#d5dce2] text-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-400 bg-[#99a3a3] px-4 py-2.5">
          <div>
            <h3 className="text-[14px] font-bold text-slate-900">{title}</h3>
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

        {/* Entries Toolbar */}
        <div className="flex items-center justify-between border-b border-slate-400/70 px-4 py-2.5">
          <span className="text-[12px] font-bold tracking-wide text-slate-800 uppercase">
            ENTRIES ({rows.length})
          </span>
          <button
            type="button"
            onClick={handleAddRow}
            className="rounded-xs border border-slate-500 bg-[#cfd7de] px-2  text-[16px] font-semibold text-slate-900 hover:bg-[#dde4ea]"
          >
            +
          </button>
        </div>

        {/* Column Headers & Rows */}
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
                  onChange={(e) =>
                    handleRowChange(row.id, "name", e.target.value)
                  }
                  className="col-span-7 h-8 border border-slate-500 bg-white px-2.5 text-[13px] text-slate-900 focus:border-blue-700 focus:outline-none"
                />

                <input
                  type="number"
                  step="any"
                  placeholder="0"
                  value={row.amount}
                  onChange={(e) =>
                    handleRowChange(row.id, "amount", e.target.value)
                  }
                  className="col-span-3 h-8 border border-slate-500 bg-white px-2.5 text-right text-[13px] text-slate-900 focus:border-blue-700 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => handleRemoveRow(row.id)}
                  className="col-span-2 flex h-8 items-center justify-center rounded-xs border border-slate-500 bg-[#cfd7de] text-[13px] font-bold text-slate-900 hover:bg-[#dde4ea]"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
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
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveClick}
              className="h-8 w-20 rounded-xs border border-slate-600 bg-[#86a8c2] text-[13px] font-bold text-slate-900 hover:bg-[#323435]"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}