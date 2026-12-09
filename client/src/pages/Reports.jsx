
import { useEffect, useMemo, useState } from "react";
import {
  FileBarChart,
  Download,
  Printer,
  RefreshCw,
  Search,
  Package,
  ArrowDownToLine,
  ShoppingCart,
  AlertTriangle,
} from "lucide-react";
import api from "../services/api";

const REPORT_TYPES = [
  { value: "stock", label: "Stock Summary", icon: Package },
  { value: "movement", label: "Stock Movement", icon: ArrowDownToLine },
  { value: "reorder", label: "Reorder Report", icon: AlertTriangle },
  { value: "purchase", label: "Purchase Order Report", icon: ShoppingCart },
];

const getBalance = (item) => {
  if (item.balance !== undefined) return Number(item.balance || 0);
  if (item.currentBalance !== undefined) {
    return Number(item.currentBalance || 0);
  }

  return (
    Number(item.openingStock || 0) +
    Number(item.receivedIn || 0) -
    Number(item.issuedOut || 0)
  );
};

const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString("en-GB");
};

const getDateValue = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 10);
};

const currency = (value) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function Reports() {
  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [orders, setOrders] = useState([]);

  const [reportType, setReportType] = useState("stock");
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchReportsData = async (refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      const [itemResponse, stockResponse, orderResponse] =
        await Promise.all([
          api.get("/api/items"),
          api.get("/api/stock-register"),
          api.get("/api/purchase-orders"),
        ]);

      const itemData = Array.isArray(itemResponse.data)
        ? itemResponse.data
        : itemResponse.data.items || [];

      const stockData = stockResponse.data || {};

      const orderData = Array.isArray(orderResponse.data)
        ? orderResponse.data
        : orderResponse.data.orders || [];

      setItems(itemData);
      setTransactions(stockData.transactions || []);
      setOrders(orderData);
    } catch (err) {
      console.error("Reports loading error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load report data. Please try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchReportsData();
  }, []);

  const stockRows = useMemo(() => {
    return items
      .filter(
        (item) => item.isActive !== false && item.isDeleted !== true
      )
      .map((item) => ({
        ...item,
        calculatedBalance: getBalance(item),
      }));
  }, [items]);

  const reorderRows = stockRows.filter(
    (item) =>
      item.reorderLevel !== null &&
      item.reorderLevel !== undefined &&
      item.reorderLevel !== "" &&
      item.calculatedBalance <= Number(item.reorderLevel)
  );

  const filterByDate = (dateValue) => {
    const date = getDateValue(dateValue);

    if (startDate && date && date < startDate) return false;
    if (endDate && date && date > endDate) return false;

    if (startDate && !date) return false;
    if (endDate && !date) return false;

    return true;
  };

  const filteredTransactions = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return transactions.filter((transaction) => {
      const matchesSearch =
        !keyword ||
        [
          transaction.itemName,
          transaction.transactionType,
          transaction.referenceNumber,
          transaction.referenceType,
          transaction.issuedTo,
          transaction.supplierName,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(keyword)
          );

      return (
        matchesSearch &&
        filterByDate(transaction.transactionDate)
      );
    });
  }, [transactions, search, startDate, endDate]);

  const filteredOrders = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        !keyword ||
        [
          order.orderNumber,
          order.supplierName,
          order.status,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(keyword)
          );

      return (
        matchesSearch &&
        filterByDate(order.orderDate)
      );
    });
  }, [orders, search, startDate, endDate]);

  const filteredStock = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return stockRows.filter((item) =>
      !keyword ||
      item.name?.toLowerCase().includes(keyword)
    );
  }, [stockRows, search]);

  const filteredReorder = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return reorderRows.filter((item) =>
      !keyword ||
      item.name?.toLowerCase().includes(keyword)
    );
  }, [reorderRows, search]);

  const currentRows = {
    stock: filteredStock,
    movement: filteredTransactions,
    reorder: filteredReorder,
    purchase: filteredOrders,
  }[reportType];

  const getColumns = () => {
    switch (reportType) {
      case "stock":
        return [
          "Item Name",
          "Unit",
          "Opening Stock",
          "Received",
          "Issued",
          "Current Balance",
          "Reorder Level",
        ];

      case "movement":
        return [
          "Date",
          "Item Name",
          "Type",
          "Quantity",
          "Unit",
          "Reference",
          "Issued To / Supplier",
        ];

      case "reorder":
        return [
          "Item Name",
          "Unit",
          "Current Stock",
          "Reorder Level",
          "Shortage",
          "Status",
        ];

      case "purchase":
        return [
          "Order Number",
          "Order Date",
          "Supplier",
          "Status",
          "Total Amount (LKR)",
        ];

      default:
        return [];
    }
  };

  const getRowValues = (row) => {
    switch (reportType) {
      case "stock":
        return [
          row.name || "",
          row.unit || "",
          row.openingStock || 0,
          row.receivedIn || 0,
          row.issuedOut || 0,
          row.calculatedBalance,
          row.reorderLevel ?? "Not Set",
        ];

      case "movement":
        return [
          formatDate(row.transactionDate),
          row.itemName || "",
          row.transactionType || "",
          row.quantity || 0,
          row.unit || "",
          row.referenceNumber || row.referenceType || "",
          row.issuedTo || row.supplierName || "",
        ];

      case "reorder":
        return [
          row.name || "",
          row.unit || "",
          row.calculatedBalance,
          row.reorderLevel,
          Math.max(
            0,
            Number(row.reorderLevel) - row.calculatedBalance
          ),
          "Reorder Required",
        ];

      case "purchase": {
        const amount = (row.items || []).reduce(
          (total, item) =>
            total +
            Number(item.quantity || item.quantityOrdered || 0) *
              Number(item.unitPrice || 0),
          0
        );

        return [
          row.orderNumber || "",
          formatDate(row.orderDate),
          row.supplierName || "",
          row.status || "",
          amount,
        ];
      }

      default:
        return [];
    }
  };

  const exportCSV = () => {
    const columns = getColumns();

    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csvContent = [
      columns.map(escapeCSV).join(","),
      ...currentRows.map((row) =>
        getRowValues(row).map(escapeCSV).join(",")
      ),
    ].join("\n");

    const blob = new Blob(
      ["\uFEFF" + csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `stationery-${reportType}-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    link.click();
    URL.revokeObjectURL(url);
  };

//   const handlePrint = () => {
//     window.print();
//   };

  const activeReport = REPORT_TYPES.find(
    (report) => report.value === reportType
  );

  return (
    <div className="w-full space-y-6 px-2 pb-8 sm:px-4">

      {/* Page Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          {/* <h2 className="text-lg font-bold text-slate-800">
            Reports & Analytics
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            View, filter and export your stationery management reports.
          </p> */}
        </div>

        <div className="flex flex-wrap gap-2 mt-6">
          <button
            onClick={() => fetchReportsData(true)}
            disabled={loading || refreshing}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>

          {/* <button
            onClick={handlePrint}
            disabled={loading || currentRows.length === 0}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Printer size={16} />
            Print
          </button> */}

          <button
            onClick={exportCSV}
            disabled={loading || currentRows.length === 0}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Active Items",
            value: stockRows.length,
            icon: Package,
            color: "blue",
          },
          {
            title: "Stock Transactions",
            value: transactions.length,
            icon: ArrowDownToLine,
            color: "green",
          },
          {
            title: "Reorder Alerts",
            value: reorderRows.length,
            icon: AlertTriangle,
            color: "orange",
          },
          {
            title: "Purchase Orders",
            value: orders.length,
            icon: ShoppingCart,
            color: "purple",
          },
        ].map((card) => {
          const Icon = card.icon;

          const colors = {
            blue: "bg-blue-50 text-blue-600",
            green: "bg-green-50 text-green-600",
            orange: "bg-orange-50 text-orange-600",
            purple: "bg-purple-50 text-purple-600",
          };

          return (
            <div
              key={card.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {card.title}
                </p>
                <div className={`rounded-lg p-3 ${colors[card.color]}`}>
                  <Icon size={22} />
                </div>
              </div>

              <h3 className="mt-3 text-3xl font-bold text-slate-800">
                {loading ? "..." : card.value}
              </h3>
            </div>
          );
        })}
      </div>

      {/* Report Selection */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <FileBarChart size={20} className="text-blue-600" />
          <h3 className="font-bold text-slate-800">
            Select Report
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {REPORT_TYPES.map((report) => {
            const Icon = report.icon;
            const selected = reportType === report.value;

            return (
              <button
                key={report.value}
                onClick={() => {
                  setReportType(report.value);
                  setSearch("");
                  setStartDate("");
                  setEndDate("");
                }}
                className={`flex items-center gap-3 rounded-lg border p-4 text-left transition ${
                  selected
                    ? "border-blue-500 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-slate-50"
                }`}
              >
                <Icon size={21} />
                <span className="text-sm font-semibold">
                  {report.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="relative">
            <label className="mb-1.5 block text-xs font-medium text-slate-500">
                  Search here
            </label>
            {/* <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            /> */}
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search report..."
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {(reportType === "movement" || reportType === "purchase") && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-500">
                  From Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-500">
                  To Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Report Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-bold text-slate-800">
              {activeReport?.label}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {currentRows.length} records found
            </p>
          </div>

          <span className="text-xs text-slate-400">
            Stationery Management System
          </span>
        </div>

        {error && (
          <div className="m-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading report data...
          </div>
        ) : currentRows.length === 0 ? (
          <div className="p-12 text-center">
            <FileBarChart
              size={36}
              className="mx-auto text-slate-300"
            />
            <p className="mt-3 font-medium text-slate-600">
              No records found
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Try changing your search or date filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-5 py-4 text-xs font-semibold uppercase text-slate-500">
                    No.
                  </th>

                  {getColumns().map((column) => (
                    <th
                      key={column}
                      className="px-5 py-4 text-xs font-semibold uppercase text-slate-500"
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {currentRows.map((row, index) => (
                  <tr
                    key={row.id || row.itemId || index}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-5 py-4 text-slate-500">
                      {index + 1}
                    </td>

                    {getRowValues(row).map((value, valueIndex) => (
                      <td
                        key={valueIndex}
                        className="whitespace-nowrap px-5 py-4 text-slate-700"
                      >
                        {value === "IN" ? (
                          <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
                            IN
                          </span>
                        ) : value === "OUT" ? (
                          <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700">
                            OUT
                          </span>
                        ) : value === "Reorder Required" ? (
                          <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                            {value}
                          </span>
                        ) : (
                          value
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && currentRows.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500">
            Showing {currentRows.length} records
          </div>
        )}
      </div>

      {/* Footer Information */}
      <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
        Reports are generated from the current inventory, stock transaction
        and purchase order records stored in your system. Export CSV to open
        the selected report in Microsoft Excel.
      </div>

    </div>
  );
}

export default Reports;
