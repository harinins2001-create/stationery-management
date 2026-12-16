
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Barcode,
  RefreshCw,
  Search,
  Trash2,
  PackageCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import api from "../services/api";

const getList = (response, key) => {
  const data = response?.data ?? response;
  return Array.isArray(data?.[key]) ? data[key] : [];
};

const today = new Date().toISOString().slice(0, 10);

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

  const startPage = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  const endPage = Math.min(totalPages, startPage + 4);
  const pages = [];

  for (let page = startPage; page <= endPage; page++) {
    pages.push(page);
  }

  return (
    <div className="issue-pagination">
      <div className="issue-pagination-info">
        <span>{t("warehouseIssuing.rowsPerPage")}</span>

        <select
          value={itemsPerPage}
          onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
        >
          {[5, 10, 25, 50, 100].map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>

        <span>
          {t("warehouseIssuing.showing", {
            firstItem,
            lastItem,
            totalItems,
          })}
        </span>
      </div>

      <div className="issue-pagination-buttons">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          aria-label={t("warehouseIssuing.previousPage")}
        >
          <ChevronLeft size={16} />
          {t("warehouseIssuing.previous")}
        </button>

        {pages.map((page) => (
          <button
            type="button"
            key={page}
            className={currentPage === page ? "active" : ""}
            onClick={() => onPageChange(page)}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          aria-label={t("warehouseIssuing.nextPage")}
        >
          {t("warehouseIssuing.next")}
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export default function WarehouseIssuing() {
  const { t } = useTranslation();

  const [outlets, setOutlets] = useState([]);
  const [items, setItems] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [issueMethod, setIssueMethod] = useState("manual");
  const [outletCode, setOutletCode] = useState("");
  const [itemId, setItemId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [issuedBy, setIssuedBy] = useState("");
  const [issueDate, setIssueDate] = useState(today);
  const [issueReference, setIssueReference] = useState("");
  const [remarks, setRemarks] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodes, setBarcodes] = useState([]);

  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const selectedItem = items.find((item) => item.id === itemId);

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [outletResponse, itemResponse, issueResponse] =
        await Promise.all([
          api.get("/api/warehouse/outlets"),
          api.get("/api/warehouse/items"),
          api.get("/api/warehouse/issuing"),
        ]);

      setOutlets(getList(outletResponse, "outlets"));
      setItems(getList(itemResponse, "items"));
      setIssues(getList(issueResponse, "issues"));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("warehouseIssuing.loadError")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const addBarcode = (value) => {
    const barcode = value.trim();

    if (!barcode) return;

    if (barcodes.includes(barcode)) {
      setError(t("warehouseIssuing.duplicateBarcode"));
      setBarcodeInput("");
      return;
    }

    setBarcodes((previous) => [...previous, barcode]);
    setBarcodeInput("");
    setError("");
  };

  const handleBarcodeKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addBarcode(barcodeInput);
    }
  };

  const removeBarcode = (barcode) => {
    setBarcodes((previous) =>
      previous.filter((value) => value !== barcode)
    );
  };

  const resetForm = () => {
    setOutletCode("");
    setItemId("");
    setQuantity("");
    setIssuedBy("");
    setIssueDate(today);
    setIssueReference("");
    setRemarks("");
    setBarcodeInput("");
    setBarcodes([]);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!outletCode || !issuedBy.trim() || !issueDate) {
      setError(t("warehouseIssuing.requiredFields"));
      return;
    }

    if (
      issueMethod === "manual" &&
      (!itemId ||
        !Number.isInteger(Number(quantity)) ||
        Number(quantity) <= 0)
    ) {
      setError(t("warehouseIssuing.invalidItemQuantity"));
      return;
    }

    if (
      issueMethod === "manual" &&
      Number(quantity) > Number(selectedItem?.currentStock ?? 0)
    ) {
      setError(t("warehouseIssuing.insufficientStock"));
      return;
    }

    if (issueMethod === "barcode" && barcodes.length === 0) {
      setError(t("warehouseIssuing.scanAtLeastOne"));
      return;
    }

    const payload = {
      outletCode,
      issuedBy: issuedBy.trim(),
      issueDate,
      issueReference,
      remarks,
    };

    if (issueMethod === "manual") {
      payload.itemId = itemId;
      payload.quantity = Number(quantity);
    } else {
      payload.barcodes = barcodes;
    }

    setSaving(true);

    try {
      const response = await api.post(
        "/api/warehouse/issuing",
        payload
      );

      const data = response.data ?? response;

      setSuccess(
        t("warehouseIssuing.issueSuccess", {
          issueNumber: data.issue?.issueNumber || "",
        })
      );

      resetForm();
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("warehouseIssuing.saveError")
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredIssues = useMemo(() => {
    const term = search.trim().toLowerCase();

    return issues.filter((issue) => {
      const searchable = [
        issue.issueNumber,
        issue.outletCode,
        issue.shopName,
        issue.itemCode,
        issue.itemName,
        issue.issuedBy,
        issue.issueReference,
        issue.remarks,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const date = issue.issueDate
        ? String(issue.issueDate).slice(0, 10)
        : "";

      return (
        (!term || searchable.includes(term)) &&
        (!fromDate || date >= fromDate) &&
        (!toDate || date <= toDate)
      );
    });
  }, [issues, search, fromDate, toDate]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredIssues.length / itemsPerPage)
  );

  const paginatedIssues = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredIssues.slice(
      startIndex,
      startIndex + itemsPerPage
    );
  }, [filteredIssues, currentPage, itemsPerPage]);

  const firstItem =
    filteredIssues.length === 0
      ? 0
      : (currentPage - 1) * itemsPerPage + 1;

  const lastItem = Math.min(
    currentPage * itemsPerPage,
    filteredIssues.length
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, fromDate, toDate, itemsPerPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const fieldStyle = {
    width: "100%",
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    boxSizing: "border-box",
    background: "#fff",
  };

  const labelStyle = {
    display: "block",
    marginBottom: "6px",
    fontWeight: 600,
    fontSize: "14px",
  };

  const cardStyle = {
    background: "#fff",
    padding: "20px",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    marginBottom: "20px",
  };

  const selectedOutlet = outlets.find(
    (outlet) => outlet.outletCode === outletCode
  );

  const issueHeadings = [
    t("warehouseIssuing.issueNumber"),
    t("warehouseIssuing.date"),
    t("warehouseIssuing.outletCode"),
    t("warehouseIssuing.shopName"),
    t("warehouseIssuing.itemCode"),
    t("warehouseIssuing.itemName"),
    t("warehouseIssuing.issuedQty"),
    t("warehouseIssuing.issuedBy"),
    t("warehouseIssuing.issueReference"),
    t("warehouseIssuing.remarks"),
    t("warehouseIssuing.method"),
  ];

  return (
    <div style={{ padding: "24px", maxWidth: "1400px", margin: "auto" }}>
      <style>{`
        .issue-pagination {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 14px;
          margin-top: 18px;
          padding-top: 15px;
          border-top: 1px solid #e5e7eb;
        }

        .issue-pagination-info {
          display: flex;
          align-items: center;
          gap: 9px;
          flex-wrap: wrap;
          color: #6b7280;
          font-size: 13px;
        }

        .issue-pagination-info select {
          padding: 6px 8px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          background: white;
        }

        .issue-pagination-buttons {
          display: flex;
          align-items: center;
          gap: 5px;
          flex-wrap: wrap;
        }

        .issue-pagination-buttons button {
          min-width: 34px;
          min-height: 34px;
          padding: 6px 9px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          background: white;
          color: #374151;
          cursor: pointer;
          font-size: 13px;
        }

        .issue-pagination-buttons button.active {
          background: #2563eb;
          border-color: #2563eb;
          color: white;
        }

        .issue-pagination-buttons button:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        @media (max-width: 650px) {
          .issue-pagination {
            align-items: flex-start;
          }
        }
      `}</style>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
        }}
      >
        <div></div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          style={{
            ...fieldStyle,
            width: "auto",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          <RefreshCw size={15} />
          <span>{t("warehouseIssuing.refresh")}</span>
        </button>
      </div>

      {error && (
        <div
          style={{
            padding: "12px",
            background: "#fee2e2",
            color: "#991b1b",
            borderRadius: "6px",
            marginBottom: "15px",
          }}
        >
          {error}
        </div>
      )}

      {success && (
        <div
          style={{
            padding: "12px",
            background: "#dcfce7",
            color: "#166534",
            borderRadius: "6px",
            marginBottom: "15px",
          }}
        >
          {success}
        </div>
      )}

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>
          {t("warehouseIssuing.stockIssue")}
        </h3>

        <form onSubmit={handleSubmit}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
            }}
          >
            <div>
              <label style={labelStyle}>
                {t("warehouseIssuing.dateRequired")}
              </label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                style={fieldStyle}
                required
              />
            </div>

            <div>
              <label style={labelStyle}>
                {t("warehouseIssuing.outletCodeRequired")}
              </label>
              <select
                value={outletCode}
                onChange={(e) => setOutletCode(e.target.value)}
                style={fieldStyle}
                required
              >
                <option value="">
                  {t("warehouseIssuing.selectOutlet")}
                </option>
                {outlets.map((outlet) => (
                  <option key={outlet.outletCode} value={outlet.outletCode}>
                    {outlet.outletCode}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>
                {t("warehouseIssuing.shopName")}
              </label>
              <input
                value={selectedOutlet?.shopName || ""}
                readOnly
                placeholder={t("warehouseIssuing.autoDisplayed")}
                style={{ ...fieldStyle, background: "#f3f4f6" }}
              />
            </div>

            <div>
              <label style={labelStyle}>
                {t("warehouseIssuing.issuedByRequired")}
              </label>
              <input
                value={issuedBy}
                onChange={(e) => setIssuedBy(e.target.value)}
                placeholder={t("warehouseIssuing.enterStaffName")}
                style={fieldStyle}
                required
              />
            </div>
          </div>

          <div style={{ marginTop: "22px" }}>
            <label style={labelStyle}>
              {t("warehouseIssuing.issuingMethod")}
            </label>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => {
                  setIssueMethod("manual");
                  setBarcodes([]);
                  setError("");
                }}
                style={{
                  ...fieldStyle,
                  width: "auto",
                  cursor: "pointer",
                  background: issueMethod === "manual" ? "#dbeafe" : "#fff",
                  borderColor:
                    issueMethod === "manual" ? "#2563eb" : "#d1d5db",
                }}
              >
                {t("warehouseIssuing.manualIssue")}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIssueMethod("barcode");
                  setItemId("");
                  setQuantity("");
                  setError("");
                }}
                style={{
                  ...fieldStyle,
                  width: "auto",
                  cursor: "pointer",
                  background: issueMethod === "barcode" ? "#dbeafe" : "#fff",
                  borderColor:
                    issueMethod === "barcode" ? "#2563eb" : "#d1d5db",
                }}
              >
                <Barcode size={16} style={{ verticalAlign: "middle" }} />{" "}
                {t("warehouseIssuing.barcodeIssue")}
              </button>
            </div>
          </div>

          {issueMethod === "manual" ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "16px",
                marginTop: "18px",
              }}
            >
              <div>
                <label style={labelStyle}>
                  {t("warehouseIssuing.itemCodeRequired")}
                </label>
                <select
                  value={itemId}
                  onChange={(e) => setItemId(e.target.value)}
                  style={fieldStyle}
                  required
                >
                  <option value="">
                    {t("warehouseIssuing.selectItemCode")}
                  </option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.itemCode}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle}>
                  {t("warehouseIssuing.itemName")}
                </label>
                <input
                  value={selectedItem?.name || ""}
                  readOnly
                  placeholder={t("warehouseIssuing.autoDisplayed")}
                  style={{ ...fieldStyle, background: "#f3f4f6" }}
                />
              </div>

              <div>
                <label style={labelStyle}>
                  {t("warehouseIssuing.availableStock")}
                </label>
                <input
                  value={selectedItem?.currentStock ?? ""}
                  readOnly
                  placeholder={t("warehouseIssuing.selectItem")}
                  style={{ ...fieldStyle, background: "#f3f4f6" }}
                />
              </div>

              <div>
                <label style={labelStyle}>
                  {t("warehouseIssuing.issuedQtyRequired")}
                </label>
                <input
                  type="number"
                  min="1"
                  max={selectedItem?.currentStock ?? undefined}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder={t("warehouseIssuing.enterQuantity")}
                  style={fieldStyle}
                  required
                />
              </div>
            </div>
          ) : (
            <div style={{ marginTop: "18px" }}>
              <label style={labelStyle}>
                {t("warehouseIssuing.scanBarcodeRequired")}
              </label>

              <input
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                onKeyDown={handleBarcodeKeyDown}
                placeholder={t("warehouseIssuing.scanBarcodePlaceholder")}
                style={fieldStyle}
                autoFocus
              />

              <p style={{ color: "#6b7280", fontSize: "13px" }}>
                {t("warehouseIssuing.barcodeInstructions")}
              </p>

              <div style={{ marginTop: "12px" }}>
                <strong>
                  {t("warehouseIssuing.scannedUnits", {
                    count: barcodes.length,
                  })}
                </strong>

                {barcodes.map((barcode) => (
                  <div
                    key={barcode}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "8px 10px",
                      background: "#f9fafb",
                      border: "1px solid #e5e7eb",
                      borderRadius: "6px",
                      marginTop: "6px",
                    }}
                  >
                    <span>{barcode}</span>
                    <button
                      type="button"
                      onClick={() => removeBarcode(barcode)}
                      title={t("warehouseIssuing.removeBarcode")}
                      aria-label={t("warehouseIssuing.removeBarcode")}
                      style={{
                        border: 0,
                        background: "transparent",
                        cursor: "pointer",
                        color: "#dc2626",
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
              marginTop: "18px",
            }}
          >
            <div>
              <label style={labelStyle}>
                {t("warehouseIssuing.issueReference")}
              </label>
              <input
                value={issueReference}
                onChange={(e) => setIssueReference(e.target.value)}
                placeholder={t("warehouseIssuing.enterIssueReference")}
                style={fieldStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>
                {t("warehouseIssuing.remarks")}
              </label>
              <input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={t("warehouseIssuing.enterRemarks")}
                style={fieldStyle}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: "10px", marginTop: "22px" }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: "11px 22px",
                background: "#2563eb",
                color: "#fff",
                border: 0,
                borderRadius: "6px",
                cursor: saving ? "not-allowed" : "pointer",
              }}
            >
              <PackageCheck size={16} style={{ verticalAlign: "middle" }} />{" "}
              {saving
                ? t("warehouseIssuing.issuing")
                : t("warehouseIssuing.issueStock")}
            </button>

            <button
              type="button"
              onClick={resetForm}
              style={{
                padding: "11px 22px",
                border: "1px solid #d1d5db",
                borderRadius: "6px",
                background: "#fff",
                cursor: "pointer",
              }}
            >
              {t("warehouseIssuing.clear")}
            </button>
          </div>
        </form>
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>
          {t("warehouseIssuing.stockIssueHistory")}
        </h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "12px",
            marginBottom: "18px",
          }}
        >
          <div>
            <label style={labelStyle}>
              {t("warehouseIssuing.search")}
            </label>

            <div style={{ position: "relative" }}>
              <Search
                size={16}
                style={{
                  position: "absolute",
                  left: "10px",
                  top: "12px",
                  color: "#6b7280",
                }}
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("warehouseIssuing.searchPlaceholder")}
                style={{ ...fieldStyle, paddingLeft: "34px" }}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>
              {t("warehouseIssuing.fromDate")}
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              style={fieldStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>
              {t("warehouseIssuing.toDate")}
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              style={fieldStyle}
            />
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: "1100px",
            }}
          >
            <thead>
              <tr style={{ background: "#f3f4f6", textAlign: "left" }}>
                {issueHeadings.map((heading) => (
                  <th
                    key={heading}
                    style={{
                      padding: "11px",
                      borderBottom: "1px solid #e5e7eb",
                    }}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan="11"
                    style={{ padding: "25px", textAlign: "center" }}
                  >
                    {t("warehouseIssuing.loadingHistory")}
                  </td>
                </tr>
              ) : paginatedIssues.length === 0 ? (
                <tr>
                  <td
                    colSpan="11"
                    style={{
                      padding: "25px",
                      textAlign: "center",
                      color: "#6b7280",
                    }}
                  >
                    {t("warehouseIssuing.noRecords")}
                  </td>
                </tr>
              ) : (
                paginatedIssues.map((issue) => (
                  <tr key={issue.id}>
                    {[
                      issue.issueNumber,
                      issue.issueDate,
                      issue.outletCode,
                      issue.shopName,
                      issue.itemCode,
                      issue.itemName,
                      issue.quantity,
                      issue.issuedBy,
                      issue.issueReference,
                      issue.remarks,
                      issue.issueMethod,
                    ].map((value, index) => (
                      <td
                        key={index}
                        style={{
                          padding: "11px",
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        {value ?? ""}
                      </td>
                    ))}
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
          totalItems={filteredIssues.length}
        />
      </section>
    </div>
  );
}
