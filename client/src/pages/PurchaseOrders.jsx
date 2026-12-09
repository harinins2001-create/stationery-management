
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Eye,
  Pencil,
  X,
  Trash2,
  ShoppingCart,
  RefreshCw,
} from "lucide-react";
import api from "../services/api";

const emptyLine = () => ({
  itemId: "",
  quantity: 1,
  unitPrice: 0,
});

const emptyForm = () => ({
  supplierId: "",
  orderDate: new Date().toISOString().slice(0, 10),
  expectedDeliveryDate: "",
  orderItems: [emptyLine()],
});

// Extract an array from different possible API response formats
const getArray = (response, keys = []) => {
  const data = response?.data;

  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
    if (Array.isArray(data?.data?.[key])) return data.data[key];
  }

  if (Array.isArray(data?.data)) return data.data;

  return [];
};

// Extract a purchase order from different API response formats
const getOrder = (response) => {
  const data = response?.data;

  return (
    data?.purchaseOrder ||
    data?.data?.purchaseOrder ||
    data?.data ||
    data
  );
};

// IMPORTANT:
// The backend currently stores order lines under "items".
// This helper also supports "orderItems" for compatibility.
const getOrderItems = (order) => {
  if (Array.isArray(order?.orderItems)) {
    return order.orderItems;
  }

  if (Array.isArray(order?.items)) {
    return order.items;
  }

  return [];
};

// Convert Firestore timestamps and normal date values into JavaScript Date
const toDate = (date) => {
  if (!date) return null;

  if (typeof date?.toDate === "function") {
    return date.toDate();
  }

  if (typeof date === "object" && date._seconds) {
    return new Date(date._seconds * 1000);
  }

  if (typeof date === "object" && date.seconds) {
    return new Date(date.seconds * 1000);
  }

  const value = new Date(date);

  return Number.isNaN(value.getTime()) ? null : value;
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 2,
  }).format(Number(amount || 0));

const formatDate = (date) => {
  const value = toDate(date);

  if (!value) return "-";

  return value.toLocaleDateString("en-GB");
};

const getDateInputValue = (date) => {
  if (!date) return "";

  if (
    typeof date === "string" &&
    /^\d{4}-\d{2}-\d{2}/.test(date)
  ) {
    return date.slice(0, 10);
  }

  const value = toDate(date);

  if (!value) return "";

  return value.toISOString().slice(0, 10);
};

const statusClasses = {
  Draft: "bg-gray-100 text-gray-700",
  Pending: "bg-yellow-100 text-yellow-800",
  "Partially Received": "bg-blue-100 text-blue-800",
  Completed: "bg-green-100 text-green-800",
  Cancelled: "bg-red-100 text-red-700",
};

