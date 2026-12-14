
import { useEffect, useMemo, useState } from "react";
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
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import api from "../services/api";
import { useTranslation } from "react-i18next";

const emptyForm = {
  supplierName: "",
  contactPerson: "",
  phoneNumber: "",
  emailAddress: "",
  address: "",
  remarks: "",
};

export default function Suppliers() {
  const { t } = useTranslation();

  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchSuppliers = async () => {
    try {
      setLoading(true);

      const response = await api.get("/api/suppliers");

      console.log("Supplier API response:", response.data);

      const supplierData = Array.isArray(response.data)
        ? response.data
        : response.data.suppliers || response.data.data || [];

      if (!Array.isArray(supplierData)) {
        throw new Error(t("suppliers.errors.invalidResponse"));
      }

      setSuppliers(supplierData);
    } catch (error) {
      console.error("Error fetching suppliers:", error);
      alert(
        error.response?.data?.message ||
          error.message ||
          t("suppliers.errors.load")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  // SEARCH AND FILTER
  const filteredSuppliers = useMemo(() => {
    const searchText = search.toLowerCase().trim();

    return suppliers.filter((supplier) => {
      return (
        supplier.supplierName?.toLowerCase().includes(searchText) ||
        supplier.contactPerson?.toLowerCase().includes(searchText) ||
        supplier.phoneNumber?.toLowerCase().includes(searchText) ||
        supplier.emailAddress?.toLowerCase().includes(searchText)
      );
    });
  }, [suppliers, search]);

  // PAGINATION
  const totalPages = Math.max(
    1,
    Math.ceil(filteredSuppliers.length / itemsPerPage)
  );

  const startIndex = (currentPage - 1) * itemsPerPage;

  const paginatedSuppliers = filteredSuppliers.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const firstItem =
    filteredSuppliers.length === 0 ? 0 : startIndex + 1;

  const lastItem = Math.min(
    startIndex + itemsPerPage,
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

  // MODAL FUNCTIONS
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

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // ADD / UPDATE SUPPLIER
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.supplierName.trim()) {
      alert(t("suppliers.errors.nameRequired"));
      return;
    }

    try {
      setSaving(true);

      if (editingSupplier) {
        await api.put(`/api/suppliers/${editingSupplier.id}`, form);
        alert(t("suppliers.messages.updated"));
      } else {
        await api.post("/api/suppliers", form);
        alert(t("suppliers.messages.added"));
      }

      setShowModal(false);
      setForm(emptyForm);
      setEditingSupplier(null);

      await fetchSuppliers();
    } catch (error) {
      console.error("Error saving supplier:", error);

      alert(
        error.response?.data?.message ||
          t("suppliers.errors.save")
      );
    } finally {
      setSaving(false);
    }
  };

  // ACTIVATE / DEACTIVATE SUPPLIER
  const toggleStatus = async (supplier) => {
    const message = supplier.isActive
      ? t("suppliers.confirm.deactivate")
      : t("suppliers.confirm.activate");

    if (!window.confirm(message)) {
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
        error.response?.data?.message ||
          t("suppliers.errors.status")
      );
    }
  };

  // DELETE SUPPLIER
  const deleteSupplier = async (supplier) => {
    if (
      !window.confirm(
        t("suppliers.confirm.delete", {
          name: supplier.supplierName,
        })
      )
    ) {
      return;
    }

    try {
      await api.delete(`/api/suppliers/${supplier.id}`);

      alert(t("suppliers.messages.deleted"));

      await fetchSuppliers();
    } catch (error) {
      console.error("Error deleting supplier:", error);

      alert(
        error.response?.data?.message ||
          t("suppliers.errors.delete")
      );
    }
  };

  // PAGE BUTTONS
  const getPageNumbers = () => {
    const pages = [];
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
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let page = startPage; page <= endPage; page++) {
      pages.push(page);
    }

    return pages;
  };

  // RENDER
  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-7xl">

        {/* HEADER */}
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div></div>

          <button
            onClick={openAddModal}
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 font-medium text-white hover:bg-blue-700"
          >
            <Plus size={18} />
            {t("suppliers.addSupplier")}
          </button>
        </div>

        {/* SUMMARY CARDS */}
        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">
              {t("suppliers.summary.total")}
            </p>

            <p className="mt-2 text-2xl font-bold text-gray-800">
              {suppliers.length}
            </p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">
              {t("suppliers.summary.active")}
            </p>

            <p className="mt-2 text-2xl font-bold text-green-600">
              {suppliers.filter((supplier) => supplier.isActive).length}
            </p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">
              {t("suppliers.summary.inactive")}
            </p>

            <p className="mt-2 text-2xl font-bold text-orange-600">
              {suppliers.filter((supplier) => !supplier.isActive).length}
            </p>
          </div>

        </div>

        {/* SUPPLIER TABLE */}
        <div className="rounded-xl bg-white p-5 shadow-sm">

          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">

            <h2 className="text-lg font-semibold text-gray-800">
              {t("suppliers.listTitle")}
            </h2>

            <div className="relative w-full sm:w-80">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                placeholder={t("suppliers.searchPlaceholder")}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

          </div>

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              {t("suppliers.loading")}
            </p>
          ) : filteredSuppliers.length === 0 ? (
            <div className="py-12 text-center">
              <Truck size={40} className="mx-auto mb-3 text-gray-300" />

              <p className="font-medium text-gray-600">
                {t("suppliers.noResults")}
              </p>

              <p className="mt-1 text-sm text-gray-400">
                {t("suppliers.noResultsHint")}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">

                <table className="w-full min-w-[900px] text-left">

                  <thead>
                    <tr className="border-b bg-gray-50 text-sm text-gray-600">
                      <th className="px-4 py-3">{t("suppliers.table.name")}</th>
                      <th className="px-4 py-3">{t("suppliers.table.contactPerson")}</th>
                      <th className="px-4 py-3">{t("suppliers.table.phone")}</th>
                      <th className="px-4 py-3">{t("suppliers.table.email")}</th>
                      <th className="px-4 py-3">{t("suppliers.table.status")}</th>
                      <th className="px-4 py-3 text-center">{t("suppliers.table.actions")}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {paginatedSuppliers.map((supplier) => (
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
                            {supplier.isActive
                              ? t("suppliers.status.active")
                              : t("suppliers.status.inactive")}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex items-center justify-center gap-2">

                            <button
                              onClick={() => openEditModal(supplier)}
                              title={t("suppliers.actions.edit")}
                              className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                            >
                              <Pencil size={17} />
                            </button>

                            <button
                              onClick={() => toggleStatus(supplier)}
                              title={
                                supplier.isActive
                                  ? t("suppliers.actions.deactivate")
                                  : t("suppliers.actions.activate")
                              }
                              className="rounded-lg p-2 text-orange-600 hover:bg-orange-50"
                            >
                              <Power size={17} />
                            </button>

                            <button
                              onClick={() => deleteSupplier(supplier)}
                              title={t("suppliers.actions.delete")}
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

              {/* PAGINATION CONTROLS */}
              <div className="mt-5 flex flex-col justify-between gap-4 border-t border-gray-200 pt-4 sm:flex-row sm:items-center">

                <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">

                  <span>
                    {t("suppliers.pagination.showing", {
                      from: firstItem,
                      to: lastItem,
                      total: filteredSuppliers.length,
                    })}
                  </span>

                  <div className="flex items-center gap-2">
                    <label htmlFor="supplierPageSize">
                      {t("suppliers.pagination.rows")}
                    </label>

                    <select
                      id="supplierPageSize"
                      value={itemsPerPage}
                      onChange={(event) =>
                        setItemsPerPage(Number(event.target.value))
                      }
                      className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 outline-none focus:border-blue-500"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                  </div>

                </div>

                <div className="flex items-center gap-1">

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((previous) => Math.max(1, previous - 1))
                    }
                    disabled={currentPage === 1}
                    className="rounded-lg border border-gray-300 p-2 text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                    title={t("suppliers.pagination.previous")}
                  >
                    <ChevronLeft size={18} />
                  </button>

                  {getPageNumbers().map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`min-w-9 rounded-lg px-3 py-2 text-sm font-medium ${
                        currentPage === page
                          ? "bg-blue-600 text-white"
                          : "border border-gray-300 text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((previous) =>
                        Math.min(totalPages, previous + 1)
                      )
                    }
                    disabled={currentPage === totalPages}
                    className="rounded-lg border border-gray-300 p-2 text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                    title={t("suppliers.pagination.next")}
                  >
                    <ChevronRight size={18} />
                  </button>

                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ADD / EDIT SUPPLIER MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">

            <div className="flex items-center justify-between border-b px-6 py-4">

              <h2 className="text-lg font-semibold text-gray-800">
                {editingSupplier
                  ? t("suppliers.form.editTitle")
                  : t("suppliers.form.addTitle")}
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
                  {t("suppliers.form.name")} *
                </label>

                <input
                  name="supplierName"
                  value={form.supplierName}
                  onChange={handleChange}
                  required
                  placeholder={t("suppliers.form.namePlaceholder")}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <div>
                  <label className="mb-1 flex items-center gap-2 text-sm font-medium text-gray-700">
                    <User size={15} />
                    {t("suppliers.form.contactPerson")}
                  </label>

                  <input
                    name="contactPerson"
                    value={form.contactPerson}
                    onChange={handleChange}
                    placeholder={t("suppliers.form.contactPlaceholder")}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-2 text-sm font-medium text-gray-700">
                    <Phone size={15} />
                    {t("suppliers.form.phone")}
                  </label>

                  <input
                    name="phoneNumber"
                    value={form.phoneNumber}
                    onChange={handleChange}
                    placeholder={t("suppliers.form.phonePlaceholder")}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 flex items-center gap-2 text-sm font-medium text-gray-700">
                    <Mail size={15} />
                    {t("suppliers.form.email")}
                  </label>

                  <input
                    type="email"
                    name="emailAddress"
                    value={form.emailAddress}
                    onChange={handleChange}
                    placeholder={t("suppliers.form.emailPlaceholder")}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                  />
                </div>

              </div>

              <div>
                <label className="mb-1 flex items-center gap-2 text-sm font-medium text-gray-700">
                  <MapPin size={15} />
                  {t("suppliers.form.address")}
                </label>

                <textarea
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  rows="2"
                  placeholder={t("suppliers.form.addressPlaceholder")}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {t("suppliers.form.remarks")}
                </label>

                <textarea
                  name="remarks"
                  value={form.remarks}
                  onChange={handleChange}
                  rows="2"
                  placeholder={t("suppliers.form.remarksPlaceholder")}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 border-t pt-4">

                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50"
                >
                  {t("suppliers.form.cancel")}
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving
                    ? t("suppliers.form.saving")
                    : editingSupplier
                      ? t("suppliers.form.update")
                      : t("suppliers.form.save")}
                </button>

              </div>

            </form>
          </div>
        </div>
      )}
    </div>
  );
}
