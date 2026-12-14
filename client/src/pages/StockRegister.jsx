import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  RefreshCw,
  Search,
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  History,
} from "lucide-react";
import api from "../services/api";

function StockRegister() {
  const { t, i18n } = useTranslation();

  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [transactionFilter, setTransactionFilter] = useState("All");

  // Separate pagination for both tables
  const itemsPerPage = 5;
  const [itemsPage, setItemsPage] = useState(1);
  const [transactionsPage, setTransactionsPage] = useState(1);

  const fetchStockRegister = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/stock-register");

      setItems(response.data.items || []);
      setTransactions(response.data.transactions || []);
    } catch (err) {
      console.error("Stock register error:", err);

      setError(
        err.response?.data?.message ||
          t("stockRegister.errors.load")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStockRegister();
  }, []);

  // Reset both tables when search changes
  useEffect(() => {
    setItemsPage(1);
    setTransactionsPage(1);
  }, [search]);

  // Reset transaction pagination when filter changes
  useEffect(() => {
    setTransactionsPage(1);
  }, [transactionFilter]);

  // Filter inventory items
  const filteredItems = useMemo(() => {
    return items.filter((item) =>
      item.name?.toLowerCase().includes(search.toLowerCase())
    );
  }, [items, search]);

  // Filter stock transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((transaction) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        transaction.itemName?.toLowerCase().includes(searchText) ||
        transaction.referenceNumber?.toLowerCase().includes(searchText) ||
        transaction.purchaseOrderNumber?.toLowerCase().includes(searchText);

      const matchesType =
        transactionFilter === "All" ||
        transaction.transactionType === transactionFilter;

      return matchesSearch && matchesType;
    });
  }, [transactions, search, transactionFilter]);

  // Current Stock Balances pagination
  const totalItemsPages = Math.max(
    1,
    Math.ceil(filteredItems.length / itemsPerPage)
  );

  const itemsStartIndex = (itemsPage - 1) * itemsPerPage;

  const currentItems = filteredItems.slice(
    itemsStartIndex,
    itemsStartIndex + itemsPerPage
  );

  // Stock Movement History pagination
  const totalTransactionPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / itemsPerPage)
  );

  const transactionsStartIndex =
    (transactionsPage - 1) * itemsPerPage;

  const currentTransactions = filteredTransactions.slice(
    transactionsStartIndex,
    transactionsStartIndex + itemsPerPage
  );

  const totalItems = items.length;

  const totalOpeningStock = items.reduce(
    (total, item) => total + Number(item.openingStock || 0),
    0
  );

  const totalReceived = items.reduce(
    (total, item) => total + Number(item.receivedIn || 0),
    0
  );

  const totalIssued = items.reduce(
    (total, item) => total + Number(item.issuedOut || 0),
    0
  );

  const totalBalance = items.reduce(
    (total, item) => total + Number(item.balance || 0),
    0
  );

  // Format date according to selected language
  const formatDate = (date) => {
    if (!date) return "-";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return date;

    const locale = i18n.language === "zh" ? "zh-CN" : "en-GB";

    return parsedDate.toLocaleDateString(locale);
  };

  // Reusable pagination component
  const renderPagination = (
    currentPage,
    totalPages,
    totalRecords,
    startIndex,
    setPage
  ) => {
    const endIndex = Math.min(
      startIndex + itemsPerPage,
      totalRecords
    );

    return (
      <div className="flex flex-col gap-4 border-t border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-500">
          {t("stockRegister.pagination.showing")}{" "}
          {totalRecords === 0 ? 0 : startIndex + 1}
          {" "}{t("stockRegister.pagination.to")}{" "}
          {endIndex}
          {" "}{t("stockRegister.pagination.of")} {totalRecords}{" "}
          {t("stockRegister.pagination.records")}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((page) => page - 1)}
            disabled={currentPage === 1}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t("stockRegister.pagination.previous")}
          </button>

          {Array.from({ length: totalPages }, (_, index) => (
            <button
              type="button"
              key={index + 1}
              onClick={() => setPage(index + 1)}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                currentPage === index + 1
                  ? "bg-blue-600 text-white"
                  : "border border-gray-200 text-gray-600 hover:bg-gray-100"
              }`}
            >
              {index + 1}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setPage((page) => page + 1)}
            disabled={
              currentPage === totalPages || totalRecords === 0
            }
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t("stockRegister.pagination.next")}
          </button>
        </div>
      </div>
    );
  };

  const summaryCards = [
    {
      title: t("stockRegister.summary.totalItems"),
      value: totalItems,
      icon: Package,
      color: "bg-blue-100 text-blue-600",
    },
    {
      title: t("stockRegister.summary.openingStock"),
      value: totalOpeningStock,
      icon: Package,
      color: "bg-purple-100 text-purple-600",
    },
    {
      title: t("stockRegister.summary.totalReceived"),
      value: totalReceived,
      icon: ArrowDownToLine,
      color: "bg-green-100 text-green-600",
    },
    {
      title: t("stockRegister.summary.totalIssued"),
      value: totalIssued,
      icon: ArrowUpFromLine,
      color: "bg-orange-100 text-orange-600",
    },
    {
      title: t("stockRegister.summary.currentBalance"),
      value: totalBalance,
      icon: History,
      color: "bg-indigo-100 text-indigo-600",
    },
  ];

  return (
    <div className="space-y-6 p-6">
      {/* PAGE HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div></div>

        <button
          type="button"
          onClick={fetchStockRegister}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw size={17} />
          {t("stockRegister.actions.refresh")}
        </button>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-lg bg-white p-10 text-center text-gray-500 shadow-sm">
          {t("stockRegister.loading")}
        </div>
      ) : (
        <>
          {/* SUMMARY CARDS */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {summaryCards.map((card) => {
              const Icon = card.icon;

              return (
                <div
                  key={card.title}
                  className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">
                        {card.title}
                      </p>

                      <h2 className="mt-2 text-2xl font-bold text-gray-800">
                        {card.value.toLocaleString()}
                      </h2>
                    </div>

                    <div className={`rounded-lg p-3 ${card.color}`}>
                      <Icon size={22} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* INVENTORY BALANCE TABLE */}
          <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">
                  {t("stockRegister.items.title")}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {t("stockRegister.items.description")}
                </p>
              </div>

              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  type="text"
                  placeholder={t("stockRegister.items.searchPlaceholder")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-lg border py-2 pl-10 pr-4 outline-none focus:border-blue-500 sm:w-64"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-5 py-3">
                      {t("stockRegister.items.table.itemName")}
                    </th>

                    <th className="px-5 py-3">
                      {t("stockRegister.items.table.unit")}
                    </th>

                    <th className="px-5 py-3 text-right">
                      {t("stockRegister.items.table.openingStock")}
                    </th>

                    <th className="px-5 py-3 text-right">
                      {t("stockRegister.items.table.received")}
                    </th>

                    <th className="px-5 py-3 text-right">
                      {t("stockRegister.items.table.issued")}
                    </th>

                    <th className="px-5 py-3 text-right">
                      {t("stockRegister.items.table.currentBalance")}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {currentItems.length > 0 ? (
                    currentItems.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="px-5 py-3 font-medium text-gray-800">
                          {item.name}
                        </td>

                        <td className="px-5 py-3 text-gray-600">
                          {item.unit || "-"}
                        </td>

                        <td className="px-5 py-3 text-right">
                          {item.openingStock}
                        </td>

                        <td className="px-5 py-3 text-right text-green-700">
                          {item.receivedIn}
                        </td>

                        <td className="px-5 py-3 text-right text-orange-700">
                          {item.issuedOut}
                        </td>

                        <td className="px-5 py-3 text-right font-bold text-gray-800">
                          {item.balance}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan="6"
                        className="px-5 py-8 text-center text-gray-500"
                      >
                        {t("stockRegister.items.noItems")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* CURRENT STOCK BALANCES PAGINATION */}
            {renderPagination(
              itemsPage,
              totalItemsPages,
              filteredItems.length,
              itemsStartIndex,
              setItemsPage
            )}
          </div>

          {/* STOCK TRANSACTION HISTORY */}
          <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">
                  {t("stockRegister.transactions.title")}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {t("stockRegister.transactions.description")}
                </p>
              </div>

              <select
                value={transactionFilter}
                onChange={(e) => setTransactionFilter(e.target.value)}
                className="rounded-lg border px-3 py-2 outline-none focus:border-blue-500"
              >
                <option value="All">
                  {t("stockRegister.transactions.filters.all")}
                </option>

                <option value="IN">
                  {t("stockRegister.transactions.filters.in")}
                </option>

                <option value="OUT">
                  {t("stockRegister.transactions.filters.out")}
                </option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-5 py-3">
                      {t("stockRegister.transactions.table.date")}
                    </th>

                    <th className="px-5 py-3">
                      {t("stockRegister.transactions.table.itemName")}
                    </th>

                    <th className="px-5 py-3">
                      {t("stockRegister.transactions.table.type")}
                    </th>

                    <th className="px-5 py-3 text-right">
                      {t("stockRegister.transactions.table.quantity")}
                    </th>

                    <th className="px-5 py-3">
                      {t("stockRegister.transactions.table.reference")}
                    </th>

                    <th className="px-5 py-3 text-right">
                      {t("stockRegister.transactions.table.balanceAfter")}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {currentTransactions.length > 0 ? (
                    currentTransactions.map((transaction) => (
                      <tr
                        key={transaction.id}
                        className="hover:bg-gray-50"
                      >
                        <td className="whitespace-nowrap px-5 py-3 text-gray-600">
                          {formatDate(transaction.transactionDate)}
                        </td>

                        <td className="px-5 py-3 font-medium text-gray-800">
                          {transaction.itemName}
                        </td>

                        <td className="px-5 py-3">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              transaction.transactionType === "IN"
                                ? "bg-green-100 text-green-700"
                                : "bg-orange-100 text-orange-700"
                            }`}
                          >
                            {transaction.transactionType === "IN"
                              ? t("stockRegister.transactions.types.in")
                              : t("stockRegister.transactions.types.out")}
                          </span>
                        </td>

                        <td className="px-5 py-3 text-right font-medium">
                          {transaction.quantity} {transaction.unit}
                        </td>

                        <td className="px-5 py-3 text-gray-600">
                          {transaction.purchaseOrderNumber ||
                            transaction.referenceNumber ||
                            "-"}
                        </td>

                        <td className="px-5 py-3 text-right font-semibold">
                          {transaction.balanceAfter ?? "-"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan="6"
                        className="px-5 py-8 text-center text-gray-500"
                      >
                        {t("stockRegister.transactions.noTransactions")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* STOCK MOVEMENT HISTORY PAGINATION */}
            {renderPagination(
              transactionsPage,
              totalTransactionPages,
              filteredTransactions.length,
              transactionsStartIndex,
              setTransactionsPage
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default StockRegister;