export default function PurchaseOrders() {
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [items, setItems] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewingOrder, setViewingOrder] = useState(null);

  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState("");

  // FETCH PURCHASE ORDERS, SUPPLIERS AND ITEMS
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const [
        orderResponse,
        supplierResponse,
        itemResponse,
      ] = await Promise.all([
        api.get("/api/purchase-orders"),
        api.get("/api/suppliers"),
        api.get("/api/items"),
      ]);

      setOrders(
        getArray(orderResponse, ["purchaseOrders", "orders"]),
      );

      setSuppliers(
        getArray(supplierResponse, ["suppliers"]),
      );

      setItems(
        getArray(itemResponse, ["items"]),
      );
    } catch (err) {
      console.error("Purchase order loading error:", err);
      console.error("Loading error response:", err.response?.data);

      setError(
        err.response?.data?.message ||
          "Unable to load purchase order information.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Only show records that the backend considers active
  const activeSuppliers = suppliers.filter(
    (supplier) =>
      supplier.isActive === true &&
      supplier.isDeleted !== true,
  );

  const activeItems = items.filter(
    (item) =>
      item.isActive === true &&
      item.isDeleted !== true,
  );

  // SEARCH PURCHASE ORDERS
  const filteredOrders = useMemo(() => {
    const searchValue = search.toLowerCase().trim();

    if (!searchValue) return orders;

    return orders.filter((order) => {
      const supplierName =
        order.supplierName ||
        order.supplierSnapshot?.supplierName ||
        "";

      return (
        String(order.orderNumber || "")
          .toLowerCase()
          .includes(searchValue) ||
        String(supplierName)
          .toLowerCase()
          .includes(searchValue) ||
        String(order.status || "")
          .toLowerCase()
          .includes(searchValue)
      );
    });
  }, [orders, search]);

  // CALCULATE PURCHASE ORDER TOTAL
  const totalAmount = form.orderItems.reduce(
    (total, line) =>
      total +
      Number(line.quantity || 0) *
        Number(line.unitPrice || 0),
    0,
  );

  // CALCULATE VIEWING ORDER ITEMS
  const viewingItems = getOrderItems(viewingOrder);

  // UPDATE AN ORDER LINE
  const updateLine = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      orderItems: previous.orderItems.map(
        (line, lineIndex) =>
          lineIndex === index
            ? { ...line, [field]: value }
            : line,
      ),
    }));
  };

  // ADD AN ORDER LINE
  const addLine = () => {
    setForm((previous) => ({
      ...previous,
      orderItems: [
        ...previous.orderItems,
        emptyLine(),
      ],
    }));
  };

  // REMOVE AN ORDER LINE
  const removeLine = (index) => {
    setForm((previous) => ({
      ...previous,
      orderItems:
        previous.orderItems.length === 1
          ? [emptyLine()]
          : previous.orderItems.filter(
              (_, lineIndex) => lineIndex !== index,
            ),
    }));
  };

  // OPEN CREATE MODAL
  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm());
    setError("");
    setShowModal(true);
  };

  // OPEN EDIT MODAL
  const openEditModal = async (order) => {
    try {
      setError("");

      const response = await api.get(
        `/api/purchase-orders/${order.id}`,
      );

      const details = getOrder(response);

      if (!details || details.status !== "Draft") {
        alert("Only Draft purchase orders can be edited.");
        return;
      }

      const existingItems = getOrderItems(details);

      setEditingId(order.id);

      setForm({
        supplierId: details.supplierId || "",
        orderDate: getDateInputValue(details.orderDate),
        expectedDeliveryDate: getDateInputValue(
          details.expectedDeliveryDate,
        ),
        orderItems:
          existingItems.length > 0
            ? existingItems.map((line) => ({
                itemId: line.itemId || "",
                quantity: line.quantity ?? 1,
                unitPrice: line.unitPrice ?? 0,
              }))
            : [emptyLine()],
      });

      setShowModal(true);
    } catch (err) {
      console.error("Purchase order details error:", err);
      console.error("Details error response:", err.response?.data);

      alert(
        err.response?.data?.message ||
          "Unable to load purchase order details.",
      );
    }
  };

  // CREATE OR UPDATE PURCHASE ORDER
  const handleSave = async (event) => {
    event.preventDefault();

    const payload = {
      supplierId: form.supplierId,
      orderDate: form.orderDate,
      expectedDeliveryDate:
        form.expectedDeliveryDate || null,
      orderItems: form.orderItems.map((line) => ({
        itemId: line.itemId,
        quantity: Number(line.quantity),
        unitPrice: Number(line.unitPrice),
      })),
    };

    try {
      setSaving(true);
      setError("");

      console.log("Submitting purchase order:", payload);

      if (editingId) {
        await api.put(
          `/api/purchase-orders/${editingId}`,
          payload,
        );
      } else {
        await api.post(
          "/api/purchase-orders",
          payload,
        );
      }

      const wasEditing = Boolean(editingId);

      setShowModal(false);
      setEditingId(null);
      setForm(emptyForm());

      await fetchData();

      alert(
        wasEditing
          ? "Purchase order updated successfully."
          : "Purchase order created successfully.",
      );
    } catch (err) {
      console.error("Purchase order save error:", err);

      console.log(
        "Backend error response:",
        JSON.stringify(err.response?.data, null, 2),
      );

      console.log(
        "Backend HTTP status:",
        err.response?.status,
      );

      console.log(
        "Submitted purchase order:",
        payload,
      );

      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to save purchase order. Check the browser console for details.",
      );
    } finally {
      setSaving(false);
    }
  };

  // UPDATE PURCHASE ORDER STATUS
  const updateStatus = async (order, status) => {
    const confirmed = window.confirm(
      `Are you sure you want to change ${order.orderNumber} to ${status}?`,
    );

    if (!confirmed) return;

    try {
      await api.patch(
        `/api/purchase-orders/${order.id}/status`,
        { status },
      );

      await fetchData();

      alert("Purchase order status updated successfully.");
    } catch (err) {
      console.error("Status update error:", err);
      console.error("Status error response:", err.response?.data);

      alert(
        err.response?.data?.message ||
          "Unable to update purchase order status.",
      );
    }
  };

  // VIEW PURCHASE ORDER
  const viewOrder = async (order) => {
    try {
      const response = await api.get(
        `/api/purchase-orders/${order.id}`,
      );

      setViewingOrder(getOrder(response));
    } catch (err) {
      console.error("View order error:", err);
      console.error("View error response:", err.response?.data);

      alert(
        err.response?.data?.message ||
          "Unable to load purchase order details.",
      );
    }
  };

  // CLOSE CREATE / EDIT MODAL
  const closeModal = () => {
    if (saving) return;

    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm());
    setError("");
  };

  return (
    <div className="space-y-6 p-5 md:p-8">
      {/* PAGE HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          {/* <h2 className="text-2xl font-bold text-gray-800">
            Purchase Orders
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Create and manage stationery purchase orders.
          </p> */}
        </div>

        <button
          onClick={openCreateModal}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700"
        >
          <Plus size={18} />
          Create Purchase Order
        </button>
      </div>

      {/* PAGE ERROR */}
      {error && !showModal && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* PURCHASE ORDER TABLE */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-semibold text-gray-800">
              Purchase Order Records
            </h3>

            <p className="text-sm text-gray-500">
              {orders.length} purchase order(s)
            </p>
          </div>

          <div className="flex gap-2">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search orders..."
                className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-500 sm:w-64"
              />
            </div>

            <button
              onClick={fetchData}
              className="rounded-lg border border-gray-300 p-2 text-gray-600 hover:bg-gray-50"
              title="Refresh"
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-center text-gray-500">
            Loading purchase orders...
          </p>
        ) : filteredOrders.length === 0 ? (
          <div className="py-12 text-center">
            <ShoppingCart
              size={40}
              className="mx-auto mb-3 text-gray-300"
            />

            <p className="font-medium text-gray-600">
              No purchase orders found.
            </p>

            <p className="mt-1 text-sm text-gray-400">
              Create your first purchase order to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-b bg-gray-50 text-gray-600">
                  <th className="px-4 py-3">Order Number</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Order Date</th>
                  <th className="px-4 py-3">Total Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-center">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b last:border-0 hover:bg-gray-50"
                  >
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {order.orderNumber || "-"}
                    </td>

                    <td className="px-4 py-3 text-gray-600">
                      {order.supplierName ||
                        order.supplierSnapshot?.supplierName ||
                        "-"}
                    </td>

                    <td className="px-4 py-3 text-gray-600">
                      {formatDate(order.orderDate)}
                    </td>

                    <td className="px-4 py-3 font-medium text-gray-700">
                      {formatCurrency(order.totalAmount)}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          statusClasses[order.status] ||
                          "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {order.status || "Unknown"}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => viewOrder(order)}
                          title="View"
                          className="rounded-md p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <Eye size={17} />
                        </button>

                        {order.status === "Draft" && (
                          <>
                            <button
                              onClick={() => openEditModal(order)}
                              title="Edit"
                              className="rounded-md p-2 text-green-600 hover:bg-green-50"
                            >
                              <Pencil size={17} />
                            </button>

                            <button
                              onClick={() =>
                                updateStatus(order, "Pending")
                              }
                              title="Submit order"
                              className="rounded-md px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                            >
                              Submit
                            </button>
                          </>
                        )}

                        {(order.status === "Draft" ||
                          order.status === "Pending") && (
                          <button
                            onClick={() =>
                              updateStatus(order, "Cancelled")
                            }
                            title="Cancel order"
                            className="rounded-md p-2 text-red-600 hover:bg-red-50"
                          >
                            <X size={17} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE / EDIT PURCHASE ORDER MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-8 max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-5">
              <div>
                <h3 className="text-xl font-bold text-gray-800">
                  {editingId
                    ? "Edit Purchase Order"
                    : "Create Purchase Order"}
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                  Enter supplier and order item details.
                </p>
              </div>

              <button
                onClick={closeModal}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={22} />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="space-y-6 p-5"
            >
              {error && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              {activeSuppliers.length === 0 && (
                <div className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
                  No active suppliers found. Please add or activate a supplier
                  first.
                </div>
              )}

              {activeItems.length === 0 && (
                <div className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
                  No active inventory items found. Please add or activate items
                  first.
                </div>
              )}

              {/* SUPPLIER AND DATES */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Supplier *
                  </label>

                  <select
                    value={form.supplierId}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        supplierId: event.target.value,
                      }))
                    }
                    required
                    className="w-full rounded-lg border border-gray-300 p-2.5 outline-none focus:border-blue-500"
                  >
                    <option value="">Select supplier</option>

                    {activeSuppliers.map((supplier) => (
                      <option
                        key={supplier.id}
                        value={supplier.id}
                      >
                        {supplier.supplierName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Order Date *
                  </label>

                  <input
                    type="date"
                    value={form.orderDate}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        orderDate: event.target.value,
                      }))
                    }
                    required
                    className="w-full rounded-lg border border-gray-300 p-2.5 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Expected Delivery Date
                  </label>

                  <input
                    type="date"
                    value={form.expectedDeliveryDate}
                    min={form.orderDate}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        expectedDeliveryDate: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-gray-300 p-2.5 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* ORDER ITEMS */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="font-semibold text-gray-800">
                    Order Items
                  </h4>

                  {/* <button
                    type="button"
                    onClick={addLine}
                    className="flex items-center gap-1 rounded-lg border border-blue-600 px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50"
                  >
                    <Plus size={16} />
                    Add Item
                  </button> */}
                </div>

                <div className="space-y-3">
                  {form.orderItems.map((line, index) => {
                    const selectedItem = activeItems.find(
                      (item) => item.id === line.itemId,
                    );

                    const lineTotal =
                      Number(line.quantity || 0) *
                      Number(line.unitPrice || 0);

                    return (
                      <div
                        key={index}
                        className="grid grid-cols-1 items-end gap-3 rounded-lg border border-gray-200 p-3 md:grid-cols-12"
                      >
                        {/* ITEM */}
                        <div className="md:col-span-5">
                          <label className="mb-1 block text-xs font-medium text-gray-600">
                            Item *
                          </label>

                          <select
                            value={line.itemId}
                            onChange={(event) =>
                              updateLine(
                                index,
                                "itemId",
                                event.target.value,
                              )
                            }
                            required
                            className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-blue-500"
                          >
                            <option value="">Select item</option>

                            {activeItems.map((item) => (
                              <option
                                key={item.id}
                                value={item.id}
                                disabled={form.orderItems.some(
                                  (otherLine, otherIndex) =>
                                    otherIndex !== index &&
                                    otherLine.itemId === item.id,
                                )}
                              >
                                {item.name}
                              </option>
                            ))}
                          </select>

                          {/* {selectedItem && (
                            <p className="mt-1 text-xs text-gray-400">
                              Unit: {selectedItem.unit}
                            </p>
                          )} */}
                        </div>

                        {/* QUANTITY */}
                        <div className="md:col-span-2">
                          <label className="mb-1 block text-xs font-medium text-gray-600">
                            Quantity *
                          </label>

                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={line.quantity}
                            onChange={(event) =>
                              updateLine(
                                index,
                                "quantity",
                                event.target.value,
                              )
                            }
                            required
                            className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </div>

                        {/* UNIT PRICE */}
                        <div className="md:col-span-2">
                          <label className="mb-1 block text-xs font-medium text-gray-600">
                            Unit Price (LKR) *
                          </label>

                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.unitPrice}
                            onChange={(event) =>
                              updateLine(
                                index,
                                "unitPrice",
                                event.target.value,
                              )
                            }
                            required
                            className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </div>

                        {/* LINE TOTAL */}
                        <div className="md:col-span-2">
                          <label className="mb-1 block text-xs font-medium text-gray-600">
                            Line Total
                          </label>

                          <p className="rounded-lg bg-gray-50 p-2.5 text-sm font-semibold text-gray-700">
                            {formatCurrency(lineTotal)}
                          </p>
                        </div>

                        {/* REMOVE ITEM */}
                        <div className="flex justify-end md:col-span-1">
                          <button
                            type="button"
                            onClick={() => removeLine(index)}
                            title="Remove item"
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* TOTAL */}
              <div className="flex flex-col items-end gap-2 rounded-lg bg-gray-50 p-4">
                <span className="text-sm text-gray-500">
                  Purchase Order Total
                </span>

                <span className="text-2xl font-bold text-gray-800">
                  {formatCurrency(totalAmount)}
                </span>
              </div>

              {/* FORM BUTTONS */}
              <div className="flex flex-col-reverse justify-end gap-3 border-t pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-lg border border-gray-300 px-5 py-2.5 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Close
                </button>

                <button
                  type="submit"
                  disabled={
                    saving ||
                    activeSuppliers.length === 0 ||
                    activeItems.length === 0
                  }
                  className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Purchase Order"
                      : "Save as Draft"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW PURCHASE ORDER MODAL */}
      {viewingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-8 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h3 className="text-xl font-bold text-gray-800">
                  Purchase Order Details
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                  {viewingOrder.orderNumber || "-"}
                </p>
              </div>

              <button
                onClick={() => setViewingOrder(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={22} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              {/* ORDER INFORMATION */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-gray-500">
                    Supplier
                  </p>

                  <p className="font-medium text-gray-800">
                    {viewingOrder.supplierName ||
                      viewingOrder.supplierSnapshot?.supplierName ||
                      suppliers.find(
                        (supplier) =>
                          supplier.id === viewingOrder.supplierId,
                      )?.supplierName ||
                      "-"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Status
                  </p>

                  <span
                    className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                      statusClasses[viewingOrder.status] ||
                      "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {viewingOrder.status || "Unknown"}
                  </span>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Order Date
                  </p>

                  <p className="font-medium text-gray-800">
                    {formatDate(viewingOrder.orderDate)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Expected Delivery Date
                  </p>

                  <p className="font-medium text-gray-800">
                    {formatDate(viewingOrder.expectedDeliveryDate)}
                  </p>
                </div>
              </div>

              {/* ORDERED ITEMS TABLE */}
              <div>
                <h4 className="mb-3 font-semibold text-gray-800">
                  Ordered Items
                </h4>

                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full min-w-[500px] text-left text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                      <tr>
                        <th className="px-3 py-3">Item</th>
                        <th className="px-3 py-3">Quantity</th>
                        <th className="px-3 py-3">Unit Price</th>
                        <th className="px-3 py-3">Total</th>
                      </tr>
                    </thead>

                    <tbody>
                      {viewingItems.length === 0 ? (
                        <tr>
                          <td
                            colSpan="4"
                            className="px-3 py-6 text-center text-gray-500"
                          >
                            No order items found.
                          </td>
                        </tr>
                      ) : (
                        viewingItems.map((line, index) => (
                          <tr
                            key={index}
                            className="border-t"
                          >
                            <td className="px-3 py-3">
                              {line.itemName ||
                                items.find(
                                  (item) =>
                                    item.id === line.itemId,
                                )?.name ||
                                "-"}
                            </td>

                            <td className="px-3 py-3">
                              {line.quantity}
                              {line.unit ? ` ${line.unit}` : ""}
                            </td>

                            <td className="px-3 py-3">
                              {formatCurrency(line.unitPrice)}
                            </td>

                            <td className="px-3 py-3 font-medium">
                              {formatCurrency(
                                line.lineTotal ??
                                  Number(line.quantity || 0) *
                                    Number(line.unitPrice || 0),
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ORDER TOTAL */}
              <div className="flex justify-end rounded-lg bg-gray-50 p-4">
                <div className="text-right">
                  <p className="text-sm text-gray-500">
                    Total Amount
                  </p>

                  <p className="text-2xl font-bold text-gray-800">
                    {formatCurrency(viewingOrder.totalAmount)}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => setViewingOrder(null)}
                  className="rounded-lg border border-gray-300 px-5 py-2.5 text-gray-700 hover:bg-gray-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
