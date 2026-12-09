import { useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Power,
  X,
  Truck,
  Mail,
  Phone,
  MapPin,
  User,
} from "lucide-react";
import api from "../services/api";

const emptyForm = {
  supplierName: "",
  contactPerson: "",
  phoneNumber: "",
  emailAddress: "",
  address: "",
  remarks: "",
};

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchSuppliers = async () => {
    try {
      setLoading(true);

      const response = await api.get("/api/suppliers");

      console.log("Supplier API response:", response.data);

      const supplierData = Array.isArray(response.data)
        ? response.data
        : response.data.suppliers || response.data.data || [];

      if (!Array.isArray(supplierData)) {
        throw new Error("Supplier API did not return a valid supplier list.");
      }

      setSuppliers(supplierData);
    } catch (error) {
      console.error("Error fetching suppliers:", error);
      alert(
        error.response?.data?.message ||
          error.message ||
          "Failed to load suppliers.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const filteredSuppliers = suppliers.filter((supplier) => {
    const searchText = search.toLowerCase();

    return (
      supplier.supplierName?.toLowerCase().includes(searchText) ||
      supplier.contactPerson?.toLowerCase().includes(searchText) ||
      supplier.phoneNumber?.toLowerCase().includes(searchText) ||
      supplier.emailAddress?.toLowerCase().includes(searchText)
    );
  });

  const openAddModal = () => {
    setEditingSupplier(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (supplier) => {
    setEditingSupplier(supplier);
    setForm({
      supplierName: supplier.supplierName || "",
      contactPerson: supplier.contactPerson || "",
      phoneNumber: supplier.phoneNumber || "",
      emailAddress: supplier.emailAddress || "",
      address: supplier.address || "",
      remarks: supplier.remarks || "",
    });
    setShowModal(true);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.supplierName.trim()) {
      alert("Please enter the supplier name.");
      return;
    }

    try {
      setSaving(true);

      if (editingSupplier) {
        await api.put(`/api/suppliers/${editingSupplier.id}`, form);
        alert("Supplier updated successfully.");
      } else {
        await api.post("/api/suppliers", form);
        alert("Supplier added successfully.");
      }

      setShowModal(false);
      setForm(emptyForm);
      setEditingSupplier(null);
      await fetchSuppliers();
    } catch (error) {
      console.error("Error saving supplier:", error);
      alert(error.response?.data?.message || "Failed to save supplier.");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (supplier) => {
    const action = supplier.isActive ? "deactivate" : "activate";

    if (!window.confirm(`Are you sure you want to ${action} this supplier?`)) {
      return;
    }

    try {
      await api.patch(`/api/suppliers/${supplier.id}/status`, {
        isActive: !supplier.isActive,
      });

      await fetchSuppliers();
    } catch (error) {
      console.error("Error updating supplier status:", error);
      alert(
        error.response?.data?.message || "Failed to update supplier status.",
      );
    }
  };

  const deleteSupplier = async (supplier) => {
    if (
      !window.confirm(
        `Are you sure you want to delete "${supplier.supplierName}"?`,
      )
    ) {
      return;
    }

    try {
      await api.delete(`/api/suppliers/${supplier.id}`);
      alert("Supplier deleted successfully.");
      await fetchSuppliers();
    } catch (error) {
      console.error("Error deleting supplier:", error);
      alert(error.response?.data?.message || "Failed to delete supplier.");
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            {/* <h1 className="text-2xl font-bold text-gray-800">
              Supplier Management
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage your stationery suppliers and their contact details.
            </p> */}
          </div>

          <button
            onClick={openAddModal}
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 font-medium text-white hover:bg-blue-700"
          >
            <Plus size={18} />
            Add Supplier
          </button>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Suppliers</p>
            <p className="mt-2 text-2xl font-bold text-gray-800">
              {suppliers.length}
            </p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Active Suppliers</p>
            <p className="mt-2 text-2xl font-bold text-green-600">
              {suppliers.filter((supplier) => supplier.isActive).length}
            </p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Inactive Suppliers</p>
            <p className="mt-2 text-2xl font-bold text-orange-600">
              {suppliers.filter((supplier) => !supplier.isActive).length}
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="text-lg font-semibold text-gray-800">
              Supplier List
            </h2>

            <div className="relative w-full sm:w-80">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="Search suppliers..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading suppliers...
            </p>
          ) : filteredSuppliers.length === 0 ? (
            <div className="py-12 text-center">
              <Truck size={40} className="mx-auto mb-3 text-gray-300" />
              <p className="font-medium text-gray-600">No suppliers found</p>
              <p className="mt-1 text-sm text-gray-400">
                Add a supplier or try a different search.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead>
                  <tr className="border-b bg-gray-50 text-sm text-gray-600">
                    <th className="px-4 py-3">Supplier Name</th>
                    <th className="px-4 py-3">Contact Person</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredSuppliers.map((supplier) => (
                    <tr
                      key={supplier.id}
                      className="border-b text-sm hover:bg-gray-50"
                    >
                      <td className="px-4 py-4 font-medium text-gray-800">
                        {supplier.supplierName}
                      </td>
                      <td className="px-4 py-4 text-gray-600">
                        {supplier.contactPerson || "-"}
                      </td>
                      <td className="px-4 py-4 text-gray-600">
                        {supplier.phoneNumber || "-"}
                      </td>
                      <td className="px-4 py-4 text-gray-600">
                        {supplier.emailAddress || "-"}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            supplier.isActive
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {supplier.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openEditModal(supplier)}
                            title="Edit supplier"
                            className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            onClick={() => toggleStatus(supplier)}
                            title={
                              supplier.isActive ? "Deactivate" : "Activate"
                            }
                            className="rounded-lg p-2 text-orange-600 hover:bg-orange-50"
                          >
                            <Power size={17} />
                          </button>

                          <button
                            onClick={() => deleteSupplier(supplier)}
                            title="Delete supplier"
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-800">
                {editingSupplier ? "Edit Supplier" : "Add New Supplier"}
              </h2>

              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Supplier Name *
                </label>
                <input
                  name="supplierName"
                  value={form.supplierName}
                  onChange={handleChange}
                  required
                  placeholder="Enter supplier name"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-2 text-sm font-medium text-gray-700">
                    <User size={15} /> Contact Person
                  </label>
                  <input
                    name="contactPerson"
                    value={form.contactPerson}
                    onChange={handleChange}
                    placeholder="Enter contact person"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-2 text-sm font-medium text-gray-700">
                    <Phone size={15} /> Phone Number
                  </label>
                  <input
                    name="phoneNumber"
                    value={form.phoneNumber}
                    onChange={handleChange}
                    placeholder="Enter phone number"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 flex items-center gap-2 text-sm font-medium text-gray-700">
                    <Mail size={15} /> Email Address
                  </label>
                  <input
                    type="email"
                    name="emailAddress"
                    value={form.emailAddress}
                    onChange={handleChange}
                    placeholder="Enter email address"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center gap-2 text-sm font-medium text-gray-700">
                  <MapPin size={15} /> Address
                </label>
                <textarea
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  rows="2"
                  placeholder="Enter supplier address"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Remarks
                </label>
                <textarea
                  name="remarks"
                  value={form.remarks}
                  onChange={handleChange}
                  rows="2"
                  placeholder="Additional notes..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingSupplier
                      ? "Update Supplier"
                      : "Save Supplier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
