const toNum = (val) => {
  if (val === "" || val === null || val === undefined) return 0;
  if (typeof val === "object" && val !== null && "total" in val) {
    const parsedTotal = Number(val.total);
    return Number.isFinite(parsedTotal) ? parsedTotal : 0;
  }
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
};

const getOnlineTotal = (onlinePayments) => {
  if (!onlinePayments || typeof onlinePayments !== "object") return 0;
  return Object.values(onlinePayments).reduce(
    (sum, staff) => sum + toNum(staff?.netTotal),
    0
  );
};

const getExpenseTotal = (expense) => {
  if (!expense || typeof expense !== "object") return 0;
  return (
    toNum(expense.generalExp) +
    toNum(expense.parcelExp) +
    toNum(expense.gst) +
    toNum(expense.rent) +
    toNum(expense.employeeExp) +
    toNum(expense.otherExp)
  );
};

const getCashOutTotal = (cashPaymentsOut) => {
  if (!cashPaymentsOut || typeof cashPaymentsOut !== "object") return 0;
  return (
    toNum(cashPaymentsOut.cash) +
    toNum(cashPaymentsOut.bank) +
    toNum(cashPaymentsOut.making) +
    toNum(cashPaymentsOut.cashPurchase)
  );
};

export default function Table({
  data = [],
  onSelectSheet,
  activeLabel = "Current Month",
}) {
  const rows = Array.isArray(data) ? data : [];

  return (
    <div className="w-full overflow-x-auto border-t border-slate-600 bg-[#d5dce2] text-slate-900">
      <div className="flex items-center justify-between border-b border-slate-400 bg-[#b8cad8] px-4 py-2">
        <span className="text-[13px] font-bold text-slate-900">
          DaySheet Records ({activeLabel})
        </span>
        <span className="text-[12px] font-semibold text-slate-800">
          {rows.length} {rows.length === 1 ? "record" : "records"}
        </span>
      </div>

      <table className="w-full min-w-[1050px] border-collapse text-left text-[12px]">
        <thead>
          <tr className="border-b border-slate-500 bg-[#86a8c2] font-bold text-slate-900">
            <th className="border-r border-slate-400/70 px-3 py-2">Date</th>
            <th className="border-r border-slate-400/70 px-3 py-2 text-right">
              Cash In
            </th>
            <th className="border-r border-slate-400/70 px-3 py-2 text-right">
              Bank In
            </th>
            <th className="border-r border-slate-400/70 px-3 py-2 text-right">
              Wholesale (Cash/Bank)
            </th>
            <th className="border-r border-slate-400/70 px-3 py-2 text-right">
              Retail (Cash/Bank)
            </th>
            <th className="border-r border-slate-400/70 px-3 py-2 text-right">
              Credit
            </th>
            <th className="border-r border-slate-400/70 px-3 py-2 text-right">
              Goods Return
            </th>
            <th className="border-r border-slate-400/70 px-3 py-2 text-right">
              Cash Out Total
            </th>
            <th className="border-r border-slate-400/70 px-3 py-2 text-right">
              Expense Total
            </th>
            <th className="border-r border-slate-400/70 px-3 py-2 text-right">
              Online Total
            </th>
            <th className="px-3 py-2 text-right">Available Cash</th>
          </tr>
        </thead>

        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={11}
                className="px-4 py-5 text-center text-[13px] font-medium text-slate-700"
              >
                No DaySheet records found for {activeLabel}.
              </td>
            </tr>
          ) : (
            rows.map((sheet, idx) => {
              const cashIn = toNum(sheet?.cashPaymentsIn?.cash);
              const bankIn = toNum(sheet?.cashPaymentsIn?.bank);
              const wholesaleTotal =
                toNum(sheet?.wholeSaleSales?.cash) +
                toNum(sheet?.wholeSaleSales?.bank);
              const retailTotal =
                toNum(sheet?.retailSales?.cash) +
                toNum(sheet?.retailSales?.bank);
              const creditTotal = toNum(sheet?.creditSales?.cash);
              const goodsReturnTotal = toNum(sheet?.goodsReturn?.cash);
              const cashOutTotal = getCashOutTotal(sheet?.cashPaymentsOut);
              const expenseTotal = getExpenseTotal(sheet?.expense);
              const onlineTotal = getOnlineTotal(sheet?.onlinePayments);
              const availCash =
                sheet?.denomination?.grandTotal !== undefined &&
                sheet?.denomination?.grandTotal !== null &&
                Array.isArray(sheet?.denomination?.breakdown) &&
                sheet.denomination.breakdown.length > 0
                  ? toNum(sheet.denomination.grandTotal)
                  : toNum(sheet?.availableCash);

              return (
                <tr
                  key={sheet._id || sheet.sheetDate || idx}
                  onClick={() => onSelectSheet?.(sheet)}
                  className="cursor-pointer border-b border-slate-300 bg-white transition hover:bg-sky-100/80 even:bg-slate-50"
                >
                  <td className="border-r border-slate-300 px-3 py-1.5 font-semibold text-slate-900">
                    {sheet.sheetDate || sheet.fromDate || "-"}
                  </td>
                  <td className="border-r border-slate-300 px-3 py-1.5 text-right">
                    {cashIn.toLocaleString("en-IN")}
                  </td>
                  <td className="border-r border-slate-300 px-3 py-1.5 text-right">
                    {bankIn.toLocaleString("en-IN")}
                  </td>
                  <td className="border-r border-slate-300 px-3 py-1.5 text-right">
                    {wholesaleTotal.toLocaleString("en-IN")}
                  </td>
                  <td className="border-r border-slate-300 px-3 py-1.5 text-right">
                    {retailTotal.toLocaleString("en-IN")}
                  </td>
                  <td className="border-r border-slate-300 px-3 py-1.5 text-right">
                    {creditTotal.toLocaleString("en-IN")}
                  </td>
                  <td className="border-r border-slate-300 px-3 py-1.5 text-right">
                    {goodsReturnTotal.toLocaleString("en-IN")}
                  </td>
                  <td className="border-r border-slate-300 px-3 py-1.5 text-right">
                    {cashOutTotal.toLocaleString("en-IN")}
                  </td>
                  <td className="border-r border-slate-300 px-3 py-1.5 text-right">
                    {expenseTotal.toLocaleString("en-IN")}
                  </td>
                  <td className="border-r border-slate-300 px-3 py-1.5 text-right">
                    {onlineTotal.toLocaleString("en-IN")}
                  </td>
                  <td className="px-3 py-1.5 text-right font-bold text-slate-900">
                    {availCash.toLocaleString("en-IN")}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}