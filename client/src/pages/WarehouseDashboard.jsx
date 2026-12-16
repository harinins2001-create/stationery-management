
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Package,
  PackageCheck,
  PackageMinus,
  AlertTriangle,
  XCircle,
  RefreshCw,
  ArrowDownCircle,
  ArrowUpCircle,
  Activity,
} from "lucide-react";
import api from "../services/api";

const WarehouseDashboard = () => {
  const { t, i18n } = useTranslation();

  const [items, setItems] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError("");

      const [itemsRes, receiptsRes, issuesRes] = await Promise.all([
        api.get("/api/warehouse/items"),
        api.get("/api/warehouse/receiving"),
        api.get("/api/warehouse/issuing"),
      ]);

      const getArray = (response, key) => {
        const data = response.data;
        if (Array.isArray(data)) return data;
        return data?.[key] || [];
      };

      setItems(getArray(itemsRes, "items"));
      setReceipts(getArray(receiptsRes, "receipts"));
      setIssues(getArray(issuesRes, "issues"));
    } catch (err) {
      console.error("Warehouse dashboard error:", err);
      setError(
        err.response?.data?.message ||
          t("warehouseDashboard.loadError")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const activeItems = items.filter(
    (item) => item.isActive !== false && item.isDeleted !== true
  );

  const getStockStatus = (item) => {
    const stock = Number(item.currentStock || 0);
    const reorder = Number(item.reorderLevel || 0);

    if (stock === 0) return "Out of Stock";
    if (stock <= reorder) return "Reorder Level Reached";
    if (stock <= reorder + 2) return "Low Stock";
    return "In Stock";
  };

  const stockCounts = {
    total: activeItems.length,
    inStock: activeItems.filter(
      (item) => getStockStatus(item) === "In Stock"
    ).length,
    lowStock: activeItems.filter(
      (item) => getStockStatus(item) === "Low Stock"
    ).length,
    reorder: activeItems.filter(
      (item) => getStockStatus(item) === "Reorder Level Reached"
    ).length,
    outOfStock: activeItems.filter(
      (item) => getStockStatus(item) === "Out of Stock"
    ).length,
  };

  const totalOpeningStock = activeItems.reduce(
    (sum, item) => sum + Number(item.openingStock || 0),
    0
  );

  const totalReceived = activeItems.reduce(
    (sum, item) => sum + Number(item.totalStockIn || 0),
    0
  );

  const totalIssued = activeItems.reduce(
    (sum, item) => sum + Number(item.totalStockOut || 0),
    0
  );

  const currentStock = activeItems.reduce(
    (sum, item) => sum + Number(item.currentStock || 0),
    0
  );

  const recentActivities = [
    ...receipts.map((record) => ({
      ...record,
      activityType: "Receiving",
      activityDate: record.receiptDate || record.createdAt,
    })),
    ...issues.map((record) => ({
      ...record,
      activityType: "Issuing",
      activityDate: record.issueDate || record.createdAt,
    })),
  ]
    .sort((a, b) => {
      const dateA = new Date(a.activityDate || 0).getTime();
      const dateB = new Date(b.activityDate || 0).getTime();
      return dateB - dateA;
    })
    .slice(0, 8);

  const formatDate = (value) => {
    if (!value) return "-";

    const date = value?.toDate ? value.toDate() : new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    const locale = i18n.language?.startsWith("zh")
      ? "zh-CN"
      : "en-GB";

    return date.toLocaleDateString(locale);
  };

  const summaryCards = [
    {
      title: t("warehouseDashboard.totalItems"),
      value: stockCounts.total,
      icon: Package,
      color: "bg-blue-100 text-blue-600",
    },
    {
      title: t("warehouseDashboard.inStock"),
      value: stockCounts.inStock,
      icon: PackageCheck,
      color: "bg-green-100 text-green-600",
    },
    {
      title: t("warehouseDashboard.lowStock"),
      value: stockCounts.lowStock,
      icon: AlertTriangle,
      color: "bg-yellow-100 text-yellow-600",
    },
    {
      title: t("warehouseDashboard.reorderLevelReached"),
      value: stockCounts.reorder,
      icon: PackageMinus,
      color: "bg-orange-100 text-orange-600",
    },
    {
      title: t("warehouseDashboard.outOfStock"),
      value: stockCounts.outOfStock,
      icon: XCircle,
      color: "bg-red-100 text-red-600",
    },
  ];

  const stockCards = [
    {
      title: t("warehouseDashboard.openingStock"),
      value: totalOpeningStock,
      icon: Package,
    },
    {
      title: t("warehouseDashboard.stockReceived"),
      value: totalReceived,
      icon: ArrowDownCircle,
    },
    {
      title: t("warehouseDashboard.stockIssued"),
      value: totalIssued,
      icon: ArrowUpCircle,
    },
    {
      title: t("warehouseDashboard.currentStock"),
      value: currentStock,
      icon: Activity,
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="animate-spin mr-2" size={22} />
        <span>{t("warehouseDashboard.loading")}</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div></div>

        <button
          onClick={fetchDashboardData}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <RefreshCw size={17} />
          {t("warehouseDashboard.refresh")}
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-700 rounded-lg">
          {error}
        </div>
      )}

      <section>
        <h2 className="text-lg font-semibold text-gray-700 mb-3">
          {t("warehouseDashboard.inventorySummary")}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {summaryCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.title}
                className="bg-white rounded-xl shadow-sm border border-gray-100 p-5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">
                      {card.title}
                    </p>
                    <h3 className="text-2xl font-bold text-gray-800 mt-2">
                      {card.value.toLocaleString()}
                    </h3>
                  </div>

                  <div className={`p-3 rounded-lg ${card.color}`}>
                    <Icon size={23} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-gray-700 mt-6 mb-5">
          {t("warehouseDashboard.stockOverview")}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {stockCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.title}
                className="bg-white rounded-xl shadow-sm border border-gray-100 p-5"
              >
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-lg bg-indigo-100 text-indigo-600">
                    <Icon size={23} />
                  </div>

                  <div>
                    <p className="text-sm text-gray-500">
                      {card.title}
                    </p>
                    <h3 className="text-xl font-bold text-gray-800">
                      {card.value.toLocaleString()}
                    </h3>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default WarehouseDashboard;
