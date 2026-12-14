
import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Printer,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import JsBarcode from "jsbarcode";
import api from "../services/api";

export default function WarehouseBarcodeManagement() {
  const [units, setUnits] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const loadBarcodes = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/warehouse/barcodes", {
        params: {
          search: search.trim() || undefined,
          status,
        },
      });

      setUnits(response.data.units || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load barcode records."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBarcodes();
  }, [search, status]);

  // Reset to first page when filters or page size change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, status, itemsPerPage]);

  // Pagination calculations
  const totalPages = Math.max(
    1,
    Math.ceil(units.length / itemsPerPage)
  );

  const paginatedUnits = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return units.slice(startIndex, startIndex + itemsPerPage);
  }, [units, currentPage, itemsPerPage]);

  const firstItem = units.length === 0
    ? 0
    : (currentPage - 1) * itemsPerPage + 1;

  const lastItem = Math.min(
    currentPage * itemsPerPage,
    units.length
  );

  // Keep current page valid if records are removed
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

  const printBarcode = (unit) => {
    const canvas = document.createElement("canvas");

    JsBarcode(canvas, unit.barcode, {
      format: "CODE128",
      width: 2,
      height: 55,
      displayValue: true,
      fontSize: 13,
      margin: 5,
    });

    const image = canvas.toDataURL("image/png");
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      alert("Please allow pop-ups to print barcode stickers.");
      return;
    }

    const escapeHtml = (value) =>
      String(value || "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char]);

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Barcode Sticker</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              padding: 20px;
            }
            .sticker {
              width: 260px;
              min-height: 125px;
              border: 1px dashed #000;
              padding: 10px;
              margin: 10px;
              text-align: center;
              box-sizing: border-box;
            }
            .item-name {
              font-size: 13px;
              font-weight: bold;
              margin-bottom: 5px;
            }
            img {
              max-width: 100%;
            }
            @media print {
              body { padding: 0; }
              .sticker { page-break-inside: avoid; }
            }
          </style>
        </head>
        <body>
          <div class="sticker">
            <div class="item-name">${escapeHtml(unit.itemName)}</div>
            <img src="${image}" />
            <div>${escapeHtml(unit.itemCode)}</div>
          </div>
          <script>
            window.onload = function () {
              window.print();
            };
          <\/script>
        </body>
      </html>
    `);

    printWindow.document.close();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Barcode Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            View, search and print warehouse item barcodes.
          </p>
        </div>

        <button
          onClick={loadBarcodes}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Search and Status Filter */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            size={18}
            className="absolute left-3 top-3 text-gray-400"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search barcode, item or receipt..."
            className="w-full border rounded-lg py-2 pl-10 pr-3"
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="border rounded-lg px-4 py-2"
        >
          <option value="all">All Statuses</option>
          <option value="available">Available</option>
          <option value="issued">Issued</option>
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700">
          {error}
        </div>
      )}

      {/* Barcode Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="p-4 border-b">
          <h2 className="font-semibold">
            Barcode Records ({units.length})
          </h2>
        </div>

        {loading ? (
          <p className="p-6 text-center">
            Loading barcode records...
          </p>
        ) : units.length === 0 ? (
          <p className="p-6 text-center text-gray-500">
            No barcode records found.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="p-3 text-left">Barcode</th>
                    <th className="p-3 text-left">Item Code</th>
                    <th className="p-3 text-left">Item Name</th>
                    <th className="p-3 text-left">Receipt No.</th>
                    <th className="p-3 text-left">Supplier</th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-center">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedUnits.map((unit) => (
                    <tr key={unit.id} className="border-t hover:bg-gray-50">
                      <td className="p-3 font-mono">
                        {unit.barcode}
                      </td>
                      <td className="p-3">{unit.itemCode}</td>
                      <td className="p-3">{unit.itemName}</td>
                      <td className="p-3">{unit.receiptNumber}</td>
                      <td className="p-3">{unit.supplierName}</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            unit.status === "available"
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {unit.status}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => printBarcode(unit)}
                          className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg hover:bg-gray-50"
                        >
                          <Printer size={15} />
                          Print
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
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
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              <div className="text-sm text-gray-600">
                Showing {firstItem}–{lastItem} of {units.length} records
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
          </>
        )}
      </div>
    </div>
  );
}
