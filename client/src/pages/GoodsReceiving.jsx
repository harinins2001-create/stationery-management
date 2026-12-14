import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import api from "../services/api";

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50, 100];

// REUSABLE PAGINATION COMPONENT
function Pagination({
  currentPage,
  totalPages,
  itemsPerPage,
  totalItems,
  onPageChange,
  onPageSizeChange,
}) {
  const { t } = useTranslation();

  const firstItem =
    totalItems === 0
      ? 0
      : (currentPage - 1) * itemsPerPage + 1;

  const lastItem = Math.min(
    currentPage * itemsPerPage,
    totalItems
  );

  return (
    <div className="mt-5 flex flex-col items-center justify-between gap-4 border-t border-gray-200 pt-4 sm:flex-row">
      <div className="text-sm text-gray-600">
        {t("goodsReceiving.pagination.showing")}{" "}
        {firstItem}–{lastItem}{" "}
        {t("goodsReceiving.pagination.of")}{" "}
        {totalItems}{" "}
        {t("goodsReceiving.pagination.records")}
      </div>

      <div className="flex items-center gap-2 text-sm text-gray-600">
        <span>
          {t("goodsReceiving.pagination.rowsPerPage")}
        </span>

        <select
          value={itemsPerPage}
          onChange={(event) =>
            onPageSizeChange(Number(event.target.value))
          }
          className="rounded-lg border border-gray-300 px-2 py-1.5 outline-none focus:border-blue-500"
        >
          {PAGE_SIZE_OPTIONS.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t("goodsReceiving.pagination.previous")}
        </button>

        {Array.from(
          { length: totalPages },
          (_, index) => index + 1
        ).map((page) => (
          <button
            type="button"
            key={page}
            onClick={() => onPageChange(page)}
            className={`rounded-lg px-3 py-2 text-sm font-medium ${
              currentPage === page
                ? "bg-blue-600 text-white"
                : "border border-gray-300 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t("goodsReceiving.pagination.next")}
        </button>
      </div>
    </div>
  );
}

function GoodsReceiving() {
  const { t } = useTranslation();

  const [orders, setOrders] = useState([]);
  const [records, setRecords] = useState([]);

  const [selectedOrderId, setSelectedOrderId] = useState("");

  const [receiptDate, setReceiptDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  const [receivedQuantities, setReceivedQuantities] = useState({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // PURCHASE ORDER PAGINATION
  const [orderPage, setOrderPage] = useState(1);
  const [ordersPerPage, setOrdersPerPage] = useState(10);

  // RECEIVING HISTORY PAGINATION
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPerPage, setHistoryPerPage] = useState(10);

  // FETCH PURCHASE ORDERS AND RECEIVING HISTORY
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const [ordersResponse, recordsResponse] = await Promise.all([
        api.get("/api/purchase-orders"),
        api.get("/api/goods-receiving"),
      ]);

      const orderData = Array.isArray(ordersResponse.data)
        ? ordersResponse.data
        : ordersResponse.data?.orders || [];

      const recordData = Array.isArray(recordsResponse.data)
        ? recordsResponse.data
        : recordsResponse.data?.records || [];

      setOrders(
        orderData.filter((order) =>
          ["Pending", "Partially Received"].includes(order.status)
        )
      );

      setRecords(recordData);
    } catch (err) {
      console.error(
        "Goods receiving fetch error:",
        err.response?.data || err
      );

      setError(
        err.response?.data?.message ||
          t("goodsReceiving.errors.load")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // GET SELECTED PURCHASE ORDER
  const selectedOrder = orders.find(
    (order) => order.id === selectedOrderId
  );

  // PURCHASE ORDER PAGINATION
  const orderTotalPages = Math.max(
    1,
    Math.ceil(orders.length / ordersPerPage)
  );

  const paginatedOrders = useMemo(() => {
    const startIndex = (orderPage - 1) * ordersPerPage;

    return orders.slice(
      startIndex,
      startIndex + ordersPerPage
    );
  }, [orders, orderPage, ordersPerPage]);

  // RECEIVING HISTORY PAGINATION
  const historyTotalPages = Math.max(
    1,
    Math.ceil(records.length / historyPerPage)
  );

  const paginatedRecords = useMemo(() => {
    const startIndex = (historyPage - 1) * historyPerPage;

    return records.slice(
      startIndex,
      startIndex + historyPerPage
    );
  }, [records, historyPage, historyPerPage]);

  // KEEP PAGINATION VALID
  useEffect(() => {
    if (orderPage > orderTotalPages) {
      setOrderPage(orderTotalPages);
    }
  }, [orderPage, orderTotalPages]);

  useEffect(() => {
    if (historyPage > historyTotalPages) {
      setHistoryPage(historyTotalPages);
    }
  }, [historyPage, historyTotalPages]);

  // GET OUTSTANDING QUANTITY
  const getOutstanding = (item) => {
    return Math.max(
      0,
      Number(item.quantity || 0) -
        Number(item.quantityReceived || 0)
    );
  };

  // HANDLE RECEIVED QUANTITY
  const handleQuantityChange = (itemId, value) => {
    setReceivedQuantities((previous) => ({
      ...previous,
      [itemId]: value,
    }));
  };

  // HANDLE PURCHASE ORDER SELECTION
  const handleOrderChange = (orderId) => {
    setSelectedOrderId(orderId);
    setReceivedQuantities({});
    setError("");
    setSuccess("");
  };

  // SAVE GOODS RECEIVING RECORD
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!selectedOrder) {
      setError(t("goodsReceiving.errors.selectOrder"));
      return;
    }

    if (!receiptDate) {
      setError(t("goodsReceiving.errors.selectDate"));
      return;
    }

    const orderItems = Array.isArray(selectedOrder.items)
      ? selectedOrder.items
      : Array.isArray(selectedOrder.orderItems)
        ? selectedOrder.orderItems
        : [];

    if (orderItems.length === 0) {
      setError(t("goodsReceiving.errors.noItems"));
      return;
    }

    const itemsToReceive = orderItems
      .map((item) => ({
        itemId: item.itemId,
        quantityReceived: Number(
          receivedQuantities[item.itemId] || 0
        ),
      }))
      .filter((item) => item.quantityReceived > 0);

    if (itemsToReceive.length === 0) {
      setError(t("goodsReceiving.errors.enterQuantity"));
      return;
    }

    // VALIDATE RECEIVED QUANTITIES
    for (const receivedItem of itemsToReceive) {
      const orderItem = orderItems.find(
        (item) => item.itemId === receivedItem.itemId
      );

      const outstanding = getOutstanding(orderItem);

      if (
        !Number.isFinite(receivedItem.quantityReceived) ||
        receivedItem.quantityReceived > outstanding
      ) {
        setError(
          t("goodsReceiving.errors.exceedsOutstanding", {
            itemName:
              orderItem.itemName ||
              t("goodsReceiving.unknownItem"),
          })
        );
        return;
      }
    }

    try {
      setSaving(true);

      await api.post("/api/goods-receiving", {
        purchaseOrderId: selectedOrderId,
        receiptDate,
        items: itemsToReceive,
      });

      setSuccess(t("goodsReceiving.messages.saved"));

      setSelectedOrderId("");
      setReceivedQuantities({});
      setReceiptDate(new Date().toISOString().split("T")[0]);

      setOrderPage(1);

      await fetchData();
    } catch (err) {
      console.error(
        "Goods receiving save error:",
        err.response?.data || err
      );

      setError(
        err.response?.data?.message ||
          t("goodsReceiving.errors.save")
      );
    } finally {
      setSaving(false);
    }
  };

  // FORMAT DATE
  const formatDate = (dateValue) => {
    if (!dateValue) return "-";

    let date;

    if (typeof dateValue?.toDate === "function") {
      date = dateValue.toDate();
    } else if (dateValue?._seconds) {
      date = new Date(dateValue._seconds * 1000);
    } else if (dateValue?.seconds) {
      date = new Date(dateValue.seconds * 1000);
    } else {
      date = new Date(dateValue);
    }

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("en-GB");
  };

  // FORMAT CURRENCY
  const formatCurrency = (amount) => {
    return `Rs. ${Number(amount || 0).toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  // LOADING SCREEN
  if (loading) {
    return (
      <div className="p-6">
        {t("goodsReceiving.loading")}
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* PAGE HEADER */}
      <div>
        <h2 className="text-2xl font-bold text-gray-800">
          {t("goodsReceiving.title")}
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          {t("goodsReceiving.subtitle")}
        </p>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* SUCCESS MESSAGE */}
      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {/* GOODS RECEIVING FORM */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-lg font-semibold text-gray-800">
          {t("goodsReceiving.recordTitle")}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* PURCHASE ORDER AND DATE */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                {t("goodsReceiving.purchaseOrder")}
              </label>

              <select
                value={selectedOrderId}
                onChange={(event) =>
                  handleOrderChange(event.target.value)
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                required
              >
                <option value="">
                  {t("goodsReceiving.selectPurchaseOrder")}
                </option>

                {paginatedOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.orderNumber || order.id} -{" "}
                    {order.supplierName ||
                      order.supplierSnapshot?.supplierName ||
                      ""}
                  </option>
                ))}
              </select>

              {orders.length === 0 && (
                <p className="mt-2 text-xs text-gray-500">
                  {t("goodsReceiving.noAvailableOrders")}
                </p>
              )}

              {orders.length > 0 && (
                <Pagination
                  currentPage={orderPage}
                  totalPages={orderTotalPages}
                  itemsPerPage={ordersPerPage}
                  totalItems={orders.length}
                  onPageChange={setOrderPage}
                  onPageSizeChange={(size) => {
                    setOrdersPerPage(size);
                    setOrderPage(1);
                  }}
                />
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                {t("goodsReceiving.receiptDate")}
              </label>

              <input
                type="date"
                value={receiptDate}
                onChange={(event) =>
                  setReceiptDate(event.target.value)
                }
                max={new Date().toISOString().split("T")[0]}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                required
              />
            </div>
          </div>

          {/* SELECTED PURCHASE ORDER DETAILS */}
          {selectedOrder && (
            <>
              <div className="rounded-lg bg-gray-50 p-4">
                <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
                  <div>
                    <p className="text-gray-500">
                      {t("goodsReceiving.purchaseOrder")}
                    </p>

                    <p className="font-semibold">
                      {selectedOrder.orderNumber || selectedOrder.id}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500">
                      {t("goodsReceiving.supplier")}
                    </p>

                    <p className="font-semibold">
                      {selectedOrder.supplierName ||
                        selectedOrder.supplierSnapshot?.supplierName ||
                        "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500">
                      {t("goodsReceiving.orderTotal")}
                    </p>

                    <p className="font-semibold">
                      {formatCurrency(selectedOrder.totalAmount)}
                    </p>
                  </div>
                </div>
              </div>

              {/* RECEIVED ITEMS TABLE */}
              <div>
                <h3 className="mb-3 font-semibold text-gray-800">
                  {t("goodsReceiving.receivedItems")}
                </h3>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[750px] border-collapse text-sm">
                    <thead>
                      <tr className="bg-gray-100 text-left text-gray-600">
                        <th className="p-3">
                          {t("goodsReceiving.table.item")}
                        </th>
                        <th className="p-3">
                          {t("goodsReceiving.table.unit")}
                        </th>
                        <th className="p-3">
                          {t("goodsReceiving.table.ordered")}
                        </th>
                        <th className="p-3">
                          {t("goodsReceiving.table.previouslyReceived")}
                        </th>
                        <th className="p-3">
                          {t("goodsReceiving.table.outstanding")}
                        </th>
                        <th className="p-3">
                          {t("goodsReceiving.table.receiveNow")}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {(Array.isArray(selectedOrder.items)
                        ? selectedOrder.items
                        : selectedOrder.orderItems || []
                      ).map((item, index) => {
                        const outstanding = getOutstanding(item);

                        return (
                          <tr
                            key={item.itemId || index}
                            className="border-b border-gray-100"
                          >
                            <td className="p-3 font-medium text-gray-800">
                              {item.itemName || "-"}
                            </td>

                            <td className="p-3">
                              {item.unit || "-"}
                            </td>

                            <td className="p-3">
                              {item.quantity}
                            </td>

                            <td className="p-3">
                              {Number(item.quantityReceived || 0)}
                            </td>

                            <td className="p-3 font-semibold text-orange-600">
                              {outstanding}
                            </td>

                            <td className="p-3">
                              <input
                                type="number"
                                min="0"
                                max={outstanding}
                                step="any"
                                disabled={outstanding === 0}
                                value={
                                  receivedQuantities[item.itemId] ?? ""
                                }
                                onChange={(event) =>
                                  handleQuantityChange(
                                    item.itemId,
                                    event.target.value
                                  )
                                }
                                className="w-28 rounded-lg border border-gray-300 px-2 py-2 outline-none focus:border-blue-500 disabled:bg-gray-100"
                                placeholder="0"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SAVE BUTTON */}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-6 py-2.5 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? t("goodsReceiving.saving")
                    : t("goodsReceiving.save")}
                </button>
              </div>
            </>
          )}
        </form>
      </div>

      {/* GOODS RECEIVING HISTORY */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-800">
          {t("goodsReceiving.historyTitle")}
        </h2>

        {records.length === 0 ? (
          <p className="text-sm text-gray-500">
            {t("goodsReceiving.noHistory")}
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-sm">
                <thead>
                  <tr className="bg-gray-100 text-left text-gray-600">
                    <th className="p-3">
                      {t("goodsReceiving.history.receiptDate")}
                    </th>
                    <th className="p-3">
                      {t("goodsReceiving.history.purchaseOrder")}
                    </th>
                    <th className="p-3">
                      {t("goodsReceiving.history.supplier")}
                    </th>
                    <th className="p-3">
                      {t("goodsReceiving.history.itemsReceived")}
                    </th>
                    <th className="p-3">
                      {t("goodsReceiving.history.totalQuantity")}
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedRecords.map((record) => {
                    const totalQuantity = (
                      record.items || []
                    ).reduce(
                      (total, item) =>
                        total +
                        Number(item.quantityReceived || 0),
                      0
                    );

                    return (
                      <tr
                        key={record.id}
                        className="border-b border-gray-100"
                      >
                        <td className="p-3">
                          {formatDate(record.receiptDate)}
                        </td>

                        <td className="p-3 font-medium">
                          {record.purchaseOrderNumber || "-"}
                        </td>

                        <td className="p-3">
                          {record.supplierName || "-"}
                        </td>

                        <td className="p-3">
                          {(record.items || []).length}
                        </td>

                        <td className="p-3 font-semibold">
                          {totalQuantity}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* HISTORY PAGINATION */}
            <Pagination
              currentPage={historyPage}
              totalPages={historyTotalPages}
              itemsPerPage={historyPerPage}
              totalItems={records.length}
              onPageChange={setHistoryPage}
              onPageSizeChange={(size) => {
                setHistoryPerPage(size);
                setHistoryPage(1);
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default GoodsReceiving;