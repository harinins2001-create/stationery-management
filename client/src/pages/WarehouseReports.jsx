
import React, { useEffect, useMemo, useState } from "react";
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
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const formatNumber = (value) =>
    Number(value || 0).toLocaleString("en-US");

  const generateReport = async () => {
    if (!startDate || !endDate) {
      setError("Please select both start date and end date.");
      return;
    }

    if (startDate > endDate) {
      setError("Start date cannot be later than end date.");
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
          "Failed to generate warehouse report."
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
    return report.slice(startIndex, startIndex + itemsPerPage);
  }, [report, currentPage, itemsPerPage]);

  const firstItem =
    report.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;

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
      "Item Code",
      "Item Name",
      "Opening Stock",
      "Stock Received",
      "Stock Issued",
      "Closing Stock",
    ];

    const rows = getReportRows();

    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csvContent = [
      ["WAREHOUSE STOCK MOVEMENT REPORT"],
      [`Report Period: ${startDate} to ${endDate}`],
      [`Generated On: ${new Date().toLocaleString()}`],
      [`Total Items: ${report.length}`],
      [],
      headers,
      ...rows,
      [],
      [
        "TOTAL",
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
    doc.text("WAREHOUSE STOCK MOVEMENT REPORT", 14, 18);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Report Period: ${startDate} to ${endDate}`, 14, 26);
    doc.text(`Generated On: ${new Date().toLocaleString()}`, 14, 32);
    doc.text(`Total Items: ${report.length}`, 14, 38);

    autoTable(doc, {
      startY: 45,
      head: [[
        "Item Code",
        "Item Name",
        "Opening Stock",
        "Stock Received",
        "Stock Issued",
        "Closing Stock",
      ]],
      body: [
        ...getReportRows(),
        [
          "TOTAL",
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
        if (data.row.index === report.length && data.section === "body") {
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
        `Warehouse Stock Movement Report | Page ${page} of ${pageCount}`,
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
      alert("Please allow pop-ups to open the print preview.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Warehouse Stock Movement Report</title>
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
            <h1>WAREHOUSE STOCK MOVEMENT REPORT</h1>
            <div class="details">
              <strong>Report Period:</strong>
              ${escapeHtml(startDate)} to ${escapeHtml(endDate)}
              <br />
              <strong>Generated On:</strong>
              ${escapeHtml(new Date().toLocaleString())}
              <br />
              <strong>Total Items:</strong> ${report.length}
            </div>
          </div>

          <div class="summary">
            <div class="summary-box">
              <span>Total Opening Stock</span>
              <strong>${formatNumber(totals.opening)}</strong>
            </div>
            <div class="summary-box">
              <span>Total Stock Received</span>
              <strong>${formatNumber(totals.received)}</strong>
            </div>
            <div class="summary-box">
              <span>Total Stock Issued</span>
              <strong>${formatNumber(totals.issued)}</strong>
            </div>
            <div class="summary-box">
              <span>Total Closing Stock</span>
              <strong>${formatNumber(totals.closing)}</strong>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Item Code</th>
                <th>Item Name</th>
                <th class="number">Opening Stock</th>
                <th class="number">Stock Received</th>
                <th class="number">Stock Issued</th>
                <th class="number">Closing Stock</th>
              </tr>
            </thead>

            <tbody>
              ${tableRows}
            </tbody>

            <tfoot>
              <tr>
                <td>TOTAL</td>
                <td></td>
                <td class="number">${formatNumber(totals.opening)}</td>
                <td class="number">${formatNumber(totals.received)}</td>
                <td class="number">${formatNumber(totals.issued)}</td>
                <td class="number">${formatNumber(totals.closing)}</td>
              </tr>
            </tfoot>
          </table>

          <div class="footer">
            Warehouse Management System | Stock Movement Report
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
      <div>
        <h1 className="text-2xl font-bold text-gray-800">
          Warehouse Reports
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Generate and export warehouse stock movement reports.
        </p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border p-5">
        <h2 className="font-semibold text-gray-700 mb-4">
          Select Report Period
        </h2>

        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              Start Date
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
              End Date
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
            {loading ? "Generating..." : "Generate Report"}
          </button>
        </div>

        {error && (
          <p className="text-red-600 text-sm mt-3">{error}</p>
        )}
      </div>

      {generated && (
        <div className="bg-white rounded-xl shadow-sm border">
          <div className="p-5 flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                <FileText size={19} />
                Stock Movement Report
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                {startDate} to {endDate}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={exportCSV}
                disabled={report.length === 0}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
              >
                <FileSpreadsheet size={18} />
                Export CSV
              </button>

              <button
                onClick={downloadPDF}
                disabled={report.length === 0}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
              >
                <Download size={18} />
                Download PDF
              </button>

              <button
                onClick={printPreview}
                disabled={report.length === 0}
                className="bg-gray-700 hover:bg-gray-800 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
              >
                <Printer size={18} />
                Print Preview
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-100 text-gray-700">
                <tr>
                  <th className="px-4 py-3">Item Code</th>
                  <th className="px-4 py-3">Item Name</th>
                  <th className="px-4 py-3 text-right">Opening Stock</th>
                  <th className="px-4 py-3 text-right">Stock Received</th>
                  <th className="px-4 py-3 text-right">Stock Issued</th>
                  <th className="px-4 py-3 text-right">Closing Stock</th>
                </tr>
              </thead>

              <tbody>
                {report.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-8 text-gray-500">
                      No warehouse items found.
                    </td>
                  </tr>
                ) : (
                  paginatedReport.map((item, index) => (
                    <tr
                      key={item.itemCode || index}
                      className="border-t hover:bg-gray-50"
                    >
                      <td className="px-4 py-3">{item.itemCode}</td>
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
                    <td className="px-4 py-3">TOTAL</td>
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
                <span>Rows per page:</span>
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
                Showing {firstItem}–{lastItem} of {report.length} records
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() =>
                    setCurrentPage((page) => Math.max(1, page - 1))
                  }
                  disabled={currentPage === 1}
                  className="p-2 border rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Previous page"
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
                  aria-label="Next page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}

          <div className="p-4 border-t text-sm text-gray-500">
            Total items: {report.length}
          </div>
        </div>
      )}
    </div>
  );
};

export default WarehouseReports;
