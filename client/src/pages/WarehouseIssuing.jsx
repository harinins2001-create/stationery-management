
import React, { useEffect, useMemo, useState } from "react";
import {
  Barcode,
  RefreshCw,
  Search,
  Trash2,
  PackageCheck,
} from "lucide-react";
import api from "../services/api";

const getList = (response, key) => {
  const data = response?.data ?? response;
  return Array.isArray(data?.[key]) ? data[key] : [];
};

const today = new Date().toISOString().slice(0, 10);

export default function WarehouseIssuing() {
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
          "Failed to load warehouse issuing information."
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
      setError("This barcode has already been scanned.");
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
      setError("Please complete the outlet, date and issued by fields.");
      return;
    }

    if (issueMethod === "manual" && (!itemId || Number(quantity) <= 0)) {
      setError("Please select an item and enter a valid quantity.");
      return;
    }

    if (issueMethod === "barcode" && barcodes.length === 0) {
      setError("Please scan at least one barcode.");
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
        `Stock issued successfully. Issue No: ${data.issue?.issueNumber || ""}`
      );

      resetForm();
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to issue stock."
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredIssues = useMemo(() => {
    const term = search.toLowerCase();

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
        .join(" ")
        .toLowerCase();

      const date = issue.issueDate || "";

      return (
        (!term || searchable.includes(term)) &&
        (!fromDate || date >= fromDate) &&
        (!toDate || date <= toDate)
      );
    });
  }, [issues, search, fromDate, toDate]);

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

  return (
    <div style={{ padding: "24px", maxWidth: "1400px", margin: "auto" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>Warehouse Stock Issuing</h2>
          <p style={{ color: "#6b7280", marginBottom: 0 }}>
            Record stock issued from Head Office to outlets.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          style={{ ...fieldStyle, width: "auto", cursor: "pointer" }}
        >
          <RefreshCw size={15} style={{ verticalAlign: "middle" }} /> Refresh
        </button>
      </div>

      {error && (
        <div style={{ padding: "12px", background: "#fee2e2", color: "#991b1b", borderRadius: "6px", marginBottom: "15px" }}>
          {error}
        </div>
      )}

      {success && (
        <div style={{ padding: "12px", background: "#dcfce7", color: "#166534", borderRadius: "6px", marginBottom: "15px" }}>
          {success}
        </div>
      )}

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Stock Issue</h3>

        <form onSubmit={handleSubmit}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
            }}
          >
            <div>
              <label style={labelStyle}>Date *</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                style={fieldStyle}
                required
              />
            </div>

            <div>
              <label style={labelStyle}>Outlet Code *</label>
              <select
                value={outletCode}
                onChange={(e) => setOutletCode(e.target.value)}
                style={fieldStyle}
                required
              >
                <option value="">Select Outlet</option>
                {outlets.map((outlet) => (
                  <option key={outlet.outletCode} value={outlet.outletCode}>
                    {outlet.outletCode}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>Shop Name</label>
              <input
                value={selectedOutlet?.shopName || ""}
                readOnly
                placeholder="Automatically displayed"
                style={{ ...fieldStyle, background: "#f3f4f6" }}
              />
            </div>

            <div>
              <label style={labelStyle}>Issued By *</label>
              <input
                value={issuedBy}
                onChange={(e) => setIssuedBy(e.target.value)}
                placeholder="Enter staff name"
                style={fieldStyle}
                required
              />
            </div>
          </div>

          <div style={{ marginTop: "22px" }}>
            <label style={labelStyle}>Issuing Method</label>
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
                  borderColor: issueMethod === "manual" ? "#2563eb" : "#d1d5db",
                }}
              >
                Manual Issue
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
                  borderColor: issueMethod === "barcode" ? "#2563eb" : "#d1d5db",
                }}
              >
                <Barcode size={16} style={{ verticalAlign: "middle" }} /> Barcode Issue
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
                <label style={labelStyle}>Item Code *</label>
                <select
                  value={itemId}
                  onChange={(e) => setItemId(e.target.value)}
                  style={fieldStyle}
                  required
                >
                  <option value="">Select Item Code</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.itemCode}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle}>Item Name</label>
                <input
                  value={selectedItem?.name || ""}
                  readOnly
                  placeholder="Automatically displayed"
                  style={{ ...fieldStyle, background: "#f3f4f6" }}
                />
              </div>

              <div>
                <label style={labelStyle}>Available Stock</label>
                <input
                  value={selectedItem?.currentStock ?? ""}
                  readOnly
                  placeholder="Select an item"
                  style={{ ...fieldStyle, background: "#f3f4f6" }}
                />
              </div>

              <div>
                <label style={labelStyle}>Issued Qty *</label>
                <input
                  type="number"
                  min="1"
                  max={selectedItem?.currentStock ?? undefined}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="Enter quantity"
                  style={fieldStyle}
                  required
                />
              </div>
            </div>
          ) : (
            <div style={{ marginTop: "18px" }}>
              <label style={labelStyle}>Scan Barcode *</label>
              <input
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                onKeyDown={handleBarcodeKeyDown}
                placeholder="Scan barcode and press Enter"
                style={fieldStyle}
                autoFocus
              />

              <p style={{ color: "#6b7280", fontSize: "13px" }}>
                Connect a USB barcode scanner or type a barcode and press Enter.
                Scan barcodes for one item at a time.
              </p>

              <div style={{ marginTop: "12px" }}>
                <strong>Scanned Units: {barcodes.length}</strong>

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
                      title="Remove barcode"
                      style={{ border: 0, background: "transparent", cursor: "pointer", color: "#dc2626" }}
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
              <label style={labelStyle}>Issue Reference</label>
              <input
                value={issueReference}
                onChange={(e) => setIssueReference(e.target.value)}
                placeholder="Enter issue reference"
                style={fieldStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Remarks</label>
              <input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter remarks"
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
              {saving ? "Issuing..." : "Issue Stock"}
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
              Clear
            </button>
          </div>
        </form>
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Stock Issue History</h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "12px",
            marginBottom: "18px",
          }}
        >
          <div>
            <label style={labelStyle}>Search</label>
            <div style={{ position: "relative" }}>
              <Search
                size={16}
                style={{ position: "absolute", left: "10px", top: "12px", color: "#6b7280" }}
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search issue, item, outlet..."
                style={{ ...fieldStyle, paddingLeft: "34px" }}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              style={fieldStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              style={fieldStyle}
            />
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "1100px" }}>
            <thead>
              <tr style={{ background: "#f3f4f6", textAlign: "left" }}>
                {[
                  "Issue No.",
                  "Date",
                  "Outlet Code",
                  "Shop Name",
                  "Item Code",
                  "Item Name",
                  "Issued Qty",
                  "Issued By",
                  "Issue Reference",
                  "Remarks",
                  "Method",
                ].map((heading) => (
                  <th key={heading} style={{ padding: "11px", borderBottom: "1px solid #e5e7eb" }}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredIssues.map((issue) => (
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
                      style={{ padding: "11px", borderBottom: "1px solid #e5e7eb" }}
                    >
                      {value ?? ""}
                    </td>
                  ))}
                </tr>
              ))}

              {!loading && filteredIssues.length === 0 && (
                <tr>
                  <td colSpan="11" style={{ padding: "25px", textAlign: "center", color: "#6b7280" }}>
                    No stock issue records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
