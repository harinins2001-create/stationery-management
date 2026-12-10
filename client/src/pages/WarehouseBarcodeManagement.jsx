
import React, { useEffect, useState } from "react";
import { Search, RefreshCw, Printer } from "lucide-react";
import JsBarcode from "jsbarcode";
import api from "../services/api";

export default function WarehouseBarcodeManagement() {
  const [units, setUnits] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
            <div class="item-name">${String(unit.itemName || "").replace(/[&<>"']/g, char => ({
              "&": "&amp;", "<": "&lt;", ">": "&gt;",
              '"': "&quot;", "'": "&#39;"
            })[char])}</div>
            <img src="${image}" />
            <div>${unit.itemCode || ""}</div>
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
          <h1 className="text-2xl font-bold">Barcode Management</h1>
          <p className="text-gray-500">
            View, search and reprint individual warehouse barcodes.
          </p>
        </div>

        <button
          onClick={loadBarcodes}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 border rounded-lg"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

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

      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="p-4 border-b">
          <h2 className="font-semibold">
            Barcode Records ({units.length})
          </h2>
        </div>

        {loading ? (
          <p className="p-6 text-center">Loading barcode records...</p>
        ) : units.length === 0 ? (
          <p className="p-6 text-center text-gray-500">
            No barcode records found.
          </p>
        ) : (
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
                {units.map((unit) => (
                  <tr key={unit.id} className="border-t">
                    <td className="p-3 font-mono">{unit.barcode}</td>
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
        )}
      </div>
    </div>
  );
}
