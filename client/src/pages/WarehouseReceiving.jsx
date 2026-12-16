import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import JsBarcode from "jsbarcode";
import {
  PackagePlus,
  Printer,
  RefreshCw,
  Search,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import api from "../services/api";

const getList = (response, key) => {
  const data = response?.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  return [];
};

const formatDate = (value, locale) => {
  if (!value) return "-";
  const date = value?.toDate ? value.toDate() : new Date(value);

  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString(locale);
};

function BarcodeSticker({ barcode, itemName, itemCode }) {
  const { t } = useTranslation();
  const barcodeRef = useRef(null);

  useEffect(() => {
    if (barcodeRef.current && barcode) {
      JsBarcode(barcodeRef.current, barcode, {
        format: "CODE128",
        displayValue: true,
        fontSize: 12,
        height: 48,
        margin: 4,
        width: 1.5,
      });
    }
  }, [barcode]);

  return (
    <div className="barcode-sticker">
      <strong>{itemName}</strong>
      <small>
        {t("warehouseReceiving.itemCode")}: {itemCode}
      </small>
      <svg ref={barcodeRef} />
    </div>
  );
}

function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  itemsPerPage,
  onItemsPerPageChange,
  firstItem,
  lastItem,
  totalItems,
}) {
  const { t } = useTranslation();

  const getPageNumbers = () => {
    const pages = [];
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + 4);
    const adjustedStart = Math.max(1, end - 4);

    for (let page = adjustedStart; page <= end; page++) {
      pages.push(page);
    }

    return pages;
  };

  return (
    <div className="pagination-container">
      <div className="pagination-info">
        <span>{t("warehouseReceiving.rowsPerPage")}</span>

        <select
          value={itemsPerPage}
          onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
          className="pagination-select"
        >
          {[5, 10, 25, 50, 100].map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>

        <span>
          {t("warehouseReceiving.showing", {
            firstItem,
            lastItem,
            totalItems,
          })}
        </span>
      </div>

      <div className="pagination-buttons">
        <button
          type="button"
          className="pagination-button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          aria-label={t("warehouseReceiving.previousPage")}
        >
          <ChevronLeft size={16} />
          {t("warehouseReceiving.previous")}
        </button>

        {getPageNumbers().map((page) => (
          <button
            type="button"
            key={page}
            className={`pagination-button ${
              currentPage === page ? "active" : ""
            }`}
            onClick={() => onPageChange(page)}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          className="pagination-button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          aria-label={t("warehouseReceiving.nextPage")}
        >
          {t("warehouseReceiving.next")}
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export default function WarehouseReceiving() {
  const { t, i18n } = useTranslation();

  const dateLocale = i18n.language?.startsWith("zh") ? "zh-CN" : "en-GB";

  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [receipts, setReceipts] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [latestReceipt, setLatestReceipt] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [form, setForm] = useState({
    itemId: "",
    supplierId: "",
    quantity: "",
    receiptDate: new Date().toISOString().slice(0, 10),
    receivedBy: "",
    grnReference: "",
    remarks: "",
  });

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [itemsResponse, suppliersResponse, receiptsResponse] =
        await Promise.all([
          api.get("/api/warehouse/items"),
          api.get("/api/warehouse/suppliers"),
          api.get("/api/warehouse/receiving"),
        ]);

      setItems(getList(itemsResponse, "items"));
      setSuppliers(getList(suppliersResponse, "suppliers"));
      setReceipts(getList(receiptsResponse, "receipts"));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("warehouseReceiving.loadError")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedItem = items.find((item) => item.id === form.itemId);

  const filteredReceipts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return receipts.filter((receipt) => {
      const searchableText = [
        receipt.receiptNumber,
        receipt.itemCode,
        receipt.itemName,
        receipt.supplierName,
        receipt.receivedBy,
        receipt.grnReference,
        receipt.remarks,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const receiptDate = receipt.receiptDate
        ? String(receipt.receiptDate).slice(0, 10)
        : "";

      return (
        (!query || searchableText.includes(query)) &&
        (!fromDate || receiptDate >= fromDate) &&
        (!toDate || receiptDate <= toDate)
      );
    });
  }, [receipts, search, fromDate, toDate]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredReceipts.length / itemsPerPage)
  );

  const paginatedReceipts = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredReceipts.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredReceipts, currentPage, itemsPerPage]);

  const firstItem =
    filteredReceipts.length === 0
      ? 0
      : (currentPage - 1) * itemsPerPage + 1;

  const lastItem = Math.min(
    currentPage * itemsPerPage,
    filteredReceipts.length
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, fromDate, toDate, itemsPerPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const resetForm = () => {
    setForm({
      itemId: "",
      supplierId: "",
      quantity: "",
      receiptDate: new Date().toISOString().slice(0, 10),
      receivedBy: "",
      grnReference: "",
      remarks: "",
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const quantity = Number(form.quantity);

    if (!form.itemId || !form.supplierId) {
      setError(t("warehouseReceiving.selectItemSupplier"));
      return;
    }

    if (!form.receivedBy.trim()) {
      setError(t("warehouseReceiving.receiverRequired"));
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 400) {
      setError(t("warehouseReceiving.quantityValidation"));
      return;
    }

    setSaving(true);

    try {
      const response = await api.post("/api/warehouse/receiving", {
        ...form,
        quantity,
        receivedBy: form.receivedBy.trim(),
      });

      const data = response.data;

      const supplier = suppliers.find(
        (entry) => entry.id === form.supplierId
      );

      const barcodeList = (data.barcodes || []).map((unit) => ({
        ...unit,
        itemName: selectedItem?.name || "",
        itemCode: selectedItem?.itemCode || "",
      }));

      setLatestReceipt({
        receiptNumber: data.receiptNumber,
        receiptId: data.receiptId,
        receiptDate: form.receiptDate,
        itemName: selectedItem?.name || "",
        itemCode: selectedItem?.itemCode || "",
        supplierName: supplier?.supplierName || "",
        quantity,
        barcodes: barcodeList,
      });

      setShowModal(false);
      resetForm();
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("warehouseReceiving.saveError")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="receiving-page">
      <style>{`
        .receiving-page {
          padding: 24px;
          color: #1f2937;
        }

        .receiving-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 22px;
        }

        .receiving-title {
          margin: 0;
          font-size: 25px;
          font-weight: 700;
        }

        .receiving-subtitle {
          color: #6b7280;
          margin-top: 6px;
          font-size: 14px;
        }

        .receiving-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .receiving-button {
          border: none;
          border-radius: 7px;
          padding: 10px 15px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          font-weight: 600;
        }

        .receiving-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .primary-button {
          background: #2563eb;
          color: white;
        }

        .secondary-button {
          background: #f3f4f6;
          color: #374151;
        }

        .history-card {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          padding: 20px;
        }

        .history-heading {
          font-size: 17px;
          font-weight: 700;
          margin-bottom: 16px;
        }

        .filter-row {
          display: grid;
          grid-template-columns: minmax(200px, 1fr) 170px 170px;
          gap: 12px;
          margin-bottom: 18px;
        }

        .filter-input,
        .form-control {
          width: 100%;
          box-sizing: border-box;
          border: 1px solid #d1d5db;
          border-radius: 7px;
          padding: 10px 11px;
          background: white;
          color: #111827;
          font-size: 14px;
        }

        .search-wrapper {
          position: relative;
        }

        .search-wrapper svg {
          position: absolute;
          left: 11px;
          top: 12px;
          color: #9ca3af;
        }

        .search-wrapper input {
          padding-left: 36px;
        }

        .table-wrapper {
          overflow-x: auto;
        }

        .receiving-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 1050px;
        }

        .receiving-table th {
          background: #f9fafb;
          color: #6b7280;
          text-align: left;
          font-size: 12px;
          padding: 13px 12px;
          border-bottom: 1px solid #e5e7eb;
          white-space: nowrap;
        }

        .receiving-table td {
          padding: 14px 12px;
          border-bottom: 1px solid #f0f0f0;
          font-size: 13px;
        }

        .receipt-number {
          font-weight: 700;
          color: #2563eb;
          white-space: nowrap;
        }

        .quantity-badge {
          background: #eff6ff;
          color: #1d4ed8;
          border-radius: 20px;
          padding: 5px 10px;
          font-weight: 700;
          display: inline-block;
        }

        .empty-state {
          text-align: center;
          padding: 40px 15px;
          color: #6b7280;
        }

        .error-message {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #b91c1c;
          padding: 11px 13px;
          border-radius: 7px;
          margin-bottom: 15px;
          font-size: 14px;
        }

        .pagination-container {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          flex-wrap: wrap;
          margin-top: 18px;
          padding-top: 15px;
          border-top: 1px solid #e5e7eb;
        }

        .pagination-info {
          display: flex;
          align-items: center;
          gap: 9px;
          flex-wrap: wrap;
          color: #6b7280;
          font-size: 13px;
        }

        .pagination-select {
          border: 1px solid #d1d5db;
          border-radius: 6px;
          padding: 6px 8px;
          background: white;
          color: #374151;
        }

        .pagination-buttons {
          display: flex;
          align-items: center;
          gap: 5px;
          flex-wrap: wrap;
        }

        .pagination-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          min-width: 34px;
          min-height: 34px;
          padding: 6px 9px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          background: white;
          color: #374151;
          cursor: pointer;
          font-size: 13px;
        }

        .pagination-button:hover:not(:disabled) {
          background: #f3f4f6;
        }

        .pagination-button.active {
          background: #2563eb;
          border-color: #2563eb;
          color: white;
        }

        .pagination-button:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.55);
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 20px;
          z-index: 1000;
        }

        .receipt-modal {
          background: white;
          width: 100%;
          max-width: 650px;
          max-height: 90vh;
          overflow-y: auto;
          border-radius: 12px;
          box-shadow: 0 20px 50px rgba(0,0,0,0.2);
        }

        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 19px 22px;
          border-bottom: 1px solid #e5e7eb;
        }

        .modal-header h2 {
          margin: 0;
          font-size: 19px;
        }

        .close-button {
          border: none;
          background: transparent;
          cursor: pointer;
          color: #6b7280;
          padding: 5px;
        }

        .receipt-form {
          padding: 22px;
        }

        .form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 15px;
        }

        .form-field {
          margin-bottom: 15px;
        }

        .form-field label {
          display: block;
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 7px;
          color: #374151;
        }

        .form-field.full-width {
          grid-column: 1 / -1;
        }

        .modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          padding-top: 18px;
          border-top: 1px solid #e5e7eb;
          margin-top: 8px;
        }

        .latest-receipt {
          margin-bottom: 20px;
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: 10px;
          padding: 17px;
        }

        .latest-heading {
          font-weight: 700;
          margin-bottom: 5px;
          color: #166534;
        }

        .barcode-screen-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          margin-top: 15px;
        }

        .barcode-sticker {
          border: 1px dashed #555;
          padding: 10px;
          min-height: 125px;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          box-sizing: border-box;
          overflow: hidden;
        }

        .barcode-sticker strong {
          font-size: 13px;
          margin-bottom: 3px;
        }

        .barcode-sticker small {
          font-size: 11px;
          color: #555;
        }

        @media (max-width: 700px) {
          .filter-row,
          .form-grid {
            grid-template-columns: 1fr;
          }

          .barcode-screen-grid {
            grid-template-columns: 1fr;
          }

          .pagination-container {
            align-items: flex-start;
          }
        }

        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }

          body * {
            visibility: hidden !important;
          }

          #barcode-print-area,
          #barcode-print-area * {
            visibility: visible !important;
          }

          #barcode-print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }

          .barcode-screen-grid {
            display: grid !important;
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 6mm !important;
          }

          .barcode-sticker {
            border: 1px dashed #333 !important;
            min-height: 38mm !important;
            padding: 5mm !important;
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      <div className="receiving-header">
        <div></div>

        <div className="receiving-actions">
          <button
            className="receiving-button secondary-button"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={16} />
            {t("warehouseReceiving.refresh")}
          </button>

          <button
            className="receiving-button primary-button"
            onClick={() => {
              setError("");
              setShowModal(true);
            }}
          >
            <Plus size={17} />
            {t("warehouseReceiving.newStockReceipt")}
          </button>
        </div>
      </div>

      {error && !showModal && (
        <div className="error-message">{error}</div>
      )}

      {latestReceipt && (
        <div className="latest-receipt">
          <div className="latest-heading">
            {t("warehouseReceiving.receiptSaved")}
          </div>

          <div>
            {t("warehouseReceiving.receiptNo")}:{" "}
            <strong>{latestReceipt.receiptNumber}</strong>
            {" · "}
            {latestReceipt.itemName}
            {" · "}
            {t("warehouseReceiving.unitsReceived", {
              quantity: latestReceipt.quantity,
            })}
          </div>

          <div className="receiving-actions" style={{ marginTop: 12 }}>
            <button
              className="receiving-button primary-button"
              onClick={() => window.print()}
            >
              <Printer size={16} />
              {t("warehouseReceiving.printBarcodes")}
            </button>

            <button
              className="receiving-button secondary-button"
              onClick={() => setLatestReceipt(null)}
            >
              {t("warehouseReceiving.close")}
            </button>
          </div>

          <div id="barcode-print-area" className="barcode-screen-grid">
            {latestReceipt.barcodes.map((unit) => (
              <BarcodeSticker
                key={unit.unitId || unit.barcode}
                barcode={unit.barcode}
                itemName={unit.itemName}
                itemCode={unit.itemCode}
              />
            ))}
          </div>
        </div>
      )}

      <div className="history-card">
        <div className="history-heading">
          {t("warehouseReceiving.receivingHistory")}
        </div>

        <div className="filter-row">
          <div className="form-field">
            <label>{t("warehouseReceiving.search")}</label>
            <div className="search-wrapper">
              <Search size={16} />
              <input
                className="filter-input"
                placeholder={t("warehouseReceiving.searchPlaceholder")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <label>{t("warehouseReceiving.fromDate")}</label>
            <input
              className="filter-input"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label>{t("warehouseReceiving.toDate")}</label>
            <input
              className="filter-input"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrapper">
          <table className="receiving-table">
            <thead>
              <tr>
                <th>{t("warehouseReceiving.receiptNo")}</th>
                <th>{t("warehouseReceiving.date")}</th>
                <th>{t("warehouseReceiving.supplier")}</th>
                <th>{t("warehouseReceiving.itemCode")}</th>
                <th>{t("warehouseReceiving.itemName")}</th>
                <th>{t("warehouseReceiving.receivedQty")}</th>
                <th>{t("warehouseReceiving.receivedBy")}</th>
                <th>{t("warehouseReceiving.grnReference")}</th>
                <th>{t("warehouseReceiving.remarks")}</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9" className="empty-state">
                    {t("warehouseReceiving.loadingHistory")}
                  </td>
                </tr>
              ) : paginatedReceipts.length === 0 ? (
                <tr>
                  <td colSpan="9" className="empty-state">
                    {t("warehouseReceiving.noRecords")}
                  </td>
                </tr>
              ) : (
                paginatedReceipts.map((receipt) => (
                  <tr key={receipt.id}>
                    <td className="receipt-number">
                      {receipt.receiptNumber || "-"}
                    </td>
                    <td>{formatDate(receipt.receiptDate, dateLocale)}</td>
                    <td>{receipt.supplierName || "-"}</td>
                    <td>{receipt.itemCode || "-"}</td>
                    <td>
                      <strong>{receipt.itemName || "-"}</strong>
                    </td>
                    <td>
                      <span className="quantity-badge">
                        {receipt.quantity ?? 0}
                      </span>
                    </td>
                    <td>{receipt.receivedBy || "-"}</td>
                    <td>{receipt.grnReference || "-"}</td>
                    <td>{receipt.remarks || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          itemsPerPage={itemsPerPage}
          onItemsPerPageChange={setItemsPerPage}
          firstItem={firstItem}
          lastItem={lastItem}
          totalItems={filteredReceipts.length}
        />
      </div>

      {showModal && (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) {
              setShowModal(false);
              setError("");
            }
          }}
        >
          <div className="receipt-modal">
            <div className="modal-header">
              <h2>{t("warehouseReceiving.newStockReceipt")}</h2>

              <button
                className="close-button"
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setError("");
                }}
                disabled={saving}
                aria-label={t("warehouseReceiving.close")}
              >
                <X size={21} />
              </button>
            </div>

            <form className="receipt-form" onSubmit={handleSubmit}>
              {error && <div className="error-message">{error}</div>}

              <div className="form-grid">
                <div className="form-field">
                  <label>{t("warehouseReceiving.dateRequired")}</label>
                  <input
                    className="form-control"
                    type="date"
                    value={form.receiptDate}
                    onChange={(e) =>
                      setForm({ ...form, receiptDate: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="form-field">
                  <label>{t("warehouseReceiving.supplierRequired")}</label>
                  <select
                    className="form-control"
                    value={form.supplierId}
                    onChange={(e) =>
                      setForm({ ...form, supplierId: e.target.value })
                    }
                    required
                  >
                    <option value="">
                      {t("warehouseReceiving.selectSupplier")}
                    </option>

                    {suppliers
                      .filter((supplier) => supplier.isActive !== false)
                      .map((supplier) => (
                        <option key={supplier.id} value={supplier.id}>
                          {supplier.supplierName}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="form-field">
                  <label>{t("warehouseReceiving.itemCodeRequired")}</label>
                  <select
                    className="form-control"
                    value={form.itemId}
                    onChange={(e) =>
                      setForm({ ...form, itemId: e.target.value })
                    }
                    required
                  >
                    <option value="">
                      {t("warehouseReceiving.selectItemCode")}
                    </option>

                    {items
                      .filter((item) => item.isActive !== false)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.itemCode}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="form-field">
                  <label>{t("warehouseReceiving.itemName")}</label>
                  <input
                    className="form-control"
                    value={selectedItem?.name || ""}
                    placeholder={t("warehouseReceiving.autoItemName")}
                    readOnly
                  />
                </div>

                <div className="form-field">
                  <label>{t("warehouseReceiving.receivedQtyRequired")}</label>
                  <input
                    className="form-control"
                    type="number"
                    min="1"
                    max="400"
                    step="1"
                    value={form.quantity}
                    onChange={(e) =>
                      setForm({ ...form, quantity: e.target.value })
                    }
                    placeholder={t("warehouseReceiving.enterQuantity")}
                    required
                  />

                  <small style={{ color: "#6b7280" }}>
                    {t("warehouseReceiving.barcodeInfo")}
                  </small>
                </div>

                <div className="form-field">
                  <label>{t("warehouseReceiving.receivedByRequired")}</label>
                  <input
                    className="form-control"
                    value={form.receivedBy}
                    onChange={(e) =>
                      setForm({ ...form, receivedBy: e.target.value })
                    }
                    placeholder={t("warehouseReceiving.enterReceiver")}
                    required
                  />
                </div>

                <div className="form-field full-width">
                  <label>{t("warehouseReceiving.grnReference")}</label>
                  <input
                    className="form-control"
                    value={form.grnReference}
                    onChange={(e) =>
                      setForm({ ...form, grnReference: e.target.value })
                    }
                    placeholder={t("warehouseReceiving.enterGrnReference")}
                  />
                </div>

                <div className="form-field full-width">
                  <label>{t("warehouseReceiving.remarks")}</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    value={form.remarks}
                    onChange={(e) =>
                      setForm({ ...form, remarks: e.target.value })
                    }
                    placeholder={t("warehouseReceiving.enterRemarks")}
                  />
                </div>
              </div>

              {selectedItem && (
                <div
                  style={{
                    background: "#f9fafb",
                    padding: 12,
                    borderRadius: 7,
                    fontSize: 13,
                    marginBottom: 15,
                  }}
                >
                  {t("warehouseReceiving.selectedItem")}:{" "}
                  <strong>{selectedItem.name}</strong>
                  {" · "}
                  {t("warehouseReceiving.unit")}:{" "}
                  <strong>{selectedItem.unit}</strong>
                </div>
              )}

              <div className="modal-footer">
                <button
                  type="button"
                  className="receiving-button secondary-button"
                  onClick={() => {
                    setShowModal(false);
                    setError("");
                  }}
                  disabled={saving}
                >
                  {t("warehouseReceiving.cancel")}
                </button>

                <button
                  type="submit"
                  className="receiving-button primary-button"
                  disabled={saving}
                >
                  <PackagePlus size={16} />
                  {saving
                    ? t("warehouseReceiving.saving")
                    : t("warehouseReceiving.saveReceipt")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}