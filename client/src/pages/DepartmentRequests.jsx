
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2, Send } from "lucide-react";
import api from "../services/api";

export default function DepartmentRequests() {
  const { t } = useTranslation();

  const [catalogue, setCatalogue] = useState([]);
  const [requestedBy, setRequestedBy] = useState("");
  const [requiredDate, setRequiredDate] = useState("");
  const [purpose, setPurpose] = useState("");
  const [remarks, setRemarks] = useState("");
  const [requestItems, setRequestItems] = useState([
    { itemId: "", quantity: 1 },
  ]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetchCatalogue();
  }, []);

  const fetchCatalogue = async () => {
    try {
      setLoading(true);
      const response = await api.get("/api/department-requests/items");
      setCatalogue(response.data.items || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("departmentRequests.errors.catalogueLoadFailed")
      );
    } finally {
      setLoading(false);
    }
  };

  const addItem = () => {
    setRequestItems([...requestItems, { itemId: "", quantity: 1 }]);
  };

  const removeItem = (index) => {
    setRequestItems(requestItems.filter((_, i) => i !== index));
  };

  const updateItem = (index, field, value) => {
    setRequestItems((previous) =>
      previous.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!requestedBy.trim() || !requiredDate || !purpose.trim()) {
      setError(t("departmentRequests.errors.requiredFields"));
      return;
    }

    if (requestItems.length === 0) {
      setError(t("departmentRequests.errors.addAtLeastOneItem"));
      return;
    }

    const invalidItem = requestItems.some(
      (item) =>
        !item.itemId ||
        !Number.isSafeInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0
    );

    if (invalidItem) {
      setError(t("departmentRequests.errors.invalidItemQuantity"));
      return;
    }

    const selectedIds = requestItems.map((item) => item.itemId);

    if (new Set(selectedIds).size !== selectedIds.length) {
      setError(t("departmentRequests.errors.duplicateItems"));
      return;
    }

    try {
      setSubmitting(true);

      await api.post("/api/department-requests", {
        requestedBy: requestedBy.trim(),
        requiredDate,
        purpose: purpose.trim(),
        remarks: remarks.trim(),
        items: requestItems.map((item) => ({
          itemId: item.itemId,
          quantity: Number(item.quantity),
        })),
      });

      setSuccess(t("departmentRequests.success.submitted"));

      setRequestedBy("");
      setRequiredDate("");
      setPurpose("");
      setRemarks("");
      setRequestItems([{ itemId: "", quantity: 1 }]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("departmentRequests.errors.submitFailed")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const today = new Date();

  const localToday = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 px-5 py-6 sm:px-7 lg:px-10">
      <div></div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">
          {t("departmentRequests.loading")}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="mb-5 text-lg font-semibold text-gray-800">
              {t("departmentRequests.requestInformation")}
            </h2>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {t("departmentRequests.requestedBy")}{" "}
                  <span className="text-red-500">*</span>
                </label>

                <input
                  type="text"
                  value={requestedBy}
                  onChange={(e) => setRequestedBy(e.target.value)}
                  placeholder={t("departmentRequests.employeePlaceholder")}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {t("departmentRequests.requiredDate")}{" "}
                  <span className="text-red-500">*</span>
                </label>

                <input
                  type="date"
                  value={requiredDate}
                  min={localToday}
                  onChange={(e) => setRequiredDate(e.target.value)}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {t("departmentRequests.purpose")}{" "}
                  <span className="text-red-500">*</span>
                </label>

                <input
                  type="text"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder={t("departmentRequests.purposePlaceholder")}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {t("departmentRequests.additionalRemarks")}
                </label>

                <textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  rows="3"
                  placeholder={t("departmentRequests.remarksPlaceholder")}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">
                  {t("departmentRequests.requestedStationery")}
                </h2>

                <p className="text-sm text-gray-500">
                  {t("departmentRequests.selectItemsDescription")}
                </p>
              </div>

              <button
                type="button"
                onClick={addItem}
                className="flex items-center gap-2 rounded-lg bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100"
              >
                <Plus size={16} />
                {t("departmentRequests.addItem")}
              </button>
            </div>

            {catalogue.length === 0 ? (
              <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-700">
                {t("departmentRequests.noCatalogueItems")}
              </div>
            ) : (
              <div className="space-y-4">
                {requestItems.map((item, index) => {
                  const selectedItem = catalogue.find(
                    (catalogueItem) => catalogueItem.id === item.itemId
                  );

                  return (
                    <div
                      key={index}
                      className="grid grid-cols-1 items-end gap-3 rounded-lg border border-gray-200 p-4 md:grid-cols-12"
                    >
                      <div className="md:col-span-7">
                        <label className="mb-1 block text-sm font-medium text-gray-700">
                          {t("departmentRequests.stationeryItem")}
                        </label>

                        <select
                          value={item.itemId}
                          onChange={(e) =>
                            updateItem(index, "itemId", e.target.value)
                          }
                          required
                          className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                        >
                          <option value="">
                            {t("departmentRequests.selectItem")}
                          </option>

                          {catalogue.map((catalogueItem) => (
                            <option
                              key={catalogueItem.id}
                              value={catalogueItem.id}
                              disabled={requestItems.some(
                                (row, rowIndex) =>
                                  rowIndex !== index &&
                                  row.itemId === catalogueItem.id
                              )}
                            >
                              {catalogueItem.name}
                            </option>
                          ))}
                        </select>

                      </div>

                      <div className="md:col-span-3">
                        <label className="mb-1 block text-sm font-medium text-gray-700">
                          {t("departmentRequests.quantity")}
                        </label>

                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(index, "quantity", e.target.value)
                          }
                          required
                          className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <button
                          type="button"
                          onClick={() => removeItem(index)}
                          disabled={requestItems.length === 1}
                          className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 size={16} />
                          {t("departmentRequests.remove")}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || loading || catalogue.length === 0}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send size={17} />
              {submitting
                ? t("departmentRequests.submitting")
                : t("departmentRequests.submitRequest")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
