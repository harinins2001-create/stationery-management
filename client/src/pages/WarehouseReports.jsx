
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Download,
  Search,
  FileText,
  Printer,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import api from "../services/api";

const WarehouseReports = () => {
  const { t, i18n } = useTranslation();

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const locale =
    i18n.language?.startsWith("zh") ? "zh-CN" : "en-US";

  const formatNumber = (value) =>
    Number(value || 0).toLocaleString(locale);

  const formatDateTime = (date) =>
    date.toLocaleString(locale);

  const generateReport = async () => {
    if (!startDate || !endDate) {
      setError(t("warehouseReports.selectBothDates"));
      return;
    }

    if (startDate > endDate) {
      setError(t("warehouseReports.invalidDateRange"));
      return;
    }

    try {
      setLoading(true);
      setError("");
      setGenerated(false);

      const response = await api.get("/api/warehouse/reports", {
        params: { startDate, endDate },
      });

      const data = response.data;
      const rows = Array.isArray(data)
        ? data
        : data.report || data.rows || data.items || [];

      setReport(rows);
      setCurrentPage(1);
      setGenerated(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("warehouseReports.generateError")
      );
    } finally {
      setLoading(false);
    }
  };

  // Pagination calculations
  const totalPages = Math.max(
    1,
    Math.ceil(report.length / itemsPerPage)
  );

  const paginatedReport = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;

    return report.slice(
      startIndex,
      startIndex + itemsPerPage
    );
  }, [report, currentPage, itemsPerPage]);

  const firstItem =
    report.length === 0
      ? 0
      : (currentPage - 1) * itemsPerPage + 1;

  const lastItem = Math.min(
    currentPage * itemsPerPage,
    report.length
  );

  // Reset page when page size changes
  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage]);

  // Keep page valid if the number of records changes
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const getPageNumbers = () => {
    const pages = [];
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + 4);

    for (let page = start; page <= end; page++) {
      pages.push(page);
    }

    return pages;
  };

  const getReportRows = () =>
    report.map((item) => [
      item.itemCode || "",
      item.itemName ?? item.name ?? "",
      Number(item.openingStock || 0),
      Number(item.stockReceived || 0),
      Number(item.stockIssued || 0),
      Number(item.closingStock || 0),
    ]);

  const getTotals = () => {
    return report.reduce(
      (totals, item) => ({
        opening: totals.opening + Number(item.openingStock || 0),
        received: totals.received + Number(item.stockReceived || 0),
        issued: totals.issued + Number(item.stockIssued || 0),
        closing: totals.closing + Number(item.closingStock || 0),
      }),
      { opening: 0, received: 0, issued: 0, closing: 0 }
    );
  };

  // CSV Export
  const exportCSV = () => {
    if (report.length === 0) return;

    const totals = getTotals();

    const headers = [
      t("warehouseReports.itemCode"),
      t("warehouseReports.itemName"),
      t("warehouseReports.openingStock"),
      t("warehouseReports.stockReceived"),
      t("warehouseReports.stockIssued"),
      t("warehouseReports.closingStock"),
    ];

    const rows = getReportRows();

    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csvContent = [
      [t("warehouseReports.reportTitle")],
      [
        `${t("warehouseReports.reportPeriod")}: ${startDate} ${t("warehouseReports.to")} ${endDate}`,
      ],
      [
        `${t("warehouseReports.generatedOn")}: ${formatDateTime(new Date())}`,
      ],
      [
        `${t("warehouseReports.totalItems")}: ${report.length}`,
      ],
      [],
      headers,
      ...rows,
      [],
      [
        t("warehouseReports.total"),
        "",
        totals.opening,
        totals.received,
        totals.issued,
        totals.closing,
      ],
    ]
      .map((row) => row.map(escapeCSV).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `warehouse-stock-report-${startDate}-to-${endDate}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  // PDF Download
  const downloadPDF = () => {
    if (report.length === 0) return;

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    const totals = getTotals();

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text(t("warehouseReports.reportTitle").toUpperCase(), 14, 18);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);

    doc.text(
      `${t("warehouseReports.reportPeriod")}: ${startDate} ${t("warehouseReports.to")} ${endDate}`,
      14,
      26
    );

    doc.text(
      `${t("warehouseReports.generatedOn")}: ${formatDateTime(new Date())}`,
      14,
      32
    );

    doc.text(
      `${t("warehouseReports.totalItems")}: ${report.length}`,
      14,
      38
    );

    autoTable(doc, {
      startY: 45,
      head: [[
        t("warehouseReports.itemCode"),
        t("warehouseReports.itemName"),
        t("warehouseReports.openingStock"),
        t("warehouseReports.stockReceived"),
        t("warehouseReports.stockIssued"),
        t("warehouseReports.closingStock"),
      ]],
      body: [
        ...getReportRows(),
        [
          t("warehouseReports.total"),
          "",
          totals.opening,
          totals.received,
          totals.issued,
          totals.closing,
        ],
      ],
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 9,
        cellPadding: 4,
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: [31, 78, 121],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: [240, 245, 250],
      },
      columnStyles: {
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
        5: { halign: "right" },
      },
      didParseCell: (data) => {
        if (
          data.row.index === report.length &&
          data.section === "body"
        ) {
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.fillColor = [220, 230, 241];
        }
      },
      margin: { left: 14, right: 14 },
    });

    const pageCount = doc.internal.getNumberOfPages();

    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      doc.text(
        `${t("warehouseReports.reportTitle")} | ${t("warehouseReports.page")} ${page} ${t("warehouseReports.of")} ${pageCount}`,
        pageWidth / 2,
        pageHeight - 8,
        { align: "center" }
      );
    }

    doc.save(`warehouse-stock-report-${startDate}-to-${endDate}.pdf`);
  };

  // Print Preview
  const printPreview = () => {
    if (report.length === 0) return;

    const totals = getTotals();

    const escapeHtml = (value) =>
      String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char]);

    const tableRows = report
      .map(
        (item) => `
          <tr>
            <td>${escapeHtml(item.itemCode)}</td>
            <td>${escapeHtml(item.itemName ?? item.name)}</td>
            <td class="number">${formatNumber(item.openingStock)}</td>
            <td class="number">${formatNumber(item.stockReceived)}</td>
            <td class="number">${formatNumber(item.stockIssued)}</td>
            <td class="number">${formatNumber(item.closingStock)}</td>
          </tr>
        `
      )
      .join("");

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      alert(t("warehouseReports.allowPopups"));
      return;
    }

    const labels = {
      title: t("warehouseReports.reportTitle"),
      period: t("warehouseReports.reportPeriod"),
      generatedOn: t("warehouseReports.generatedOn"),
      totalItems: t("warehouseReports.totalItems"),
      openingTotal: t("warehouseReports.totalOpeningStock"),
      receivedTotal: t("warehouseReports.totalStockReceived"),
      issuedTotal: t("warehouseReports.totalStockIssued"),
      closingTotal: t("warehouseReports.totalClosingStock"),
      itemCode: t("warehouseReports.itemCode"),
      itemName: t("warehouseReports.itemName"),
      opening: t("warehouseReports.openingStock"),
      received: t("warehouseReports.stockReceived"),
      issued: t("warehouseReports.stockIssued"),
      closing: t("warehouseReports.closingStock"),
      total: t("warehouseReports.total"),
      footer: t("warehouseReports.printFooter"),
    };

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8" />
          <title>${escapeHtml(labels.title)}</title>
          <style>
            * {
              box-sizing: border-box;
            }

            body {
              font-family: Arial, sans-serif;
              color: #263445;
              margin: 25px;
            }

            .header {
              border-bottom: 3px solid #1f4e79;
              padding-bottom: 15px;
              margin-bottom: 20px;
            }

            h1 {
              color: #1f4e79;
              font-size: 22px;
              margin: 0 0 10px;
            }

            .details {
              color: #555;
              font-size: 12px;
              line-height: 1.8;
            }

            .summary {
              display: flex;
              gap: 15px;
              margin-bottom: 20px;
            }

            .summary-box {
              border: 1px solid #d6dee8;
              padding: 12px;
              flex: 1;
              border-radius: 5px;
            }

            .summary-box span {
              display: block;
              color: #64748b;
              font-size: 11px;
              margin-bottom: 5px;
            }

            .summary-box strong {
              font-size: 17px;
              color: #1f4e79;
            }

            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 11px;
            }

            th {
              background: #1f4e79;
              color: white;
              padding: 10px 8px;
              text-align: left;
            }

            td {
              padding: 8px;
              border: 1px solid #dce3eb;
            }

            tbody tr:nth-child(even) {
              background: #f1f5f9;
            }

            .number {
              text-align: right;
            }

            tfoot td {
              font-weight: bold;
              background: #dce6f1;
            }

            .footer {
              margin-top: 20px;
              padding-top: 10px;
              border-top: 1px solid #ddd;
              color: #777;
              font-size: 10px;
              text-align: center;
            }

            @page {
              size: A4 landscape;
              margin: 12mm;
            }

            @media print {
              body {
                margin: 0;
              }

              tr {
                page-break-inside: avoid;
              }
            }
          </style>
        </head>

        <body>
          <div class="header">
            <h1>${escapeHtml(labels.title)}</h1>
            <div class="details">
              <strong>${escapeHtml(labels.period)}:</strong>
              ${escapeHtml(startDate)} ${escapeHtml(t("warehouseReports.to"))} ${escapeHtml(endDate)}
              <br />
              <strong>${escapeHtml(labels.generatedOn)}:</strong>
              ${escapeHtml(formatDateTime(new Date()))}
              <br />
              <strong>${escapeHtml(labels.totalItems)}:</strong> ${report.length}
            </div>
          </div>

          <div class="summary">
            <div class="summary-box">
              <span>${escapeHtml(labels.openingTotal)}</span>
              <strong>${formatNumber(totals.opening)}</strong>
            </div>
            <div class="summary-box">
              <span>${escapeHtml(labels.receivedTotal)}</span>
              <strong>${formatNumber(totals.received)}</strong>
            </div>
            <div class="summary-box">
              <span>${escapeHtml(labels.issuedTotal)}</span>
              <strong>${formatNumber(totals.issued)}</strong>
            </div>
            <div class="summary-box">
              <span>${escapeHtml(labels.closingTotal)}</span>
              <strong>${formatNumber(totals.closing)}</strong>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>${escapeHtml(labels.itemCode)}</th>
                <th>${escapeHtml(labels.itemName)}</th>
                <th class="number">${escapeHtml(labels.opening)}</th>
                <th class="number">${escapeHtml(labels.received)}</th>
                <th class="number">${escapeHtml(labels.issued)}</th>
                <th class="number">${escapeHtml(labels.closing)}</th>
              </tr>
            </thead>

            <tbody>
              ${tableRows}
            </tbody>

            <tfoot>
              <tr>
                <td>${escapeHtml(labels.total)}</td>
                <td></td>
                <td class="number">${formatNumber(totals.opening)}</td>
                <td class="number">${formatNumber(totals.received)}</td>
                <td class="number">${formatNumber(totals.issued)}</td>
                <td class="number">${formatNumber(totals.closing)}</td>
              </tr>
            </tfoot>
          </table>

          <div class="footer">
            ${escapeHtml(labels.footer)}
          </div>

          <script>
            window.onload = function () {
              setTimeout(function () {
                window.print();
              }, 300);
            };
          <\/script>
        </body>
      </html>
    `);

    printWindow.document.close();
  };

  const totals = getTotals();

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div>
        
      </div>

      {/* Report Period */}
      <div className="bg-white rounded-xl shadow-sm border p-5">
        <h2 className="font-semibold text-gray-700 mb-4">
          {t("warehouseReports.selectPeriod")}
        </h2>

        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              {t("warehouseReports.startDate")}
            </label>

            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border rounded-lg px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              {t("warehouseReports.endDate")}
            </label>

            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border rounded-lg px-3 py-2"
            />
          </div>

          <button
            onClick={generateReport}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
          >
            <Search size={18} />
            {loading
              ? t("warehouseReports.generating")
              : t("warehouseReports.generateReport")}
          </button>
        </div>

        {error && (
          <p className="text-red-600 text-sm mt-3">
            {error}
          </p>
        )}
      </div>

      {/* Generated Report */}
      {generated && (
        <div className="bg-white rounded-xl shadow-sm border">

          <div className="p-5 flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                <FileText size={19} />
                {t("warehouseReports.stockMovementReport")}
              </h2>

              <p className="text-sm text-gray-500 mt-1">
                {startDate} {t("warehouseReports.to")} {endDate}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={exportCSV}
                disabled={report.length === 0}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
              >
                <FileSpreadsheet size={18} />
                {t("warehouseReports.exportCSV")}
              </button>

              <button
                onClick={downloadPDF}
                disabled={report.length === 0}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
              >
                <Download size={18} />
                {t("warehouseReports.downloadPDF")}
              </button>

              <button
                onClick={printPreview}
                disabled={report.length === 0}
                className="bg-gray-700 hover:bg-gray-800 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
              >
                <Printer size={18} />
                {t("warehouseReports.printPreview")}
              </button>
            </div>
          </div>

          {/* Report Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-100 text-gray-700">
                <tr>
                  <th className="px-4 py-3">
                    {t("warehouseReports.itemCode")}
                  </th>

                  <th className="px-4 py-3">
                    {t("warehouseReports.itemName")}
                  </th>

                  <th className="px-4 py-3 text-right">
                    {t("warehouseReports.openingStock")}
                  </th>

                  <th className="px-4 py-3 text-right">
                    {t("warehouseReports.stockReceived")}
                  </th>

                  <th className="px-4 py-3 text-right">
                    {t("warehouseReports.stockIssued")}
                  </th>

                  <th className="px-4 py-3 text-right">
                    {t("warehouseReports.closingStock")}
                  </th>
                </tr>
              </thead>

              <tbody>
                {report.length === 0 ? (
                  <tr>
                    <td
                      colSpan="6"
                      className="text-center py-8 text-gray-500"
                    >
                      {t("warehouseReports.noItems")}
                    </td>
                  </tr>
                ) : (
                  paginatedReport.map((item, index) => (
                    <tr
                      key={item.itemCode || index}
                      className="border-t hover:bg-gray-50"
                    >
                      <td className="px-4 py-3">
                        {item.itemCode}
                      </td>

                      <td className="px-4 py-3">
                        {item.itemName ?? item.name}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {formatNumber(item.openingStock)}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {formatNumber(item.stockReceived)}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {formatNumber(item.stockIssued)}
                      </td>

                      <td className="px-4 py-3 text-right font-semibold">
                        {formatNumber(item.closingStock)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

              {report.length > 0 && (
                <tfoot className="bg-gray-100 font-semibold border-t">
                  <tr>
                    <td className="px-4 py-3">
                      {t("warehouseReports.total")}
                    </td>

                    <td></td>

                    <td className="px-4 py-3 text-right">
                      {formatNumber(totals.opening)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      {formatNumber(totals.received)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      {formatNumber(totals.issued)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      {formatNumber(totals.closing)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Pagination */}
          {report.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 border-t">

              <div className="flex items-center gap-2 text-sm text-gray-600">
                <span>
                  {t("warehouseReports.rowsPerPage")}
                </span>

                <select
                  value={itemsPerPage}
                  onChange={(e) =>
                    setItemsPerPage(Number(e.target.value))
                  }
                  className="border rounded-lg px-2 py-1"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              <div className="text-sm text-gray-600">
                {t("warehouseReports.showing", {
                  firstItem,
                  lastItem,
                  totalItems: report.length,
                })}
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() =>
                    setCurrentPage((page) =>
                      Math.max(1, page - 1)
                    )
                  }
                  disabled={currentPage === 1}
                  className="p-2 border rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label={t("warehouseReports.previousPage")}
                  title={t("warehouseReports.previousPage")}
                >
                  <ChevronLeft size={16} />
                </button>

                {getPageNumbers().map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`min-w-9 px-3 py-2 border rounded-lg text-sm ${
                      currentPage === page
                        ? "bg-blue-600 text-white border-blue-600"
                        : "hover:bg-gray-50"
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  onClick={() =>
                    setCurrentPage((page) =>
                      Math.min(totalPages, page + 1)
                    )
                  }
                  disabled={currentPage === totalPages}
                  className="p-2 border rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label={t("warehouseReports.nextPage")}
                  title={t("warehouseReports.nextPage")}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}

          <div className="p-4 border-t text-sm text-gray-500">
            {t("warehouseReports.totalItems")}: {report.length}
          </div>
        </div>
      )}
    </div>
  );
};

export default WarehouseReports;
