
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Plus,
  Search,
  Pencil,
  RefreshCw,
  X,
  Trash2,
  Users,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import api from "../services/api";

const emptyForm = {
  supplierName: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
};

function WarehouseSuppliers() {
  const { t } = useTranslation();

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/warehouse/suppliers");
      setSuppliers(response.data.suppliers || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("warehouseSuppliers.loadError")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const filteredSuppliers = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return suppliers.filter((supplier) => {
      return (
        (supplier.supplierName || "").toLowerCase().includes(searchText) ||
        (supplier.contactPerson || "").toLowerCase().includes(searchText) ||
        (supplier.phone || "").toLowerCase().includes(searchText) ||
        (supplier.email || "").toLowerCase().includes(searchText)
      );
    });
  }, [suppliers, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredSuppliers.length / itemsPerPage)
  );

  const paginatedSuppliers = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;

    return filteredSuppliers.slice(
      startIndex,
      startIndex + itemsPerPage
    );
  }, [filteredSuppliers, currentPage, itemsPerPage]);

  const firstItem =
    filteredSuppliers.length === 0
      ? 0
      : (currentPage - 1) * itemsPerPage + 1;

  const lastItem = Math.min(
    currentPage * itemsPerPage,
    filteredSuppliers.length
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, itemsPerPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const getPageNumbers = () => {
    const maxVisiblePages = 5;

    let startPage = Math.max(
      1,
      currentPage - Math.floor(maxVisiblePages / 2)
    );

    let endPage = Math.min(
      totalPages,
      startPage + maxVisiblePages - 1
    );

    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(
        1,
        endPage - maxVisiblePages + 1
      );
    }

    return Array.from(
      { length: endPage - startPage + 1 },
      (_, index) => startPage + index
    );
  };

  const openAddForm = () => {
    setEditingSupplier(null);
    setForm({ ...emptyForm });
    setFormError("");
    setShowForm(true);
  };

  const openEditForm = (supplier) => {
    setEditingSupplier(supplier);

    setForm({
      supplierName: supplier.supplierName || "",
      contactPerson: supplier.contactPerson || "",
      phone: supplier.phone || "",
      email: supplier.email || "",
      address: supplier.address || "",
    });

    setFormError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingSupplier(null);
    setForm({ ...emptyForm });
    setFormError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!form.supplierName.trim()) {
      setFormError(t("warehouseSuppliers.requiredSupplierName"));
      return;
    }

    try {
      setSaving(true);

      const payload = {
        supplierName: form.supplierName.trim(),
        contactPerson: form.contactPerson.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
      };

      if (editingSupplier) {
        await api.put(
          `/api/warehouse/suppliers/${editingSupplier.id}`,
          payload
        );
      } else {
        await api.post("/api/warehouse/suppliers", payload);
      }

      closeForm();
      await fetchSuppliers();
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
          t("warehouseSuppliers.saveError")
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (supplier) => {
    try {
      setError("");

      await api.patch(
        `/api/warehouse/suppliers/${supplier.id}/status`,
        { isActive: !supplier.isActive }
      );

      await fetchSuppliers();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("warehouseSuppliers.statusError")
      );
    }
  };

  const deleteSupplier = async (supplier) => {
    const confirmed = window.confirm(
      t("warehouseSuppliers.deleteConfirm", {
        name: supplier.supplierName,
      })
    );

    if (!confirmed) return;

    try {
      setError("");

      await api.delete(
        `/api/warehouse/suppliers/${supplier.id}`
      );

      await fetchSuppliers();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("warehouseSuppliers.deleteError")
      );
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 px-5 pb-8 sm:px-7 lg:px-10">

      {/* Page Actions */}
      <div className="mt-6 flex flex-col justify-end gap-4 sm:flex-row sm:items-center">
        <button
          onClick={openAddForm}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus size={18} />
          {t("warehouseSuppliers.addSupplier")}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                {t("warehouseSuppliers.totalSuppliers")}
              </p>

              <p className="mt-2 text-2xl font-bold text-slate-800">
                {suppliers.length}
              </p>
            </div>

            <Users className="text-blue-600" size={30} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="text-sm text-slate-500">
              {t("warehouseSuppliers.activeSuppliers")}
            </p>

            <p className="mt-2 text-2xl font-bold text-green-600">
              {suppliers.filter((supplier) => supplier.isActive).length}
            </p>
          </div>
        </div>
      </div>

      {/* Supplier Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-800">
            {t("warehouseSuppliers.supplierList")}
          </h2>

          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("warehouseSuppliers.searchPlaceholder")}
                className="w-full rounded-lg border border-slate-300 py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-500 sm:w-64"
              />
            </div>

            <button
              onClick={fetchSuppliers}
              disabled={loading}
              className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              title={t("warehouseSuppliers.refresh")}
            >
              <RefreshCw
                size={18}
                className={loading ? "animate-spin" : ""}
              />
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-3">
                  {t("warehouseSuppliers.supplierName")}
                </th>
                <th className="px-4 py-3">
                  {t("warehouseSuppliers.contactPerson")}
                </th>
                <th className="px-4 py-3">
                  {t("warehouseSuppliers.phone")}
                </th>
                <th className="px-4 py-3">
                  {t("warehouseSuppliers.email")}
                </th>
                <th className="px-4 py-3">
                  {t("warehouseSuppliers.status")}
                </th>
                <th className="px-4 py-3 text-center">
                  {t("warehouseSuppliers.actions")}
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-slate-500">
                    {t("warehouseSuppliers.loading")}
                  </td>
                </tr>
              ) : paginatedSuppliers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-slate-500">
                    {t("warehouseSuppliers.noSuppliers")}
                  </td>
                </tr>
              ) : (
                paginatedSuppliers.map((supplier) => (
                  <tr
                    key={supplier.id}
                    className="border-b border-slate-100 hover:bg-slate-50"
                  >
                    <td className="px-4 py-4 font-medium text-slate-800">
                      {supplier.supplierName}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {supplier.contactPerson || "-"}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {supplier.phone || "-"}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {supplier.email || "-"}
                    </td>

                    <td className="px-4 py-4">
                      <button
                        onClick={() => toggleStatus(supplier)}
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          supplier.isActive
                            ? "bg-green-100 text-green-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {supplier.isActive
                          ? t("warehouseSuppliers.active")
                          : t("warehouseSuppliers.inactive")}
                      </button>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex justify-center gap-2">
                        <button
                          onClick={() => openEditForm(supplier)}
                          className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                          title={t("warehouseSuppliers.edit")}
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          onClick={() => deleteSupplier(supplier)}
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          title={t("warehouseSuppliers.delete")}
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

        {/* Pagination Controls */}
        {!loading && filteredSuppliers.length > 0 && (
          <div className="mt-5 flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <span>{t("warehouseSuppliers.rowsPerPage")}</span>

              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-blue-500"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>

              <span className="ml-1">
                {t("warehouseSuppliers.showing")} {firstItem}–
                {lastItem} {t("warehouseSuppliers.of")}{" "}
                {filteredSuppliers.length}{" "}
                {t("warehouseSuppliers.suppliers")}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-start gap-1 sm:justify-end">
              <button
                onClick={() =>
                  setCurrentPage((page) => Math.max(1, page - 1))
                }
                disabled={currentPage === 1}
                className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                title={t("warehouseSuppliers.previousPage")}
              >
                <ChevronLeft size={18} />
              </button>

              {getPageNumbers().map((page) => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`min-w-9 rounded-lg px-3 py-2 text-sm font-medium ${
                    currentPage === page
                      ? "bg-blue-600 text-white"
                      : "border border-slate-300 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {page}
                </button>
              ))}

              <button
                onClick={() =>
                  setCurrentPage((page) =>
                    Math.min(totalPages, page + 1)
                  )
                }
                disabled={currentPage === totalPages}
                className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                title={t("warehouseSuppliers.nextPage")}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Supplier Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">
                {editingSupplier
                  ? t("warehouseSuppliers.editSupplier")
                  : t("warehouseSuppliers.addWarehouseSupplier")}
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
                  {t("warehouseSuppliers.supplierName")} *
                </label>

                <input
                  type="text"
                  value={form.supplierName}
                  onChange={(e) =>
                    setForm({ ...form, supplierName: e.target.value })
                  }
                  required
                  placeholder={t("warehouseSuppliers.supplierNamePlaceholder")}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div className="mb-4">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  {t("warehouseSuppliers.contactPerson")}
                </label>

                <input
                  type="text"
                  value={form.contactPerson}
                  onChange={(e) =>
                    setForm({ ...form, contactPerson: e.target.value })
                  }
                  placeholder={t("warehouseSuppliers.contactPersonPlaceholder")}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div className="mb-4">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  {t("warehouseSuppliers.phone")}
                </label>

                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) =>
                    setForm({ ...form, phone: e.target.value })
                  }
                  placeholder={t("warehouseSuppliers.phonePlaceholder")}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div className="mb-4">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  {t("warehouseSuppliers.email")}
                </label>

                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  placeholder={t("warehouseSuppliers.emailPlaceholder")}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div className="mb-5">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  {t("warehouseSuppliers.address")}
                </label>

                <textarea
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  rows="3"
                  placeholder={t("warehouseSuppliers.addressPlaceholder")}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              {formError && (
                <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  {t("warehouseSuppliers.cancel")}
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving
                    ? t("warehouseSuppliers.saving")
                    : editingSupplier
                      ? t("warehouseSuppliers.updateSupplier")
                      : t("warehouseSuppliers.saveSupplier")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default WarehouseSuppliers;
