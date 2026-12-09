
import { useEffect, useState } from "react";
import api from "../services/api";

function GoodsReceiving() {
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

  // FETCH PURCHASE ORDERS AND GOODS RECEIVING HISTORY
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const [ordersResponse, recordsResponse] = await Promise.all([
        api.get("/api/purchase-orders"),
        api.get("/api/goods-receiving"),
      ]);

      // Purchase Orders API returns a plain array
      const orderData = Array.isArray(ordersResponse.data)
        ? ordersResponse.data
        : ordersResponse.data.orders || [];

      const recordData = recordsResponse.data.records || [];

      // Display only Pending and Partially Received orders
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
          "Failed to load goods receiving information."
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

  // GET OUTSTANDING QUANTITY
  const getOutstanding = (item) => {
    return Math.max(
      0,
      Number(item.quantity || 0) -
        Number(item.quantityReceived || 0)
    );
  };

  // HANDLE RECEIVED QUANTITY INPUT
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
      setError("Please select a purchase order.");
      return;
    }

    if (!receiptDate) {
      setError("Please select the receipt date.");
      return;
    }

    const orderItems = Array.isArray(selectedOrder.items)
      ? selectedOrder.items
      : [];

    if (orderItems.length === 0) {
      setError("This purchase order has no items.");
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
      setError("Please enter at least one received quantity.");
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
          `Received quantity cannot exceed the outstanding quantity for ${orderItem.itemName}.`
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

      setSuccess("Goods received successfully!");

      setSelectedOrderId("");
      setReceivedQuantities({});
      setReceiptDate(new Date().toISOString().split("T")[0]);

      await fetchData();
    } catch (err) {
      console.error(
        "Goods receiving save error:",
        err.response?.data || err
      );

      setError(
        err.response?.data?.message ||
          "Failed to save goods receiving record."
      );
    } finally {
      setSaving(false);
    }
  };

  // FORMAT DATE
  const formatDate = (dateValue) => {
    if (!dateValue) return "-";

    const date = new Date(dateValue);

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
        Loading goods receiving information...
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">

      {/* PAGE HEADER */}
      <div>
        {/* <h1 className="text-2xl font-bold text-gray-800">
          Goods Receiving
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Record stationery received from suppliers against purchase orders.
        </p> */}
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
          Record Goods Received
        </h2>

        <form onSubmit={handleSubmit} className="space-y-5">

          {/* PURCHASE ORDER AND DATE */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Purchase Order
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
                  Select Purchase Order
                </option>

                {orders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.orderNumber || order.id} -{" "}
                    {order.supplierName}
                  </option>
                ))}
              </select>

              {orders.length === 0 && (
                <p className="mt-2 text-xs text-gray-500">
                  No Pending or Partially Received purchase orders available.
                </p>
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Receipt Date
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
                      Purchase Order
                    </p>

                    <p className="font-semibold">
                      {selectedOrder.orderNumber || selectedOrder.id}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500">
                      Supplier
                    </p>

                    <p className="font-semibold">
                      {selectedOrder.supplierName}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500">
                      Order Total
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
                  Received Items
                </h3>

                <div className="overflow-x-auto">

                  <table className="w-full min-w-[750px] border-collapse text-sm">

                    <thead>
                      <tr className="bg-gray-100 text-left text-gray-600">
                        <th className="p-3">Item</th>
                        <th className="p-3">Unit</th>
                        <th className="p-3">Ordered</th>
                        <th className="p-3">Previously Received</th>
                        <th className="p-3">Outstanding</th>
                        <th className="p-3">Receive Now</th>
                      </tr>
                    </thead>

                    <tbody>

                      {selectedOrder.items.map((item) => {
                        const outstanding = getOutstanding(item);

                        return (
                          <tr
                            key={item.itemId}
                            className="border-b border-gray-100"
                          >

                            <td className="p-3 font-medium text-gray-800">
                              {item.itemName}
                            </td>

                            <td className="p-3">
                              {item.unit}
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
                    ? "Saving..."
                    : "Save Goods Received"}
                </button>

              </div>

            </>
          )}

        </form>

      </div>

      {/* GOODS RECEIVING HISTORY */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">

        <h2 className="mb-4 text-lg font-semibold text-gray-800">
          Goods Receiving History
        </h2>

        {records.length === 0 ? (

          <p className="text-sm text-gray-500">
            No goods receiving records available yet.
          </p>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full min-w-[650px] text-sm">

              <thead>
                <tr className="bg-gray-100 text-left text-gray-600">
                  <th className="p-3">Receipt Date</th>
                  <th className="p-3">Purchase Order</th>
                  <th className="p-3">Supplier</th>
                  <th className="p-3">Items Received</th>
                  <th className="p-3">Total Quantity</th>
                </tr>
              </thead>

              <tbody>

                {records.map((record) => {

                  const totalQuantity = (record.items || []).reduce(
                    (total, item) =>
                      total + Number(item.quantityReceived || 0),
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

        )}

      </div>

    </div>
  );
}

export default GoodsReceiving;
