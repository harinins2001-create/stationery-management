
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle,
  ClipboardList,
  Eye,
  PackageCheck,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import api from "../services/api";

const today = new Date().toISOString().split("T")[0];

function formatDate(value) {
  if (!value) return "-";

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-");
    return `${day}/${month}/${year}`;
  }

  const date = value?.toDate ? value.toDate() : new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString();
}

function getDateValue(value) {
  if (!value) return null;
  if (value?.toDate) return value.toDate();
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`);
  }
  return new Date(value);
}

function getStatusClass(status) {
  switch (status) {
    case "Issued":
      return "bg-green-100 text-green-700";
    case "Partially Issued":
      return "bg-blue-100 text-blue-700";
    case "Approved":
      return "bg-amber-100 text-amber-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

export default function StockIssuing() {
  const [requests, setRequests] = useState([]);
  const [items, setItems] = useState([]);
  const [records, setRecords] = useState([]);

  const [selectedRequestId, setSelectedRequestId] = useState("");
  const [issueDate, setIssueDate] = useState(today);
  const [issuedTo, setIssuedTo] = useState("");
  const [quantities, setQuantities] = useState({});

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [selectedRecord, setSelectedRecord] = useState(null);

  const selectedRequest = useMemo(
    () => requests.find((request) => request.id === selectedRequestId),
    [requests, selectedRequestId]
  );

  const activeItems = useMemo(
    () => items.filter((item) => item.isActive !== false && !item.isDeleted),
    [items]
  );

  const itemMap = useMemo(
    () => new Map(activeItems.map((item) => [item.id, item])),
    [activeItems]
  );

  const totalIssuedQuantity = useMemo(
    () =>
      records.reduce(
        (total, record) =>
          total +
          (record.items || []).reduce(
            (sum, item) => sum + Number(item.quantity || 0),
            0
          ),
        0
      ),
    [records]
  );

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return records;

    return records.filter((record) => {
      return [
        record.issueNumber,
        record.issuedTo,
        record.department,
        record.requestId,
        record.purpose,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [records, search]);

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [requestsResponse, itemsResponse, recordsResponse] =
        await Promise.all([
          api.get("/api/stock-issuing/pending-requests"),
          api.get("/api/items"),
          api.get("/api/stock-issuing"),
        ]);

      const requestData =
        requestsResponse.data.requests || requestsResponse.data;

      const itemData = itemsResponse.data.items || itemsResponse.data;

      const recordData =
        recordsResponse.data.records || recordsResponse.data;

      setRequests(Array.isArray(requestData) ? requestData : []);
      setItems(Array.isArray(itemData) ? itemData : []);
      setRecords(Array.isArray(recordData) ? recordData : []);
    } catch (err) {
      console.error("Error loading stock issuing data:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load stock issuing information. Please refresh the page."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function handleRequestChange(requestId) {
    setSelectedRequestId(requestId);
    setSuccess("");
    setError("");
    setQuantities({});

    const request = requests.find((entry) => entry.id === requestId);

    setIssuedTo(request?.requestedBy || "");
  }

  function handleQuantityChange(itemId, value) {
    setQuantities((previous) => ({
      ...previous,
      [itemId]: value,
    }));
  }

  function validateIssue() {
    if (!selectedRequest) {
      return "Please select an approved department request.";
    }

    if (!issueDate) {
      return "Please select the issue date.";
    }

    if (!issuedTo.trim()) {
      return "Please enter the name of the person receiving the stationery.";
    }

    const selectedLines = (selectedRequest.items || []).filter(
      (item) => Number(quantities[item.itemId]) > 0
    );

    if (selectedLines.length === 0) {
      return "Please enter at least one issue quantity.";
    }

    for (const line of selectedLines) {
      const quantity = Number(quantities[line.itemId]);
      const remaining = Number(line.remainingQuantity || 0);
      const inventoryItem = itemMap.get(line.itemId);
      const availableStock =
        Number(inventoryItem?.openingStock || 0) +
        Number(inventoryItem?.receivedIn || 0) -
        Number(inventoryItem?.issuedOut || 0);

      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        return `Enter a valid whole-number quantity for ${line.itemName}.`;
      }

      if (quantity > remaining) {
        return `The issue quantity for ${line.itemName} cannot exceed the remaining approved quantity (${remaining}).`;
      }

      if (quantity > availableStock) {
        return `Insufficient stock for ${line.itemName}. Available stock: ${availableStock}.`;
      }
    }

    return "";
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const validationMessage = validateIssue();

    if (validationMessage) {
      setError(validationMessage);
      return;
    }

    const issueItems = selectedRequest.items
      .filter((item) => Number(quantities[item.itemId]) > 0)
      .map((item) => ({
        itemId: item.itemId,
        quantity: Number(quantities[item.itemId]),
      }));

    const confirmed = window.confirm(
      "Are you sure you want to issue the selected stationery quantities? Stock will be deducted."
    );

    if (!confirmed) return;

    setSubmitting(true);

    try {
      const response = await api.post("/api/stock-issuing", {
        requestId: selectedRequest.id,
        issueDate,
        issuedTo: issuedTo.trim(),
        items: issueItems,
      });

      const issueNumber = response.data.issueNumber || "";

      setSuccess(
        `Stock issued successfully${issueNumber ? ` (Issue No: ${issueNumber})` : ""}.`
      );

      setSelectedRequestId("");
      setIssuedTo("");
      setQuantities({});
      setIssueDate(today);

      await loadData();
    } catch (err) {
      console.error("Error issuing stock:", err);
      setError(
        err.response?.data?.message ||
          "Unable to issue stock. Please check the quantities and try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const selectedRequestItems = selectedRequest?.items || [];

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin" />
        Loading stock issuing information...
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 px-5 py-6 sm:px-7 lg:px-10">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle size={18} className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Issue Records</p>
              <p className="mt-1 text-2xl font-bold text-gray-800">
                {records.length}
              </p>
            </div>
            <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
              <ClipboardList size={24} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Quantity Issued</p>
              <p className="mt-1 text-2xl font-bold text-gray-800">
                {totalIssuedQuantity.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg bg-green-50 p-3 text-green-600">
              <PackageCheck size={24} />
            </div>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-200 p-5">
          <h2 className="text-lg font-semibold text-gray-800">
            Issue Against Department Request
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Select an approved request and enter the quantities being issued now.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Approved Department Request *
            </label>

            <select
              value={selectedRequestId}
              onChange={(event) => handleRequestChange(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Select a request</option>

              {requests.map((request) => (
                <option key={request.id} value={request.id}>
                  {request.requestNumber || request.id} —{" "}
                  {request.departmentName || "Department"} —{" "}
                  {request.status}
                </option>
              ))}
            </select>

            {requests.length === 0 && (
              <p className="mt-2 text-sm text-amber-700">
                There are currently no approved requests with quantities remaining to be issued.
              </p>
            )}
          </div>

          {selectedRequest && (
            <>
              <div className="grid grid-cols-1 gap-4 rounded-lg bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="text-xs text-gray-500">Department</p>
                  <p className="mt-1 font-medium text-gray-800">
                    {selectedRequest.departmentName || "-"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Requested By</p>
                  <p className="mt-1 font-medium text-gray-800">
                    {selectedRequest.requestedBy || "-"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Required Date</p>
                  <p className="mt-1 font-medium text-gray-800">
                    {formatDate(selectedRequest.requiredDate)}
                  </p>
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <p className="text-xs text-gray-500">Purpose</p>
                  <p className="mt-1 text-sm text-gray-800">
                    {selectedRequest.purpose || "-"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Issue Date *
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(event) => setIssueDate(event.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Issued To *
                  </label>
                  <input
                    type="text"
                    value={issuedTo}
                    onChange={(event) => setIssuedTo(event.target.value)}
                    placeholder="Name of person receiving stationery"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-semibold text-gray-800">
                  Approved Items and Issue Quantities
                </h3>

                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                      <tr>
                        <th className="px-4 py-3 font-medium">Item</th>
                        <th className="px-4 py-3 font-medium">Unit</th>
                        <th className="px-4 py-3 text-right font-medium">
                          Approved
                        </th>
                        <th className="px-4 py-3 text-right font-medium">
                          Previously Issued
                        </th>
                        <th className="px-4 py-3 text-right font-medium">
                          Remaining
                        </th>
                        <th className="px-4 py-3 text-right font-medium">
                          Available Stock
                        </th>
                        <th className="px-4 py-3 font-medium">
                          Issue Now
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {selectedRequestItems.map((line) => {
                        const inventoryItem = itemMap.get(line.itemId);

                        const availableStock =
                          Number(inventoryItem?.openingStock || 0) +
                          Number(inventoryItem?.receivedIn || 0) -
                          Number(inventoryItem?.issuedOut || 0);

                        const remaining = Number(line.remainingQuantity || 0);

                        return (
                          <tr key={line.itemId}>
                            <td className="px-4 py-3 font-medium text-gray-800">
                              {line.itemName}
                            </td>

                            <td className="px-4 py-3 text-gray-600">
                              {line.unit || "-"}
                            </td>

                            <td className="px-4 py-3 text-right">
                              {line.approvedQuantity ?? 0}
                            </td>

                            <td className="px-4 py-3 text-right">
                              {line.issuedQuantity ?? 0}
                            </td>

                            <td className="px-4 py-3 text-right font-semibold text-blue-700">
                              {remaining}
                            </td>

                            <td className="px-4 py-3 text-right">
                              {availableStock}
                            </td>

                            <td className="px-4 py-3">
                              <input
                                type="number"
                                min="0"
                                max={Math.min(remaining, availableStock)}
                                step="1"
                                value={quantities[line.itemId] ?? ""}
                                onChange={(event) =>
                                  handleQuantityChange(
                                    line.itemId,
                                    event.target.value
                                  )
                                }
                                placeholder="0"
                                className="w-24 rounded-lg border border-gray-300 px-2 py-2 text-right focus:border-blue-500 focus:outline-none"
                              />
                            </td>
                          </tr>
                        );
                      })}

                      {selectedRequestItems.length === 0 && (
                        <tr>
                          <td
                            colSpan="7"
                            className="px-4 py-6 text-center text-gray-500"
                          >
                            No outstanding items are available for this request.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <p className="mt-2 text-xs text-gray-500">
                  You may issue all or part of the remaining approved quantities. Leave an item at zero if it is not being issued now.
                </p>
              </div>

              <div className="flex flex-col justify-end gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => handleRequestChange("")}
                  className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Clear Selection
                </button>

                <button
                  type="submit"
                  disabled={submitting || selectedRequestItems.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <PackageCheck size={17} />
                  {submitting ? "Issuing Stock..." : "Confirm Stock Issue"}
                </button>
              </div>
            </>
          )}
        </form>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              Stock Issue History
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Previously recorded stock issues.
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search issue history..."
              className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-5 py-3 font-medium">Issue Number</th>
                <th className="px-5 py-3 font-medium">Issue Date</th>
                <th className="px-5 py-3 font-medium">Department</th>
                <th className="px-5 py-3 font-medium">Issued To</th>
                <th className="px-5 py-3 text-right font-medium">
                  Total Quantity
                </th>
                <th className="px-5 py-3 text-center font-medium">Details</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredRecords.map((record) => {
                const totalQuantity = (record.items || []).reduce(
                  (sum, item) => sum + Number(item.quantity || 0),
                  0
                );

                return (
                  <tr key={record.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 font-medium text-gray-800">
                      {record.issueNumber || record.id}
                    </td>

                    <td className="px-5 py-3 text-gray-600">
                      {formatDate(record.issueDate)}
                    </td>

                    <td className="px-5 py-3 text-gray-600">
                      {record.department || "-"}
                    </td>

                    <td className="px-5 py-3 text-gray-600">
                      {record.issuedTo || "-"}
                    </td>

                    <td className="px-5 py-3 text-right font-medium">
                      {totalQuantity}
                    </td>

                    <td className="px-5 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedRecord(record)}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-blue-600 hover:bg-blue-50"
                      >
                        <Eye size={16} />
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredRecords.length === 0 && (
                <tr>
                  <td
                    colSpan="6"
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    No stock issue records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 p-5">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">
                  Stock Issue Details
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {selectedRecord.issueNumber || selectedRecord.id}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                aria-label="Close details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div>
                <p className="text-xs text-gray-500">Issue Date</p>
                <p className="mt-1 font-medium">
                  {formatDate(selectedRecord.issueDate)}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">Department</p>
                <p className="mt-1 font-medium">
                  {selectedRecord.department || "-"}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">Issued To</p>
                <p className="mt-1 font-medium">
                  {selectedRecord.issuedTo || "-"}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">Request ID</p>
                <p className="mt-1 break-all font-medium">
                  {selectedRecord.requestId || "-"}
                </p>
              </div>

              <div className="sm:col-span-2">
                <p className="text-xs text-gray-500">Purpose</p>
                <p className="mt-1 font-medium">
                  {selectedRecord.purpose || "-"}
                </p>
              </div>
            </div>

            <div className="px-5 pb-5">
              <h3 className="mb-3 font-semibold text-gray-800">
                Issued Items
              </h3>

              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-4 py-3 font-medium">Item</th>
                      <th className="px-4 py-3 font-medium">Unit</th>
                      <th className="px-4 py-3 text-right font-medium">
                        Quantity
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {(selectedRecord.items || []).map((item, index) => (
                      <tr key={item.itemId || index}>
                        <td className="px-4 py-3">{item.itemName || "-"}</td>
                        <td className="px-4 py-3">{item.unit || "-"}</td>
                        <td className="px-4 py-3 text-right">
                          {item.quantity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end border-t border-gray-200 p-5">
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="rounded-lg bg-gray-100 px-5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
