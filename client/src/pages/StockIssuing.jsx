
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  CheckCircle,
  ClipboardList,
  Eye,
  PackageCheck,
  RefreshCw,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import api from "../services/api";

const today = new Date().toISOString().split("T")[0];

function formatDate(value, language) {
  if (!value) return "-";

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-");
    return language === "zh"
      ? `${year}/${month}/${day}`
      : `${day}/${month}/${year}`;
  }

  const date = value?.toDate ? value.toDate() : new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString(language === "zh" ? "zh-CN" : "en-GB");
}

export default function StockIssuing() {
  const { t, i18n } = useTranslation();
  const language = i18n.language?.startsWith("zh") ? "zh" : "en";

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

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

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

    return records.filter((record) =>
      [
        record.issueNumber,
        record.issuedTo,
        record.department,
        record.requestId,
        record.purpose,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [records, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRecords.length / itemsPerPage)
  );

  const paginatedRecords = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredRecords.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredRecords, currentPage, itemsPerPage]);

  const firstItem =
    filteredRecords.length === 0
      ? 0
      : (currentPage - 1) * itemsPerPage + 1;

  const lastItem = Math.min(
    currentPage * itemsPerPage,
    filteredRecords.length
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, itemsPerPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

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
          t("stockIssuing.errors.load")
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
      return t("stockIssuing.validation.selectRequest");
    }

    if (!issueDate) {
      return t("stockIssuing.validation.issueDate");
    }

    if (!issuedTo.trim()) {
      return t("stockIssuing.validation.issuedTo");
    }

    const selectedLines = (selectedRequest.items || []).filter(
      (item) => Number(quantities[item.itemId]) > 0
    );

    if (selectedLines.length === 0) {
      return t("stockIssuing.validation.quantityRequired");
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
        return t("stockIssuing.validation.invalidQuantity", {
          item: line.itemName,
        });
      }

      if (quantity > remaining) {
        return t("stockIssuing.validation.exceedsRemaining", {
          item: line.itemName,
          quantity: remaining,
        });
      }

      if (quantity > availableStock) {
        return t("stockIssuing.validation.insufficientStock", {
          item: line.itemName,
          quantity: availableStock,
        });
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
      t("stockIssuing.confirmIssue")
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
        t("stockIssuing.success", {
          issueNumber: issueNumber
            ? ` (${t("stockIssuing.issueNumber")}: ${issueNumber})`
            : "",
        })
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
          t("stockIssuing.errors.submit")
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
        {t("stockIssuing.loading")}
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 px-5 py-6 sm:px-7 lg:px-10">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div />
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <RefreshCw size={16} />
          {t("stockIssuing.actions.refresh")}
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
              <p className="text-sm text-gray-500">
                {t("stockIssuing.summary.totalRecords")}
              </p>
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
              <p className="text-sm text-gray-500">
                {t("stockIssuing.summary.totalQuantity")}
              </p>
              <p className="mt-1 text-2xl font-bold text-gray-800">
                {totalIssuedQuantity.toLocaleString(
                  language === "zh" ? "zh-CN" : "en-GB"
                )}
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
            {t("stockIssuing.form.title")}
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {t("stockIssuing.form.description")}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              {t("stockIssuing.form.approvedRequest")} *
            </label>

            <select
              value={selectedRequestId}
              onChange={(event) => handleRequestChange(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="">
                {t("stockIssuing.form.selectRequest")}
              </option>
              {requests.map((request) => (
                <option key={request.id} value={request.id}>
                  {request.requestNumber || request.id} —{" "}
                  {request.departmentName || t("stockIssuing.labels.department")} — {request.status}
                </option>
              ))}
            </select>

            {requests.length === 0 && (
              <p className="mt-2 text-sm text-amber-700">
                {t("stockIssuing.form.noRequests")}
              </p>
            )}
          </div>

          {selectedRequest && (
            <>
              <div className="grid grid-cols-1 gap-4 rounded-lg bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="text-xs text-gray-500">
                    {t("stockIssuing.labels.department")}
                  </p>
                  <p className="mt-1 font-medium text-gray-800">
                    {selectedRequest.departmentName || "-"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    {t("stockIssuing.labels.requestedBy")}
                  </p>
                  <p className="mt-1 font-medium text-gray-800">
                    {selectedRequest.requestedBy || "-"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    {t("stockIssuing.labels.requiredDate")}
                  </p>
                  <p className="mt-1 font-medium text-gray-800">
                    {formatDate(selectedRequest.requiredDate, language)}
                  </p>
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <p className="text-xs text-gray-500">
                    {t("stockIssuing.labels.purpose")}
                  </p>
                  <p className="mt-1 text-sm text-gray-800">
                    {selectedRequest.purpose || "-"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    {t("stockIssuing.form.issueDate")} *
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
                    {t("stockIssuing.form.issuedTo")} *
                  </label>
                  <input
                    type="text"
                    value={issuedTo}
                    onChange={(event) => setIssuedTo(event.target.value)}
                    placeholder={t("stockIssuing.form.issuedToPlaceholder")}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-semibold text-gray-800">
                  {t("stockIssuing.form.approvedItems")}
                </h3>

                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                      <tr>
                        <th className="px-4 py-3 font-medium">{t("stockIssuing.table.item")}</th>
                        <th className="px-4 py-3 font-medium">{t("stockIssuing.table.unit")}</th>
                        <th className="px-4 py-3 text-right font-medium">{t("stockIssuing.table.approved")}</th>
                        <th className="px-4 py-3 text-right font-medium">{t("stockIssuing.table.previouslyIssued")}</th>
                        <th className="px-4 py-3 text-right font-medium">{t("stockIssuing.table.remaining")}</th>
                        <th className="px-4 py-3 text-right font-medium">{t("stockIssuing.table.availableStock")}</th>
                        <th className="px-4 py-3 font-medium">{t("stockIssuing.table.issueNow")}</th>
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
                                  handleQuantityChange(line.itemId, event.target.value)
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
                          <td colSpan="7" className="px-4 py-6 text-center text-gray-500">
                            {t("stockIssuing.form.noOutstandingItems")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <p className="mt-2 text-xs text-gray-500">
                  {t("stockIssuing.form.quantityHelp")}
                </p>
              </div>

              <div className="flex flex-col justify-end gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => handleRequestChange("")}
                  className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  {t("stockIssuing.actions.clearSelection")}
                </button>

                <button
                  type="submit"
                  disabled={submitting || selectedRequestItems.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <PackageCheck size={17} />
                  {submitting
                    ? t("stockIssuing.actions.issuing")
                    : t("stockIssuing.actions.confirmIssue")}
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
              {t("stockIssuing.history.title")}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {t("stockIssuing.history.description")}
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
              placeholder={t("stockIssuing.history.searchPlaceholder")}
              className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-5 py-3 font-medium">{t("stockIssuing.history.issueNumber")}</th>
                <th className="px-5 py-3 font-medium">{t("stockIssuing.history.issueDate")}</th>
                <th className="px-5 py-3 font-medium">{t("stockIssuing.labels.department")}</th>
                <th className="px-5 py-3 font-medium">{t("stockIssuing.labels.issuedTo")}</th>
                <th className="px-5 py-3 text-right font-medium">{t("stockIssuing.history.totalQuantity")}</th>
                <th className="px-5 py-3 text-center font-medium">{t("stockIssuing.history.details")}</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {paginatedRecords.map((record) => {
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
                      {formatDate(record.issueDate, language)}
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
                        {t("stockIssuing.history.view")}
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-5 py-10 text-center text-gray-500">
                    {t("stockIssuing.history.noRecords")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-4 border-t border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
            <span>{t("stockIssuing.pagination.rowsPerPage")}</span>
            <select
              value={itemsPerPage}
              onChange={(event) => setItemsPerPage(Number(event.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span className="sm:ml-2">
              {t("stockIssuing.pagination.showing", {
                first: firstItem,
                last: lastItem,
                total: filteredRecords.length,
              })}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage === 1}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              {t("stockIssuing.pagination.previous")}
            </button>

            {Array.from({ length: totalPages }, (_, index) => index + 1)
              .filter(
                (page) =>
                  page === 1 ||
                  page === totalPages ||
                  Math.abs(page - currentPage) <= 1
              )
              .map((page, index, pages) => (
                <span key={page} className="flex items-center gap-1">
                  {index > 0 && pages[index - 1] !== page - 1 && (
                    <span className="px-1 text-gray-400">...</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`min-w-9 rounded-lg px-3 py-2 text-sm ${
                      currentPage === page
                        ? "bg-blue-600 text-white"
                        : "border border-gray-300 text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {page}
                  </button>
                </span>
              ))}

            <button
              type="button"
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
              disabled={currentPage === totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("stockIssuing.pagination.next")}
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 p-5">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">
                  {t("stockIssuing.details.title")}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {selectedRecord.issueNumber || selectedRecord.id}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                aria-label={t("stockIssuing.actions.closeDetails")}
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div>
                <p className="text-xs text-gray-500">
                  {t("stockIssuing.form.issueDate")}
                </p>
                <p className="mt-1 font-medium">
                  {formatDate(selectedRecord.issueDate, language)}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  {t("stockIssuing.labels.department")}
                </p>
                <p className="mt-1 font-medium">
                  {selectedRecord.department || "-"}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  {t("stockIssuing.labels.issuedTo")}
                </p>
                <p className="mt-1 font-medium">
                  {selectedRecord.issuedTo || "-"}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  {t("stockIssuing.details.requestId")}
                </p>
                <p className="mt-1 break-all font-medium">
                  {selectedRecord.requestId || "-"}
                </p>
              </div>

              <div className="sm:col-span-2">
                <p className="text-xs text-gray-500">
                  {t("stockIssuing.labels.purpose")}
                </p>
                <p className="mt-1 font-medium">
                  {selectedRecord.purpose || "-"}
                </p>
              </div>
            </div>

            <div className="px-5 pb-5">
              <h3 className="mb-3 font-semibold text-gray-800">
                {t("stockIssuing.details.issuedItems")}
              </h3>

              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-4 py-3 font-medium">{t("stockIssuing.table.item")}</th>
                      <th className="px-4 py-3 font-medium">{t("stockIssuing.table.unit")}</th>
                      <th className="px-4 py-3 text-right font-medium">{t("stockIssuing.details.quantity")}</th>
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
                {t("stockIssuing.actions.close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
