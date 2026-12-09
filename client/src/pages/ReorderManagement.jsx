
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  RefreshCw,
  Search,
  Package,
  TrendingDown,
} from "lucide-react";
import api from "../services/api";

function ReorderManagement() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const fetchReorderItems = async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await api.get("/api/reorder");
      setItems(response.data.items || []);
    } catch (err) {
      console.error("Failed to load reorder items:", err);
      setError(
        err.response?.data?.message ||
          "Failed to load reorder items. Please try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchReorderItems();
  }, []);

  const filteredItems = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) return items;

    return items.filter((item) =>
      item.name?.toLowerCase().includes(keyword)
    );
  }, [items, search]);

  const totalShortage = items.reduce(
    (total, item) => total + Number(item.shortage || 0),
    0
  );

  const criticalItems = items.filter(
    (item) => Number(item.currentBalance) <= 0
  ).length;

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 px-5 sm:px-7 lg:px-10 pb-8">

      {/* Refresh Action */}
      <div className="flex flex-col justify-end gap-4 sm:flex-row sm:items-center mt-6">
        <button
          type="button"
          onClick={() => fetchReorderItems(true)}
          disabled={refreshing || loading}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={refreshing ? "animate-spin" : ""}
          />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">

        {/* Items Requiring Reorder */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Items Requiring Reorder
              </p>
              <h2 className="mt-3 text-3xl font-bold text-gray-800">
                {loading ? "..." : items.length}
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Items needing replenishment
              </p>
            </div>

            <div className="rounded-xl bg-orange-50 p-4 text-orange-600">
              <AlertTriangle size={26} />
            </div>
          </div>
        </div>

        {/* Out of Stock */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Out of Stock Items
              </p>
              <h2 className="mt-3 text-3xl font-bold text-red-600">
                {loading ? "..." : criticalItems}
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Items with zero available stock
              </p>
            </div>

            <div className="rounded-xl bg-red-50 p-4 text-red-600">
              <Package size={26} />
            </div>
          </div>
        </div>

        {/* Total Shortage */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md sm:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Total Shortage
              </p>
              <h2 className="mt-3 text-3xl font-bold text-gray-800">
                {loading ? "..." : totalShortage}
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Combined quantity below reorder levels
              </p>
            </div>

            <div className="rounded-xl bg-blue-50 p-4 text-blue-600">
              <TrendingDown size={26} />
            </div>
          </div>
        </div>
      </div>

      {/* Reorder Alert Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">

        {/* Table Header */}
        <div className="flex flex-col gap-4 border-b border-gray-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              Reorder Alert List
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Items with current stock at or below their reorder level.
            </p>
          </div>

          {/* Search */}
          <div className="relative w-full lg:w-80">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search stationery..."
              className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-4 text-sm text-gray-700 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="m-5 flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-red-700">{error}</p>

            <button
              type="button"
              onClick={() => fetchReorderItems(true)}
              className="text-sm font-semibold text-red-700 hover:underline"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 p-14">
            <RefreshCw size={28} className="animate-spin text-blue-600" />
            <p className="text-sm text-gray-500">
              Loading reorder information...
            </p>
          </div>
        ) : filteredItems.length === 0 ? (

          /* Empty State */
          <div className="flex flex-col items-center justify-center p-14 text-center">
            <div className="rounded-full bg-gray-100 p-5">
              <Package size={34} className="text-gray-400" />
            </div>

            <h3 className="mt-4 font-semibold text-gray-700">
              {items.length === 0
                ? "No Reorder Alerts"
                : "No Matching Items"}
            </h3>

            <p className="mt-2 max-w-md text-sm text-gray-500">
              {items.length === 0
                ? "No active items have reached their configured reorder levels."
                : "No stationery items match your search. Try another name."}
            </p>
          </div>
        ) : (

          /* Table */
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">

              <thead className="bg-gray-50">
                <tr className="border-b border-gray-200">
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    No.
                  </th>
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Item Name
                  </th>
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Current Stock
                  </th>
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Reorder Level
                  </th>
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Shortage
                  </th>
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredItems.map((item, index) => (
                  <tr
                    key={item.id}
                    className="transition hover:bg-blue-50/40"
                  >
                    <td className="px-5 py-4 text-gray-500">
                      {index + 1}
                    </td>

                    <td className="px-5 py-4">
                      <span className="font-medium text-gray-800">
                        {item.name}
                      </span>
                      <span className="ml-2 text-xs text-gray-400">
                        ({item.unit})
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`font-semibold ${
                          Number(item.currentBalance) === 0
                            ? "text-red-600"
                            : "text-gray-700"
                        }`}
                      >
                        {item.currentBalance}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {item.reorderLevel}
                    </td>

                    <td className="px-5 py-4">
                      <span className="font-semibold text-orange-600">
                        {item.shortage}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700">
                        <span className="mr-2 h-1.5 w-1.5 rounded-full bg-orange-500"></span>
                        Reorder Required
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Table Footer */}
        {!loading && filteredItems.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-gray-200 bg-gray-50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-gray-500">
              Showing {filteredItems.length} of {items.length} reorder items
            </p>

            <p className="text-xs text-gray-500">
              Last updated when data was refreshed
            </p>
          </div>
        )}
      </div>

      {/* Information Panel */}
      <div className="flex gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-5">
        <div className="mt-0.5 text-blue-600">
          <AlertTriangle size={20} />
        </div>

        <div>
          <h3 className="text-sm font-semibold text-blue-900">
            About Reorder Alerts
          </h3>

          <p className="mt-1 text-sm leading-6 text-blue-800">
            An item appears in this list when its current stock is equal to
            or below its reorder level. You can configure an item's reorder
            level from the Item Management page. Use the Refresh button
            to load the latest stock information.
          </p>
        </div>
      </div>

    </div>
  );
}

export default ReorderManagement;
