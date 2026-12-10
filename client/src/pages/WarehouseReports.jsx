
import React, { useState } from "react";
import { Download, Search, FileText } from "lucide-react";
import api from "../services/api";

const WarehouseReports = () => {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState(false);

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
      setGenerated(true);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to generate warehouse report."
      );
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = () => {
    const headers = [
      "Item Code",
      "Item Name",
      "Opening Stock",
      "Stock Received",
      "Stock Issued",
      "Closing Stock",
    ];

    const rows = report.map((item) => [
      item.itemCode,
      item.itemName ?? item.name,
      item.openingStock,
      item.stockReceived,
      item.stockIssued,
      item.closingStock,
    ]);

    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCSV).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `warehouse-stock-report-${startDate}-to-${endDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">
          Warehouse Reports
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          View stock movement for a selected date range.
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

            <button
              onClick={exportCSV}
              disabled={report.length === 0}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
            >
              <Download size={18} />
              Export to Excel
            </button>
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
                  report.map((item, index) => (
                    <tr
                      key={item.itemCode || index}
                      className="border-t hover:bg-gray-50"
                    >
                      <td className="px-4 py-3">{item.itemCode}</td>
                      <td className="px-4 py-3">
                        {item.itemName ?? item.name}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.openingStock}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.stockReceived}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.stockIssued}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {item.closingStock}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t text-sm text-gray-500">
            Total items: {report.length}
          </div>
        </div>
      )}
    </div>
  );
};

export default WarehouseReports;
