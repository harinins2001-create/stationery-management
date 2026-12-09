
import { useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Package,
  RefreshCw,
  X,
  Trash2,
} from "lucide-react";
import api from "../services/api";

const emptyForm = {
  name: "",
  unit: "Nos",
  reorderLevel: "",
};

function Items() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const fetchItems = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/items");
      setItems(response.data.items || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load inventory items."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  // Reset pagination whenever the search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  // Filter items based on search
  const filteredItems = items.filter((item) =>
    (item.name || "").toLowerCase().includes(search.toLowerCase())
  );

  // Pagination calculations
  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;

  const currentItems = filteredItems.slice(startIndex, endIndex);

  const getBalance = (item) => {
    const opening = Number(item.openingStock || 0);
    const received = Number(item.receivedIn || 0);
    const issued = Number(item.issuedOut || 0);

    return opening + received - issued;
  };

  const openAddForm = () => {
    setEditingItem(null);
    setForm(emptyForm);
    setFormError("");
    setShowForm(true);
  };

  const openEditForm = (item) => {
    setEditingItem(item);
    setForm({
      name: item.name || "",
      unit: item.unit || "Nos",
      reorderLevel:
        item.reorderLevel === null || item.reorderLevel === undefined
          ? ""
          : String(item.reorderLevel),
    });
    setFormError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingItem(null);
    setForm(emptyForm);
    setFormError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!form.name.trim() || !form.unit.trim()) {
      setFormError("Please enter an item name and unit.");
      return;
    }

    const reorderLevel =
      form.reorderLevel.trim() === "" ? null : Number(form.reorderLevel);

    if (
      reorderLevel !== null &&
      (!Number.isFinite(reorderLevel) || reorderLevel < 0)
    ) {
      setFormError("Enter a valid non-negative reorder level.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      unit: form.unit.trim(),
      reorderLevel,
    };

    try {
      setSaving(true);

      if (editingItem) {
        await api.put(`/api/items/${editingItem.id}`, payload);
      } else {
        await api.post("/api/items", payload);
      }

      closeForm();
      await fetchItems();
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Unable to save the item."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${item.name}"?`
    );

    if (!confirmed) return;

    try {
      await api.delete(`/api/items/${item.id}`);

      await fetchItems();

      alert("Item deleted successfully.");
    } catch (err) {
      alert(
        err.response?.data?.message || "Unable to delete this item."
      );
    }
  };

  const handleStatusChange = async (item) => {
    const isActive = item.isActive === false;

    const message = isActive
      ? `Reactivate ${item.name}?`
      : `Deactivate ${item.name}?`;

    if (!window.confirm(message)) return;

    try {
      await api.patch(`/api/items/${item.id}/status`, {
        isActive,
      });

      await fetchItems();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to change item status."
      );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl">

        {/* Page heading */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            {/* <h1 className="text-2xl font-bold text-slate-800">
              Item Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage stationery items and inventory details.
            </p> */}
          </div>

          <button
            onClick={openAddForm}
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
          >
            <Plus size={18} />
            Add New Item
          </button>
        </div>

        {/* Summary cards */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-100 p-3 text-blue-600">
                <Package size={22} />
              </div>
              <div>
                <p className="text-sm text-slate-500">Total Items</p>
                <h2 className="text-2xl font-bold text-slate-800">
                  {items.length}
                </h2>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Active Items</p>
            <h2 className="mt-2 text-2xl font-bold text-green-600">
              {items.filter((item) => item.isActive !== false).length}
            </h2>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Inactive Items</p>
            <h2 className="mt-2 text-2xl font-bold text-slate-500">
              {items.filter((item) => item.isActive === false).length}
            </h2>
          </div>
        </div>

        {/* Search and refresh */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={19}
            />
            <input
              type="text"
              placeholder="Search stationery items..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white py-3 pl-10 pr-4 outline-none focus:border-blue-500"
            />
          </div>

          <button
            onClick={fetchItems}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-slate-600 hover:bg-slate-100"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Items table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="px-5 py-4">No.</th>
                  <th className="px-5 py-4">Item Name</th>
                  <th className="px-5 py-4">Unit</th>
                  <th className="px-5 py-4">Opening Stock</th>
                  <th className="px-5 py-4">Received</th>
                  <th className="px-5 py-4">Issued</th>
                  <th className="px-5 py-4">Balance</th>
                  <th className="px-5 py-4">Reorder Level</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan="10"
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      Loading inventory items...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan="10"
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      No inventory items found.
                    </td>
                  </tr>
                ) : (
                  currentItems.map((item, index) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 text-slate-500">
                        {startIndex + index + 1}
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-800">
                        {item.name}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {item.unit || "Nos"}
                      </td>

                      <td className="px-5 py-4">
                        {Number(item.openingStock || 0)}
                      </td>

                      <td className="px-5 py-4 text-green-600">
                        {Number(item.receivedIn || 0)}
                      </td>

                      <td className="px-5 py-4 text-red-600">
                        {Number(item.issuedOut || 0)}
                      </td>

                      <td className="px-5 py-4 font-semibold text-slate-800">
                        {getBalance(item)}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {item.reorderLevel ?? "Not set"}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            item.isActive === false
                              ? "bg-slate-100 text-slate-600"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {item.isActive === false ? "Inactive" : "Active"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openEditForm(item)}
                            title="Edit item"
                            className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            onClick={() => handleStatusChange(item)}
                            title={
                              item.isActive === false
                                ? "Reactivate item"
                                : "Deactivate item"
                            }
                            className="rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                          >
                            {item.isActive === false
                              ? "Activate"
                              : "Deactivate"}
                          </button>

                          <button
                            onClick={() => handleDelete(item)}
                            title="Delete item"
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col gap-4 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              Showing{" "}
              {filteredItems.length === 0 ? 0 : startIndex + 1}
              {" "}to{" "}
              {Math.min(endIndex, filteredItems.length)}
              {" "}of {filteredItems.length} items
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setCurrentPage((page) => page - 1)}
                disabled={currentPage === 1}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              {Array.from({ length: totalPages }, (_, index) => (
                <button
                  key={index + 1}
                  onClick={() => setCurrentPage(index + 1)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${
                    currentPage === index + 1
                      ? "bg-blue-600 text-white"
                      : "border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {index + 1}
                </button>
              ))}

              <button
                onClick={() => setCurrentPage((page) => page + 1)}
                disabled={
                  currentPage === totalPages || totalPages === 0
                }
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* Add/Edit modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-800">
                  {editingItem ? "Edit Item" : "Add New Item"}
                </h2>

                <button
                  onClick={closeForm}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="mb-4">
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Item Name
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) =>
                      setForm({ ...form, name: e.target.value })
                    }
                    placeholder="Enter item name"
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div className="mb-4">
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={form.unit}
                    onChange={(e) =>
                      setForm({ ...form, unit: e.target.value })
                    }
                    placeholder="e.g. Nos, Box, Pack"
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div className="mb-5">
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Reorder Level
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.reorderLevel}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        reorderLevel: e.target.value,
                      })
                    }
                    placeholder="Leave blank if not set"
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                  />
                </div>

                {formError && (
                  <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {formError}
                  </div>
                )}

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="rounded-lg border border-slate-300 px-5 py-3 text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : editingItem
                        ? "Save Changes"
                        : "Add Item"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Items;
