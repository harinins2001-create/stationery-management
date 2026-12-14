
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FileBarChart,
  Download,
  Printer,
  RefreshCw,
  Package,
  ArrowDownToLine,
  ShoppingCart,
  AlertTriangle,
  FileDown,
} from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import api from "../services/api";

const REPORT_TYPES = [
  { value: "stock", labelKey: "reports.stockSummary", icon: Package },
  { value: "movement", labelKey: "reports.stockMovement", icon: ArrowDownToLine },
  { value: "reorder", labelKey: "reports.reorderReport", icon: AlertTriangle },
  { value: "purchase", labelKey: "reports.purchaseOrderReport", icon: ShoppingCart },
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

function Reports() {
  const { t, i18n } = useTranslation();

  const dateLocale = i18n.language === "zh" ? "zh-CN" : "en-GB";

  const formatDate = (value) => {
    if (!value) return "-";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "-"
      : date.toLocaleDateString(dateLocale);
  };

  const getDateValue = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toISOString().slice(0, 10);
  };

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
          t("reports.loadError")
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

      return matchesSearch && filterByDate(order.orderDate);
    });
  }, [orders, search, startDate, endDate]);

  const filteredStock = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return stockRows.filter((item) =>
      !keyword || item.name?.toLowerCase().includes(keyword)
    );
  }, [stockRows, search]);

  const filteredReorder = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return reorderRows.filter((item) =>
      !keyword || item.name?.toLowerCase().includes(keyword)
    );
  }, [reorderRows, search]);

  const currentRows = {
    stock: filteredStock,
    movement: filteredTransactions,
    reorder: filteredReorder,
    purchase: filteredOrders,
  }[reportType];

  const activeReport = REPORT_TYPES.find(
    (report) => report.value === reportType
  );

  const getReportLabel = () => {
    return activeReport ? t(activeReport.labelKey) : t("reports.report");
  };

  const getColumns = () => {
    switch (reportType) {
      case "stock":
        return [
          t("reports.itemName"),
          t("reports.unit"),
          t("reports.openingStock"),
          t("reports.received"),
          t("reports.issued"),
          t("reports.currentBalance"),
          t("reports.reorderLevel"),
        ];

      case "movement":
        return [
          t("reports.date"),
          t("reports.itemName"),
          t("reports.type"),
          t("reports.quantity"),
          t("reports.unit"),
          t("reports.reference"),
          t("reports.issuedToSupplier"),
        ];

      case "reorder":
        return [
          t("reports.itemName"),
          t("reports.unit"),
          t("reports.currentStock"),
          t("reports.reorderLevel"),
          t("reports.shortage"),
          t("reports.status"),
        ];

      case "purchase":
        return [
          t("reports.orderNumber"),
          t("reports.orderDate"),
          t("reports.supplier"),
          t("reports.status"),
          t("reports.totalAmount"),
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
          row.reorderLevel ?? t("reports.notSet"),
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
          t("reports.reorderRequired"),
        ];

      case "purchase": {
        const orderItems = row.items || row.orderItems || [];

        const amount = orderItems.reduce(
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
          amount.toFixed(2),
        ];
      }

      default:
        return [];
    }
  };

  const getFileName = (extension) => {
    const date = new Date().toISOString().slice(0, 10);
    return `stationery-${reportType}-report-${date}.${extension}`;
  };

  // Download selected report as PDF
  const downloadPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text(getReportLabel(), 14, 18);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(t("reports.systemName"), 14, 25);

      doc.setFontSize(9);
      doc.text(
        `${t("reports.generated")}: ${new Date().toLocaleString(dateLocale)}`,
        14,
        32
      );

      doc.text(
        `${t("reports.totalRecords")}: ${currentRows.length}`,
        270,
        32,
        { align: "right" }
      );

      const tableData = currentRows.map((row, index) => [
        index + 1,
        ...getRowValues(row).map((value) => String(value ?? "")),
      ]);

      autoTable(doc, {
        startY: 38,
        head: [[t("reports.number"), ...getColumns()]],
        body: tableData,
        theme: "grid",
        margin: { left: 14, right: 14 },
        styles: {
          font: "helvetica",
          fontSize: 8,
          cellPadding: 3,
          overflow: "linebreak",
          valign: "middle",
        },
        headStyles: {
          fillColor: [37, 99, 235],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
        alternateRowStyles: {
          fillColor: [245, 247, 250],
        },
        didDrawPage: () => {
          const pageHeight = doc.internal.pageSize.getHeight();

          doc.setFontSize(8);
          doc.setTextColor(120);
          doc.text(
            t("reports.generatedFooter"),
            14,
            pageHeight - 8
          );
        },
      });

      doc.save(getFileName("pdf"));
      setError("");
    } catch (err) {
      console.error("PDF download error:", err);
      setError(t("reports.pdfError"));
    }
  };

  // Open A4 print preview
  const handlePrint = () => {
    const columns = getColumns();

    const escapeHTML = (value) =>
      String(value ?? "").replace(/[&<>"']/g, (character) => {
        const entities = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        };

        return entities[character];
      });

    const tableHeaders = columns
      .map((column) => `<th>${escapeHTML(column)}</th>`)
      .join("");

    const tableRows = currentRows
      .map((row, index) => {
        const values = getRowValues(row);

        return `
          <tr>
            <td>${index + 1}</td>
            ${values
              .map((value) => `<td>${escapeHTML(value)}</td>`)
              .join("")}
          </tr>
        `;
      })
      .join("");

    const printWindow = window.open(
      "",
      "_blank",
      "width=1100,height=750"
    );

    if (!printWindow) {
      setError(t("reports.popupError"));
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${escapeHTML(getReportLabel())}</title>

          <style>
            * {
              box-sizing: border-box;
            }

            body {
              font-family: Arial, sans-serif;
              color: #1e293b;
              margin: 0;
              padding: 15px;
            }

            h1 {
              font-size: 22px;
              margin-bottom: 5px;
            }

            .subtitle {
              color: #64748b;
              font-size: 12px;
              margin-bottom: 18px;
            }

            .report-info {
              display: flex;
              justify-content: space-between;
              margin-bottom: 15px;
              font-size: 11px;
            }

            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 10px;
            }

            th, td {
              border: 1px solid #cbd5e1;
              padding: 7px;
              text-align: left;
              overflow-wrap: anywhere;
            }

            th {
              background: #eaf0f8;
              font-weight: bold;
            }

            tbody tr:nth-child(even) {
              background: #f8fafc;
            }

            .footer {
              margin-top: 18px;
              font-size: 10px;
              color: #64748b;
            }

            @page {
              size: A4 landscape;
              margin: 12mm;
            }

            @media print {
              body {
                padding: 0;
              }

              thead {
                display: table-header-group;
              }

              tr {
                page-break-inside: avoid;
              }
            }
          </style>
        </head>

        <body>
          <h1>${escapeHTML(getReportLabel())}</h1>

          <p class="subtitle">
            ${escapeHTML(t("reports.systemName"))}
          </p>

          <div class="report-info">
            <span>
              ${escapeHTML(t("reports.generated"))}: ${escapeHTML(
                new Date().toLocaleString(dateLocale)
              )}
            </span>

            <span>
              ${escapeHTML(t("reports.totalRecords"))}: ${currentRows.length}
            </span>
          </div>

          <table>
            <thead>
              <tr>
                <th>${escapeHTML(t("reports.number"))}</th>
                ${tableHeaders}
              </tr>
            </thead>

            <tbody>
              ${tableRows}
            </tbody>
          </table>

          <div class="footer">
            ${escapeHTML(t("reports.generatedFooter"))}
          </div>

          <script>
            window.onload = function () {
              window.focus();
              window.print();
            };
          </script>
        </body>
      </html>
    `);

    printWindow.document.close();
    setError("");
  };

  const exportCSV = () => {
    const columns = getColumns();

    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csvContent = [
      [t("reports.number"), ...columns].map(escapeCSV).join(","),
      ...currentRows.map((row, index) =>
        [index + 1, ...getRowValues(row)]
          .map(escapeCSV)
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob(
      ["\uFEFF" + csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = getFileName("csv");
    link.click();

    URL.revokeObjectURL(url);
  };

  const summaryCards = [
    {
      title: t("reports.activeItems"),
      value: stockRows.length,
      icon: Package,
      color: "blue",
    },
    {
      title: t("reports.stockTransactions"),
      value: transactions.length,
      icon: ArrowDownToLine,
      color: "green",
    },
    {
      title: t("reports.reorderAlerts"),
      value: reorderRows.length,
      icon: AlertTriangle,
      color: "orange",
    },
    {
      title: t("reports.purchaseOrders"),
      value: orders.length,
      icon: ShoppingCart,
      color: "purple",
    },
  ];

  return (
    <div className="w-full space-y-6 px-2 pb-8 sm:px-4">

      {/* Page Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div />

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            onClick={() => fetchReportsData(true)}
            disabled={loading || refreshing}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            {t("reports.refresh")}
          </button>

          <button
            onClick={handlePrint}
            disabled={loading || currentRows.length === 0}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Printer size={16} />
            {t("reports.printPreview")}
          </button>

          <button
            onClick={downloadPDF}
            disabled={loading || currentRows.length === 0}
            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            <FileDown size={16} />
            {t("reports.downloadPDF")}
          </button>

          <button
            onClick={exportCSV}
            disabled={loading || currentRows.length === 0}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Download size={16} />
            {t("reports.exportCSV")}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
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
            {t("reports.selectReport")}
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
                  {t(report.labelKey)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500">
              {t("reports.searchHere")}
            </label>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("reports.searchPlaceholder")}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {(reportType === "movement" || reportType === "purchase") && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-500">
                  {t("reports.fromDate")}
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
                  {t("reports.toDate")}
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
              {getReportLabel()}
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              {t("reports.recordsFound", { count: currentRows.length })}
            </p>
          </div>

          <span className="text-xs text-slate-400">
            {t("reports.systemName")}
          </span>
        </div>

        {error && (
          <div className="m-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            {t("reports.loading")}
          </div>
        ) : currentRows.length === 0 ? (
          <div className="p-12 text-center">
            <FileBarChart
              size={36}
              className="mx-auto text-slate-300"
            />

            <p className="mt-3 font-medium text-slate-600">
              {t("reports.noRecords")}
            </p>

            <p className="mt-1 text-sm text-slate-400">
              {t("reports.noRecordsDescription")}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-5 py-4 text-xs font-semibold uppercase text-slate-500">
                    {t("reports.number")}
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
                        ) : value === t("reports.reorderRequired") ? (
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
            {t("reports.showingRecords", { count: currentRows.length })}
          </div>
        )}
      </div>

      {/* Footer Information */}
      <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
        {t("reports.footerDescription")}
      </div>
    </div>
  );
}

export default Reports;
