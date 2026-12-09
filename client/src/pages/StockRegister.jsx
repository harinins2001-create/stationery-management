
import { useEffect, useMemo, useState } from "react";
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
          "Failed to load stock register. Please try again."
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
  const totalItemsPages = Math.ceil(filteredItems.length / itemsPerPage);

  const itemsStartIndex = (itemsPage - 1) * itemsPerPage;

  const currentItems = filteredItems.slice(
    itemsStartIndex,
    itemsStartIndex + itemsPerPage
  );

  // Stock Movement History pagination
  const totalTransactionPages = Math.ceil(
    filteredTransactions.length / itemsPerPage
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

  const formatDate = (date) => {
    if (!date) return "-";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return date;

    return parsedDate.toLocaleDateString("en-GB");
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
          Showing{" "}
          {totalRecords === 0 ? 0 : startIndex + 1}
          {" "}to{" "}
          {endIndex}
          {" "}of {totalRecords} records
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setPage((page) => page - 1)}
            disabled={currentPage === 1}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>

          {Array.from({ length: totalPages }, (_, index) => (
            <button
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
            onClick={() => setPage((page) => page + 1)}
            disabled={
              currentPage === totalPages || totalPages === 0
            }
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    );
  };

  const summaryCards = [
    {
      title: "Total Items",
      value: totalItems,
      icon: Package,
      color: "bg-blue-100 text-blue-600",
    },
    {
      title: "Opening Stock",
      value: totalOpeningStock,
      icon: Package,
      color: "bg-purple-100 text-purple-600",
    },
    {
      title: "Total Received",
      value: totalReceived,
      icon: ArrowDownToLine,
      color: "bg-green-100 text-green-600",
    },
    {
      title: "Total Issued",
      value: totalIssued,
      icon: ArrowUpFromLine,
      color: "bg-orange-100 text-orange-600",
    },
    {
      title: "Current Balance",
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
          onClick={fetchStockRegister}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw size={17} />
          Refresh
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
          Loading stock register...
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
                  Current Stock Balances
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Opening stock + received stock - issued stock
                </p>
              </div>

              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  placeholder="Search item..."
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
                    <th className="px-5 py-3">Item Name</th>
                    <th className="px-5 py-3">Unit</th>
                    <th className="px-5 py-3 text-right">Opening Stock</th>
                    <th className="px-5 py-3 text-right">Received (IN)</th>
                    <th className="px-5 py-3 text-right">Issued (OUT)</th>
                    <th className="px-5 py-3 text-right">Current Balance</th>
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
                        No inventory items found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Current Stock Balances Pagination */}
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
                  Stock Movement History
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Records of stock received and issued.
                </p>
              </div>

              <select
                value={transactionFilter}
                onChange={(e) => setTransactionFilter(e.target.value)}
                className="rounded-lg border px-3 py-2 outline-none focus:border-blue-500"
              >
                <option value="All">All Transactions</option>
                <option value="IN">Stock IN</option>
                <option value="OUT">Stock OUT</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Item Name</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3 text-right">Quantity</th>
                    <th className="px-5 py-3">Reference</th>
                    <th className="px-5 py-3 text-right">Balance After</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {currentTransactions.length > 0 ? (
                    currentTransactions.map((transaction) => (
                      <tr key={transaction.id} className="hover:bg-gray-50">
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
                            {transaction.transactionType}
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
                        No stock transactions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Stock Movement History Pagination */}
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
