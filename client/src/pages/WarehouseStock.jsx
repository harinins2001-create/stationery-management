import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Search,
  RefreshCw,
  Package,
  AlertTriangle,
  XCircle,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import api from "../services/api";

function getStockStatus(currentStock, reorderLevel, t) {
  const stock = Number(currentStock || 0);
  const reorder = Number(reorderLevel || 0);

  if (stock === 0) {
    return {
      label: t("warehouseStock.outOfStock"),
      className: "bg-red-100 text-red-700",
    };
  }

  if (stock <= reorder) {
    return {
      label: t("warehouseStock.reorderLevelReached"),
      className: "bg-orange-100 text-orange-700",
    };
  }

  if (stock <= reorder + 2) {
    return {
      label: t("warehouseStock.lowStock"),
      className: "bg-yellow-100 text-yellow-700",
    };
  }

  return {
    label: t("warehouseStock.inStock"),
    className: "bg-green-100 text-green-700",
  };
}

function WarehouseStock() {
  const { t } = useTranslation();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const fetchItems = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/warehouse/items");
      setItems(response.data.items || []);
      setCurrentPage(1);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          t("warehouseStock.loadError")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const activeItems = items.filter(
    (item) => item.isActive !== false
  );

  const getCount = (status) =>
    activeItems.filter(
      (item) =>
        getStockStatus(
          item.currentStock,
          item.reorderLevel,
          t
        ).label === t(status)
    ).length;

  const filteredItems = activeItems.filter((item) => {
    const searchText = search.toLowerCase();

    return (
      (item.itemCode || "").toLowerCase().includes(searchText) ||
      (item.name || "").toLowerCase().includes(searchText) ||
      (item.category || "").toLowerCase().includes(searchText)
    );
  });

  // Pagination calculations
  const totalItems = filteredItems.length;
  const totalPages = Math.ceil(totalItems / pageSize);

  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);

  const paginatedItems = filteredItems.slice(
    startIndex,
    endIndex
  );

  const handleSearch = (value) => {
    setSearch(value);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (e) => {
    setPageSize(Number(e.target.value));
    setCurrentPage(1);
  };

  const goToPage = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  // Keep current page valid if filtered results change.
  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    } else if (totalPages === 0 && currentPage !== 1) {
      setCurrentPage(1);
    }
  }, [totalPages, currentPage]);

  // Page numbers with a maximum of five visible buttons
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
      startPage = Math.max(
        1,
        endPage - maxVisiblePages + 1
      );
    }

    for (let page = startPage; page <= endPage; page++) {
      pages.push(page);
    }

    return pages;
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div></div>

          <button
            onClick={fetchItems}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            {t("warehouseStock.refreshStock")}
          </button>
        </div>

        {/* Summary Cards */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">

          {/* Total Items */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <Package className="text-blue-600" size={25} />

              <div>
                <p className="text-sm text-slate-500">
                  {t("warehouseStock.totalItems")}
                </p>

                <h2 className="text-2xl font-bold text-slate-800">
                  {activeItems.length}
                </h2>
              </div>
            </div>
          </div>

          {/* In Stock */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">
              {t("warehouseStock.inStock")}
            </p>

            <h2 className="mt-2 text-2xl font-bold text-green-600">
              {getCount("warehouseStock.inStock")}
            </h2>
          </div>

          {/* Low Stock */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">
              {t("warehouseStock.lowStock")}
            </p>

            <h2 className="mt-2 text-2xl font-bold text-yellow-600">
              {getCount("warehouseStock.lowStock")}
            </h2>
          </div>

          {/* Reorder Level Reached */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-orange-600" size={20} />

              <p className="text-sm text-slate-500">
                {t("warehouseStock.reorderLevelReached")}
              </p>
            </div>

            <h2 className="mt-2 text-2xl font-bold text-orange-600">
              {getCount("warehouseStock.reorderLevelReached")}
            </h2>
          </div>

          {/* Out of Stock */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <XCircle className="text-red-600" size={20} />

              <p className="text-sm text-slate-500">
                {t("warehouseStock.outOfStock")}
              </p>
            </div>

            <h2 className="mt-2 text-2xl font-bold text-red-600">
              {getCount("warehouseStock.outOfStock")}
            </h2>
          </div>

        </div>

        {/* Search */}
        <div className="mb-5">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={19}
            />

            <input
              type="text"
              placeholder={t("warehouseStock.searchPlaceholder")}
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white py-3 pl-10 pr-4 outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Stock Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="px-5 py-4">
                    {t("warehouseStock.number")}
                  </th>

                  <th className="px-5 py-4">
                    {t("warehouseStock.itemCode")}
                  </th>

                  <th className="px-5 py-4">
                    {t("warehouseStock.itemName")}
                  </th>

                  <th className="px-5 py-4">
                    {t("warehouseStock.category")}
                  </th>

                  <th className="px-5 py-4">
                    {t("warehouseStock.unit")}
                  </th>

                  <th className="px-5 py-4">
                    {t("warehouseStock.openingStock")}
                  </th>

                  <th className="px-5 py-4">
                    {t("warehouseStock.totalReceived")}
                  </th>

                  <th className="px-5 py-4">
                    {t("warehouseStock.totalIssued")}
                  </th>

                  <th className="px-5 py-4">
                    {t("warehouseStock.currentStock")}
                  </th>

                  <th className="px-5 py-4">
                    {t("warehouseStock.reorderLevel")}
                  </th>

                  <th className="px-5 py-4">
                    {t("warehouseStock.stockStatus")}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan="11"
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      {t("warehouseStock.loading")}
                    </td>
                  </tr>
                ) : paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan="11"
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      {t("warehouseStock.noItems")}
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item, index) => {
                    const status = getStockStatus(
                      item.currentStock,
                      item.reorderLevel,
                      t
                    );

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          {startIndex + index + 1}
                        </td>

                        <td className="px-5 py-4 font-medium">
                          {item.itemCode}
                        </td>

                        <td className="px-5 py-4 font-medium text-slate-800">
                          {item.name}
                        </td>

                        <td className="px-5 py-4">
                          {item.category || "-"}
                        </td>

                        <td className="px-5 py-4">
                          {item.unit || "-"}
                        </td>

                        <td className="px-5 py-4">
                          {Number(item.openingStock || 0)}
                        </td>

                        <td className="px-5 py-4 text-green-700">
                          {Number(item.totalStockIn || 0)}
                        </td>

                        <td className="px-5 py-4 text-red-600">
                          {Number(item.totalStockOut || 0)}
                        </td>

                        <td className="px-5 py-4 font-bold text-slate-800">
                          {Number(item.currentStock || 0)}
                        </td>

                        <td className="px-5 py-4">
                          {Number(item.reorderLevel || 0)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
                          >
                            {status.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {!loading && totalItems > 0 && (
            <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-200 px-5 py-4 sm:flex-row">

              <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                <span>
                  {t("warehouseStock.showing")}{" "}
                  <strong>{startIndex + 1}</strong>{" "}
                  {t("warehouseStock.to")}{" "}
                  <strong>{endIndex}</strong>{" "}
                  {t("warehouseStock.of")}{" "}
                  <strong>{totalItems}</strong>{" "}
                  {t("warehouseStock.items")}
                </span>

                <div className="flex items-center gap-2">
                  <label htmlFor="pageSize">
                    {t("warehouseStock.rowsPerPage")}
                  </label>

                  <select
                    id="pageSize"
                    value={pageSize}
                    onChange={handlePageSizeChange}
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 outline-none focus:border-blue-500"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                  title={t("warehouseStock.previousPage")}
                >
                  <ChevronLeft size={18} />
                </button>

                {getPageNumbers().map((page) => (
                  <button
                    key={page}
                    onClick={() => goToPage(page)}
                    className={`min-w-9 rounded-lg px-3 py-2 text-sm font-medium ${
                      currentPage === page
                        ? "bg-blue-600 text-white"
                        : "border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                  title={t("warehouseStock.nextPage")}
                >
                  <ChevronRight size={18} />
                </button>
              </div>

            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
          <CheckCircle size={15} />
          {t("warehouseStock.footerNote")}
        </div>

      </div>
    </div>
  );
}

export default WarehouseStock;