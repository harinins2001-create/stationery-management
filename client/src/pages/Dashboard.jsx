
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import api from "../services/api";

import {
  Package,
  ShoppingCart,
  AlertTriangle,
  ArrowUpFromLine,
  ArrowDownToLine,
  ClipboardList,
  Clock,
  CheckCircle2,
  TrendingUp,
  RefreshCw,
  Boxes,
  Activity,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const COLORS = {
  blue: "#3B82F6",
  green: "#10B981",
  orange: "#F59E0B",
  red: "#EF4444",
  purple: "#8B5CF6",
  gray: "#94A3B8",
};

const formatDate = (dateValue) => {
  if (!dateValue) return "-";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStockBalance = (item) => {
  if (item.balance !== undefined) return Number(item.balance || 0);
  if (item.currentBalance !== undefined) {
    return Number(item.currentBalance || 0);
  }

  return (
    Number(item.openingStock || 0) +
    Number(item.receivedIn || 0) -
    Number(item.issuedOut || 0)
  );
};

const getOrderAmount = (order) => {
  if (order.totalAmount !== undefined) {
    return Number(order.totalAmount || 0);
  }

  if (order.grandTotal !== undefined) {
    return Number(order.grandTotal || 0);
  }

  return (order.items || []).reduce((total, item) => {
    const quantity = Number(item.quantity || item.quantityOrdered || 0);
    const price = Number(item.unitPrice || 0);
    return total + quantity * price;
  }, 0);
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));

const getMonthKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const getMonthLabel = (date) =>
  date.toLocaleDateString("en-GB", { month: "short" });

function Dashboard() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [orders, setOrders] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchDashboardData = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const [itemsResponse, stockResponse, ordersResponse] =
        await Promise.all([
          api.get("/api/items"),
          api.get("/api/stock-register"),
          api.get("/api/purchase-orders"),
        ]);

      const itemData = Array.isArray(itemsResponse.data)
        ? itemsResponse.data
        : itemsResponse.data.items || [];

      const stockData = stockResponse.data || {};

      const orderData = Array.isArray(ordersResponse.data)
        ? ordersResponse.data
        : ordersResponse.data.orders || [];

      setItems(itemData);
      setTransactions(stockData.transactions || []);
      setOrders(orderData);
    } catch (err) {
      console.error("Dashboard loading error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load dashboard information. Please try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Active inventory
  const activeItems = useMemo(
    () =>
      items.filter(
        (item) => item.isActive !== false && item.isDeleted !== true
      ),
    [items]
  );

  // Stock calculations
  const stockItems = useMemo(
    () =>
      activeItems.map((item) => ({
        ...item,
        calculatedBalance: getStockBalance(item),
      })),
    [activeItems]
  );

  const lowStockItems = stockItems.filter(
    (item) =>
      item.reorderLevel !== null &&
      item.reorderLevel !== undefined &&
      item.reorderLevel !== "" &&
      item.calculatedBalance <= Number(item.reorderLevel)
  );

  const outOfStockItems = stockItems.filter(
    (item) => item.calculatedBalance <= 0
  );

  const sufficientStockItems = stockItems.filter(
    (item) =>
      item.reorderLevel !== null &&
      item.reorderLevel !== undefined &&
      item.reorderLevel !== "" &&
      item.calculatedBalance > Number(item.reorderLevel)
  );

  // Purchase order calculations
  const pendingOrders = orders.filter((order) =>
    ["Pending", "Partially Received"].includes(order.status)
  );

  // Current month issued quantity
  const currentMonthIssued = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    return transactions
      .filter((transaction) => {
        if (transaction.transactionType !== "OUT") return false;

        const date = new Date(transaction.transactionDate);

        return (
          !Number.isNaN(date.getTime()) &&
          date.getMonth() === currentMonth &&
          date.getFullYear() === currentYear
        );
      })
      .reduce(
        (total, transaction) =>
          total + Number(transaction.quantity || 0),
        0
      );
  }, [transactions]);

  // Last six months stock movement
  const monthlyMovement = useMemo(() => {
    const now = new Date();

    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(
        now.getFullYear(),
        now.getMonth() - 5 + index,
        1
      );

      return {
        key: getMonthKey(date),
        month: getMonthLabel(date),
        received: 0,
        issued: 0,
      };
    });

    const monthMap = new Map(months.map((month) => [month.key, month]));

    transactions.forEach((transaction) => {
      const date = new Date(transaction.transactionDate);

      if (Number.isNaN(date.getTime())) return;

      const month = monthMap.get(getMonthKey(date));

      if (!month) return;

      const quantity = Number(transaction.quantity || 0);

      if (transaction.transactionType === "IN") {
        month.received += quantity;
      } else if (transaction.transactionType === "OUT") {
        month.issued += quantity;
      }
    });

    return months;
  }, [transactions]);

  // Stock status chart
  const stockStatusData = [
    {
      name: "Sufficient",
      value: sufficientStockItems.length,
      color: COLORS.green,
    },
    {
      name: "Low Stock",
      value: lowStockItems.filter(
        (item) => item.calculatedBalance > 0
      ).length,
      color: COLORS.orange,
    },
    {
      name: "Out of Stock",
      value: outOfStockItems.length,
      color: COLORS.red,
    },
  ].filter((item) => item.value > 0);

  // Recent transactions
  const recentTransactions = useMemo(
    () =>
      [...transactions]
        .sort(
          (a, b) =>
            new Date(b.transactionDate).getTime() -
            new Date(a.transactionDate).getTime()
        )
        .slice(0, 6),
    [transactions]
  );

  // Recent purchase orders
  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort(
          (a, b) =>
            new Date(b.orderDate || 0).getTime() -
            new Date(a.orderDate || 0).getTime()
        )
        .slice(0, 5),
    [orders]
  );

  const summaryCards = [
    {
      title: "Total Items",
      value: activeItems.length,
      subtitle: "Active stationery items",
      icon: Package,
      color: "blue",
    },
    {
      title: "Pending Orders",
      value: pendingOrders.length,
      subtitle: "Awaiting full receiving",
      icon: ShoppingCart,
      color: "orange",
    },
    {
      title: "Low Stock Items",
      value: lowStockItems.length,
      subtitle: "Items at or below reorder level",
      icon: AlertTriangle,
      color: "red",
    },
    {
      title: "Stock Issued This Month",
      value: currentMonthIssued,
      subtitle: "Total quantity issued",
      icon: ArrowUpFromLine,
      color: "purple",
    },
  ];

  const iconStyles = {
    blue: "bg-blue-50 text-blue-600",
    orange: "bg-orange-50 text-orange-600",
    red: "bg-red-50 text-red-600",
    purple: "bg-purple-50 text-purple-600",
  };

  const email = auth.currentUser?.email || "Shared account";

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-screen w-full bg-slate-100">
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1800px] space-y-7 px-5 py-6 sm:px-7 lg:px-10">

          {/* Welcome and Refresh */}
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">
                Welcome Back!
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Here's an overview of your stationery management system.
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Logged in as: {email}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm text-slate-600 shadow-sm">
                <Clock size={17} className="text-blue-600" />
                {new Date().toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </div>

              <button
                type="button"
                onClick={() => fetchDashboardData(true)}
                disabled={refreshing || loading}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={refreshing ? "animate-spin" : ""}
                />
                {refreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </section>

          {/* Error */}
          {error && (
            <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-red-700">{error}</p>

              <button
                type="button"
                onClick={() => fetchDashboardData(true)}
                className="text-sm font-semibold text-red-700 hover:underline"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Import Notice */}
          <section className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-5 sm:flex-row sm:items-center">
            <div className="rounded-lg bg-white p-3 text-blue-600">
              <Boxes size={25} />
            </div>

            <div>
              <h3 className="font-semibold text-blue-900">
                Your stationery dashboard is connected
              </h3>

              <p className="mt-1 text-sm text-blue-700">
                Inventory, stock movements and purchase order information
                are loaded from your system.
              </p>
            </div>
          </section>

          {/* Summary Cards */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold text-slate-800">
                Summary Overview
              </h3>

              <span className="text-xs text-slate-400">
                Live system figures
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {summaryCards.map((card) => {
                const Icon = card.icon;

                return (
                  <div
                    key={card.title}
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-slate-500">
                        {card.title}
                      </p>

                      <div
                        className={`rounded-lg p-2 ${iconStyles[card.color]}`}
                      >
                        <Icon size={21} />
                      </div>
                    </div>

                    <h3 className="mt-4 text-3xl font-bold text-slate-800">
                      {loading ? "..." : card.value.toLocaleString()}
                    </h3>

                    <p className="mt-2 text-xs text-slate-400">
                      {card.subtitle}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Charts */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">

            {/* Stock Movement */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-2">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800">
                    Stock Movement
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Monthly stock received and issued
                  </p>
                </div>

                <TrendingUp className="text-blue-600" size={22} />
              </div>

              {loading ? (
                <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                  Loading stock movement...
                </div>
              ) : transactions.length === 0 ? (
                <div className="flex h-72 flex-col items-center justify-center text-center">
                  <Activity size={34} className="text-slate-300" />
                  <p className="mt-3 text-sm font-medium text-slate-600">
                    No stock movement data available
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Stock transactions will appear here.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={290}>
                  <BarChart
                    data={monthlyMovement}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 12 }}
                    />

                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12 }}
                    />

                    <Tooltip />
                    <Legend />

                    <Bar
                      dataKey="received"
                      name="Stock IN"
                      fill={COLORS.green}
                      radius={[5, 5, 0, 0]}
                    />

                    <Bar
                      dataKey="issued"
                      name="Stock OUT"
                      fill={COLORS.orange}
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Stock Status */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h3 className="font-bold text-slate-800">
                Stock Status
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Current inventory condition
              </p>

              {loading ? (
                <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                  Loading stock status...
                </div>
              ) : stockStatusData.length === 0 ? (
                <div className="flex h-72 flex-col items-center justify-center text-center">
                  <Package size={34} className="text-slate-300" />
                  <p className="mt-3 text-sm font-medium text-slate-600">
                    No stock status data
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Configure reorder levels to see stock status.
                  </p>
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={stockStatusData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={4}
                      >
                        {stockStatusData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={entry.color}
                          />
                        ))}
                      </Pie>

                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="space-y-3">
                    {stockStatusData.map((entry) => (
                      <div
                        key={entry.name}
                        className="flex items-center justify-between text-sm"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: entry.color }}
                          />
                          <span className="text-slate-600">
                            {entry.name}
                          </span>
                        </div>

                        <span className="font-semibold text-slate-800">
                          {entry.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Recent Transactions and Purchase Orders */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">

            {/* Recent Transactions */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 p-5">
                <div>
                  <h3 className="font-bold text-slate-800">
                    Recent Stock Transactions
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Latest stock IN and OUT activities
                  </p>
                </div>

                <ClipboardList className="text-blue-600" size={22} />
              </div>

              {loading ? (
                <div className="p-10 text-center text-sm text-slate-400">
                  Loading transactions...
                </div>
              ) : recentTransactions.length === 0 ? (
                <div className="p-10 text-center">
                  <ClipboardList
                    size={32}
                    className="mx-auto text-slate-300"
                  />
                  <p className="mt-3 text-sm font-medium text-slate-600">
                    No transactions to display
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Stock movements will appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentTransactions.map((transaction, index) => {
                    const isIn = transaction.transactionType === "IN";

                    return (
                      <div
                        key={transaction.id || index}
                        className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`rounded-lg p-2 ${
                              isIn
                                ? "bg-green-50 text-green-600"
                                : "bg-orange-50 text-orange-600"
                            }`}
                          >
                            {isIn ? (
                              <ArrowDownToLine size={19} />
                            ) : (
                              <ArrowUpFromLine size={19} />
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-700">
                              {transaction.itemName || "Stationery item"}
                            </p>

                            <p className="mt-1 text-xs text-slate-400">
                              {formatDate(transaction.transactionDate)}
                              {" · "}
                              {transaction.referenceType || "Stock Movement"}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <p
                            className={`text-sm font-bold ${
                              isIn ? "text-green-600" : "text-orange-600"
                            }`}
                          >
                            {isIn ? "+" : "-"}
                            {transaction.quantity}
                          </p>

                          <p className="text-xs text-slate-400">
                            {transaction.unit || ""}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="border-t border-slate-100 p-4 text-center">
                <button
                  type="button"
                  onClick={() => navigate("/stock-register")}
                  className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                >
                  View Stock Register
                </button>
              </div>
            </div>

            {/* Purchase Orders */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 p-5">
                <div>
                  <h3 className="font-bold text-slate-800">
                    Purchase Order Overview
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Latest purchase and receiving activity
                  </p>
                </div>

                <ShoppingCart className="text-blue-600" size={22} />
              </div>

              {loading ? (
                <div className="p-10 text-center text-sm text-slate-400">
                  Loading purchase orders...
                </div>
              ) : recentOrders.length === 0 ? (
                <div className="p-10 text-center">
                  <CheckCircle2
                    size={32}
                    className="mx-auto text-slate-300"
                  />
                  <p className="mt-3 text-sm font-medium text-slate-600">
                    No purchase orders available
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Your purchase orders will appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentOrders.map((order, index) => (
                    <div
                      key={order.id || order.orderNumber || index}
                      className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-700">
                          {order.orderNumber || "Purchase Order"}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {order.supplierName || "Supplier not specified"}
                          {" · "}
                          {formatDate(order.orderDate)}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold text-slate-700">
                          {formatCurrency(getOrderAmount(order))}
                        </p>

                        <span
                          className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            order.status === "Completed"
                              ? "bg-green-50 text-green-700"
                              : order.status === "Cancelled"
                                ? "bg-red-50 text-red-700"
                                : order.status === "Draft"
                                  ? "bg-slate-100 text-slate-600"
                                  : "bg-orange-50 text-orange-700"
                          }`}
                        >
                          {order.status || "Unknown"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-slate-100 p-4 text-center">
                <button
                  type="button"
                  onClick={() => navigate("/purchase-orders")}
                  className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                >
                  View Purchase Orders
                </button>
              </div>
            </div>
          </section>

          {/* Footer */}
          <footer className="border-t border-slate-200 py-5 text-center text-xs text-slate-400">
            Stationery Management System © {new Date().getFullYear()}
          </footer>

        </div>
      </main>
    </div>
  );
}

export default Dashboard;
