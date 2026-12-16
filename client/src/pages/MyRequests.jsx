
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshCw, FileText } from "lucide-react";
import api from "../services/api";

const statusStyles = {
  Pending: "bg-yellow-100 text-yellow-800",
  Approved: "bg-green-100 text-green-800",
  Rejected: "bg-red-100 text-red-800",
  "Partially Issued": "bg-blue-100 text-blue-800",
  Issued: "bg-gray-100 text-gray-800",
};

function formatDate(value) {
  if (!value) return "-";

  let date;

  if (typeof value === "string") {
    date = new Date(value);
  } else if (value._seconds) {
    date = new Date(value._seconds * 1000);
  } else if (value.seconds) {
    date = new Date(value.seconds * 1000);
  } else {
    date = new Date(value);
  }

  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString();
}

export default function MyRequests() {
  const { t } = useTranslation();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/department-requests/my");

      setRequests(response.data.requests || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("myRequests.errors.loadFailed")
      );
    } finally {
      setLoading(false);
    }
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
      ? t(`myRequests.status.${statusKey[status]}`)
      : status || t("myRequests.status.unknown");
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 px-5 py-6 sm:px-7 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div></div>

        <button
          onClick={fetchRequests}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          {t("myRequests.refresh")}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">
          {t("myRequests.loading")}
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-xl bg-white p-10 text-center shadow-sm">
          <FileText
            className="mx-auto mb-3 text-gray-400"
            size={40}
          />

          <h2 className="font-semibold text-gray-700">
            {t("myRequests.empty.title")}
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            {t("myRequests.empty.description")}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {requests.map((request) => (
            <div
              key={request.id}
              className="overflow-hidden rounded-xl bg-white shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
                <div>
                  <h2 className="font-semibold text-gray-800">
                    {t("myRequests.requestBy")}{" "}
                    {request.requestedBy}
                  </h2>

                  <p className="mt-1 text-xs text-gray-500">
                    {t("myRequests.submitted")}:{" "}
                    {formatDate(request.submittedAt)}
                  </p>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    statusStyles[request.status] ||
                    "bg-gray-100 text-gray-700"
                  }`}
                >
                  {getTranslatedStatus(request.status)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 border-b border-gray-100 p-5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="text-xs text-gray-500">
                    {t("myRequests.requiredDate")}
                  </p>

                  <p className="mt-1 text-sm font-medium text-gray-800">
                    {formatDate(request.requiredDate)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    {t("myRequests.purpose")}
                  </p>

                  <p className="mt-1 text-sm font-medium text-gray-800">
                    {request.purpose || "-"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    {t("myRequests.numberOfItems")}
                  </p>

                  <p className="mt-1 text-sm font-medium text-gray-800">
                    {request.items?.length || 0}
                  </p>
                </div>
              </div>

              <div className="p-5">
                <h3 className="mb-3 text-sm font-semibold text-gray-700">
                  {t("myRequests.requestedItems")}
                </h3>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[500px] text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                      <tr>
                        <th className="px-3 py-3">
                          {t("myRequests.table.item")}
                        </th>

                        <th className="px-3 py-3">
                          {t("myRequests.table.unit")}
                        </th>

                        <th className="px-3 py-3 text-right">
                          {t("myRequests.table.requested")}
                        </th>

                        <th className="px-3 py-3 text-right">
                          {t("myRequests.table.approved")}
                        </th>

                        <th className="px-3 py-3 text-right">
                          {t("myRequests.table.issued")}
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {(request.items || []).map((item, index) => (
                        <tr key={item.itemId || index}>
                          <td className="px-3 py-3 font-medium text-gray-800">
                            {item.itemName}
                          </td>

                          <td className="px-3 py-3 text-gray-600">
                            {item.unit || "-"}
                          </td>

                          <td className="px-3 py-3 text-right">
                            {item.requestedQuantity}
                          </td>

                          <td className="px-3 py-3 text-right">
                            {item.approvedQuantity ?? "-"}
                          </td>

                          <td className="px-3 py-3 text-right">
                            {item.issuedQuantity ?? 0}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {request.remarks && (
                <div className="border-t border-gray-100 px-5 py-4">
                  <p className="text-xs font-medium text-gray-500">
                    {t("myRequests.yourRemarks")}
                  </p>

                  <p className="mt-1 text-sm text-gray-700">
                    {request.remarks}
                  </p>
                </div>
              )}

              {request.adminComment && (
                <div className="border-t border-blue-100 bg-blue-50 px-5 py-4">
                  <p className="text-xs font-semibold text-blue-700">
                    {t("myRequests.administratorComment")}
                  </p>

                  <p className="mt-1 text-sm text-blue-800">
                    {request.adminComment}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
