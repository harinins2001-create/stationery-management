import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ClipboardList,
  RefreshCw,
  CheckCircle,
  XCircle,
} from "lucide-react";
import api from "../services/api";

export default function AdminRequests() {
  const { t } = useTranslation();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [processingId, setProcessingId] = useState(null);

  const [approvalData, setApprovalData] = useState({});

  const fetchRequests = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/department-requests");
      const fetchedRequests = response.data.requests || [];

      setRequests(fetchedRequests);

      setApprovalData((previous) => {
        const updated = { ...previous };

        fetchedRequests.forEach((request) => {
          if (!updated[request.id]) {
            updated[request.id] = {
              items: (request.items || []).map((item) => ({
                itemId: item.itemId,
                approvedQuantity: item.requestedQuantity,
              })),
              adminComment: "",
            };
          }
        });

        return updated;
      });
    } catch (err) {
      console.error("Failed to fetch department requests:", err);
      setError(
        err.response?.data?.message ||
          t("adminRequests.errors.loadFailed")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const updateApprovedQuantity = (requestId, itemId, quantity) => {
    setApprovalData((previous) => ({
      ...previous,
      [requestId]: {
        ...previous[requestId],
        items: previous[requestId].items.map((item) =>
          item.itemId === itemId
            ? {
                ...item,
                approvedQuantity:
                  quantity === "" ? "" : Number(quantity),
              }
            : item
        ),
      },
    }));
  };

  const updateAdminComment = (requestId, comment) => {
    setApprovalData((previous) => ({
      ...previous,
      [requestId]: {
        ...previous[requestId],
        adminComment: comment,
      },
    }));
  };

  const reviewRequest = async (request, status) => {
    const data = approvalData[request.id];

    if (!data) return;

    if (status === "Approved") {
      const validItems = data.items.every((approval) => {
        const requestedItem = request.items.find(
          (item) => item.itemId === approval.itemId
        );

        return (
          requestedItem &&
          Number.isSafeInteger(approval.approvedQuantity) &&
          approval.approvedQuantity >= 0 &&
          approval.approvedQuantity <=
            requestedItem.requestedQuantity
        );
      });

      if (!validItems) {
        setActionError(
          t("adminRequests.errors.invalidApprovedQuantity")
        );
        return;
      }

      if (!data.items.some((item) => item.approvedQuantity > 0)) {
        setActionError(
          t("adminRequests.errors.approveAtLeastOne")
        );
        return;
      }
    }

    if (status === "Rejected" && !data.adminComment.trim()) {
      setActionError(
        t("adminRequests.errors.rejectionReasonRequired")
      );
      return;
    }

    const confirmed = window.confirm(
      status === "Approved"
        ? t("adminRequests.confirm.approve")
        : t("adminRequests.confirm.reject")
    );

    if (!confirmed) return;

    try {
      setProcessingId(request.id);
      setActionError("");

      await api.patch(
        `/api/department-requests/${request.id}/review`,
        {
          status,
          items:
            status === "Approved" ? data.items : undefined,
          adminComment: data.adminComment.trim(),
        }
      );

      await fetchRequests();
    } catch (err) {
      console.error("Request review failed:", err);

      setActionError(
        err.response?.data?.message ||
          t("adminRequests.errors.updateFailed")
      );
    } finally {
      setProcessingId(null);
    }
  };

  const formatDate = (date) => {
    if (!date) return "—";

    if (date._seconds) {
      return new Date(date._seconds * 1000).toLocaleDateString();
    }

    if (date.seconds) {
      return new Date(date.seconds * 1000).toLocaleDateString();
    }

    const parsed = new Date(date);

    return Number.isNaN(parsed.getTime())
      ? "—"
      : parsed.toLocaleDateString();
  };

  const statusStyle = (status) => {
    const styles = {
      Pending: "bg-yellow-100 text-yellow-800",
      Approved: "bg-green-100 text-green-800",
      Rejected: "bg-red-100 text-red-800",
      "Partially Issued": "bg-blue-100 text-blue-800",
      Issued: "bg-gray-100 text-gray-700",
    };

    return styles[status] || "bg-gray-100 text-gray-700";
  };

  const getTranslatedStatus = (status) => {
    const statusKey = {
      Pending: "pending",
      Approved: "approved",
      Rejected: "rejected",
      "Partially Issued": "partiallyIssued",
      Issued: "issued",
    };

    return statusKey[status]
      ? t(`adminRequests.status.${statusKey[status]}`)
      : status || t("adminRequests.status.pending");
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 px-5 py-6 sm:px-7 lg:px-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div></div>

        <button
          onClick={fetchRequests}
          disabled={loading || processingId !== null}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          {t("adminRequests.refresh")}
        </button>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
            <ClipboardList size={22} />
          </div>

          <div>
            <p className="text-sm text-gray-500">
              {t("adminRequests.totalRequests")}
            </p>

            <p className="text-2xl font-bold text-gray-800">
              {requests.length}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {actionError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-500">
          {t("adminRequests.loading")}
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
          <ClipboardList
            size={36}
            className="mx-auto mb-3 text-gray-300"
          />

          <p className="font-medium text-gray-700">
            {t("adminRequests.empty.title")}
          </p>

          <p className="mt-1 text-sm text-gray-500">
            {t("adminRequests.empty.description")}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {requests.map((request) => {
            const editable = request.status === "Pending";
            const data = approvalData[request.id];

            return (
              <div
                key={request.id}
                className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"
              >
                <div className="flex flex-col gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-800">
                      {request.departmentName ||
                        t("adminRequests.department")}
                    </h2>

                    <p className="mt-1 text-sm text-gray-500">
                      {t("adminRequests.requestedBy")}:{" "}
                      {request.requestedBy || "—"}
                    </p>

                    <p className="text-sm text-gray-500">
                      {t("adminRequests.submitted")}:{" "}
                      {formatDate(request.submittedAt)}
                    </p>
                  </div>

                  <span
                    className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(
                      request.status
                    )}`}
                  >
                    {getTranslatedStatus(request.status)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
                  <div>
                    <p className="text-xs font-medium uppercase text-gray-400">
                      {t("adminRequests.requiredDate")}
                    </p>

                    <p className="mt-1 text-sm text-gray-800">
                      {formatDate(request.requiredDate)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium uppercase text-gray-400">
                      {t("adminRequests.departmentEmail")}
                    </p>

                    <p className="mt-1 break-all text-sm text-gray-800">
                      {request.requesterEmail || "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium uppercase text-gray-400">
                      {t("adminRequests.requestId")}
                    </p>

                    <p className="mt-1 break-all text-sm text-gray-800">
                      {request.id}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <p className="mb-2 text-xs font-medium uppercase text-gray-400">
                    {t("adminRequests.purpose")}
                  </p>

                  <p className="mb-4 text-sm text-gray-700">
                    {request.purpose || "—"}
                  </p>

                  {request.remarks && (
                    <>
                      <p className="mb-2 text-xs font-medium uppercase text-gray-400">
                        {t("adminRequests.departmentRemarks")}
                      </p>

                      <p className="mb-4 text-sm text-gray-700">
                        {request.remarks}
                      </p>
                    </>
                  )}

                  <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="min-w-full divide-y divide-gray-200 text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left font-semibold text-gray-600">
                            {t("adminRequests.table.item")}
                          </th>

                          <th className="px-4 py-3 text-left font-semibold text-gray-600">
                            {t("adminRequests.table.unit")}
                          </th>

                          <th className="px-4 py-3 text-right font-semibold text-gray-600">
                            {t("adminRequests.table.requested")}
                          </th>

                          <th className="px-4 py-3 text-right font-semibold text-gray-600">
                            {t("adminRequests.table.approvedQuantity")}
                          </th>

                          <th className="px-4 py-3 text-right font-semibold text-gray-600">
                            {t("adminRequests.table.issued")}
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-100">
                        {(request.items || []).map((item, index) => {
                          const approval = data?.items.find(
                            (entry) => entry.itemId === item.itemId
                          );

                          return (
                            <tr key={`${item.itemId}-${index}`}>
                              <td className="px-4 py-3 text-gray-800">
                                {item.itemName}
                              </td>

                              <td className="px-4 py-3 text-gray-600">
                                {item.unit || "—"}
                              </td>

                              <td className="px-4 py-3 text-right text-gray-800">
                                {item.requestedQuantity}
                              </td>

                              <td className="px-4 py-3 text-right">
                                {editable ? (
                                  <input
                                    type="number"
                                    min="0"
                                    max={item.requestedQuantity}
                                    step="1"
                                    value={
                                      approval?.approvedQuantity ?? ""
                                    }
                                    onChange={(e) =>
                                      updateApprovedQuantity(
                                        request.id,
                                        item.itemId,
                                        e.target.value
                                      )
                                    }
                                    disabled={
                                      processingId === request.id
                                    }
                                    className="w-24 rounded-lg border border-gray-300 px-2 py-2 text-right outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                  />
                                ) : (
                                  <span className="text-gray-800">
                                    {item.approvedQuantity ?? "—"}
                                  </span>
                                )}
                              </td>

                              <td className="px-4 py-3 text-right text-gray-800">
                                {item.issuedQuantity ?? 0}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {editable && data && (
                    <div className="mt-5 space-y-4">
                      <div>
                        <label className="mb-2 block text-sm font-medium text-gray-700">
                          {t("adminRequests.administratorComment")}
                        </label>

                        <textarea
                          rows="3"
                          maxLength="1000"
                          value={data.adminComment}
                          onChange={(e) =>
                            updateAdminComment(
                              request.id,
                              e.target.value
                            )
                          }
                          disabled={processingId === request.id}
                          placeholder={t(
                            "adminRequests.commentPlaceholder"
                          )}
                          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />

                        <p className="mt-1 text-right text-xs text-gray-400">
                          {data.adminComment.length}/1000
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-3">
                        <button
                          onClick={() =>
                            reviewRequest(request, "Approved")
                          }
                          disabled={processingId === request.id}
                          className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                        >
                          <CheckCircle size={16} />

                          {processingId === request.id
                            ? t("adminRequests.processing")
                            : t("adminRequests.approveRequest")}
                        </button>

                        <button
                          onClick={() =>
                            reviewRequest(request, "Rejected")
                          }
                          disabled={processingId === request.id}
                          className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          <XCircle size={16} />
                          {t("adminRequests.rejectRequest")}
                        </button>
                      </div>
                    </div>
                  )}

                  {!editable && (
                    <div className="mt-4 rounded-lg bg-gray-50 p-3">
                      <p className="text-xs font-semibold uppercase text-gray-400">
                        {t("adminRequests.administratorComment")}
                      </p>

                      <p className="mt-1 text-sm text-gray-700">
                        {request.adminComment ||
                          t("adminRequests.noComment")}
                      </p>

                      <p className="mt-2 text-xs text-gray-500">
                        {t("adminRequests.reviewedBy")}:{" "}
                        {request.reviewedBy || "—"}
                      </p>

                      <p className="text-xs text-gray-500">
                        {t("adminRequests.reviewedOn")}:{" "}
                        {formatDate(request.reviewedAt)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}