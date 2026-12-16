
import { useState } from "react";
import { useNavigate, useLocation, Outlet } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";

import {
  LayoutDashboard,
  Package,
  Truck,
  ShoppingCart,
  ClipboardList,
  ArrowDownToLine,
  ArrowUpFromLine,
  AlertTriangle,
  FileBarChart,
  FilePlus,
  History,
  LogOut,
  Warehouse,
  Users,
  Lock,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

const stationeryNavigation = [
  { key: "dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { key: "itemManagement", icon: Package, path: "/items" },
  { key: "supplierManagement", icon: Truck, path: "/suppliers" },
  { key: "purchaseOrders", icon: ShoppingCart, path: "/purchase-orders" },
  { key: "goodsReceiving", icon: ArrowDownToLine, path: "/goods-receiving" },
  { key: "stockRegister", icon: ClipboardList, path: "/stock-register" },
  { key: "stockIssuing", icon: ArrowUpFromLine, path: "/stock-issuing" },
  { key: "reorderManagement", icon: AlertTriangle, path: "/reorder-management" },
  { key: "reportsAnalytics", icon: FileBarChart, path: "/reports" },
];

const warehouseNavigation = [
  {
    key: "warehouseDashboard",
    icon: LayoutDashboard,
    path: "/warehouse/dashboard",
  },
  { key: "warehouseItems", icon: Package, path: "/warehouse/items" },
  { key: "warehouseSuppliers", icon: Truck, path: "/warehouse/suppliers" },
  {
    key: "stockReceiving",
    icon: ArrowDownToLine,
    path: "/warehouse/receiving",
  },
  {
    key: "warehouseStockIssuing",
    icon: ArrowUpFromLine,
    path: "/warehouse/issuing",
  },
  { key: "warehouseStock", icon: ClipboardList, path: "/warehouse/stock" },
  { key: "barcodeManagement", icon: Package, path: "/warehouse/barcodes" },
  { key: "warehouseReports", icon: FileBarChart, path: "/warehouse/reports" },
];

const departmentAdminNavigation = [
  {
    key: "departmentRequests",
    icon: ClipboardList,
    path: "/admin-requests",
  },
];

const departmentUserNavigation = [
  { key: "submitRequest", icon: FilePlus, path: "/department-requests" },
  { key: "myRequests", icon: History, path: "/my-requests" },
];

const userManagementNavigation = [
  { key: "userManagement", icon: Users, path: "/user-management" },
];

const accountNavigation = [
  { key: "changePassword", icon: Lock, path: "/change-password" },
];

// Receipting Management navigation
const receiptingNavigation = [
  {
    key: "customerManagement",
    icon: Users,
    path: "/customers",
  },
  {
    key: "invoiceManagement",
    icon: FilePlus,
    path: "/invoices",
  },
];

export default function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { userRole } = useAuth();
  const { t } = useTranslation();

  const [openSection, setOpenSection] = useState(null);

  const changeLanguage = (language) => {
    i18n.changeLanguage(language);
    localStorage.setItem("preferredLanguage", language);
  };

  const email = auth.currentUser?.email || "Shared account";

  const isSuperAdmin = ["admin", "superAdmin"].includes(userRole);

  const navigationSections = [];

  if (isSuperAdmin || userRole === "stationeryAdmin") {
    navigationSections.push({
      key: "stationeryManagement",
      items: stationeryNavigation,
    });
  }

  if (isSuperAdmin || userRole === "warehouseAdmin") {
    navigationSections.push({
      key: "warehouseManagement",
      items: warehouseNavigation,
    });
  }

  if (isSuperAdmin || userRole === "stationeryAdmin") {
    navigationSections.push({
      key: "departmentStationeryRequests",
      items: departmentAdminNavigation,
    });
  }

  if (
    [
      "department",
      "warehouseAdmin",
      "stationeryAdmin",
      "superAdmin",
      "admin",
      "receiptingAdmin",
    ].includes(userRole)
  ) {
    navigationSections.push({
      key: "stationeryRequests",
      items: departmentUserNavigation,
    });
  }

  if (isSuperAdmin) {
    navigationSections.push({
      key: "systemAdministration",
      items: userManagementNavigation,
    });
  }

  // appear under one Receipting Management section.
  if (["admin", "superAdmin", "receiptingAdmin"].includes(userRole)) {
    navigationSections.push({
      key: "receiptingManagement",
      items: receiptingNavigation,
    });
  }

  navigationSections.push({
    key: "account",
    items: accountNavigation,
  });

  const allNavigationItems = navigationSections.flatMap(
    (section) => section.items
  );

  // Find current page using the URL
  const currentPage = allNavigationItems.find(
    (item) => item.path === location.pathname
  );

  const currentPageTitle = currentPage
    ? t(`navigation.items.${currentPage.key}`)
    : t("app.name");

  // User role title
  const portalTitle = isSuperAdmin
    ? t("navigation.roles.superAdmin")
    : userRole === "stationeryAdmin"
      ? t("navigation.roles.stationeryAdmin")
      : userRole === "warehouseAdmin"
        ? t("navigation.roles.warehouseAdmin")
        : userRole === "department"
          ? t("navigation.roles.department")
          : userRole === "receiptingAdmin"
            ? t("navigation.roles.receiptingAdmin")
            : t("navigation.roles.management");

  // Logout
  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
      alert(t("navigation.logoutError"));
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 lg:flex">
      {/* SIDEBAR */}
      <aside className="hidden w-64 shrink-0 flex-col bg-slate-900 text-white lg:flex">
        {/* Application Logo and Name */}
        <div className="flex h-20 items-center gap-3 border-b border-slate-700 px-6">
          <div className="rounded-xl bg-blue-600 p-2">
            <Warehouse size={25} />
          </div>

          <div>
            <h1 className="text-sm font-bold">{t("app.name")}</h1>
            <p className="text-xs text-slate-400">{portalTitle}</p>
          </div>
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          {navigationSections.map((section) => {
            const isActiveSection = section.items.some(
              (item) => item.path === location.pathname
            );

            const isOpen =
              openSection === section.key ||
              (openSection === null && isActiveSection);

            return (
              <div key={section.key} className="mb-4">
                {/* Section Heading */}
                <button
                  type="button"
                  onClick={() =>
                    setOpenSection(isOpen ? null : section.key)
                  }
                  className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-xs font-bold uppercase tracking-wider text-blue-400 transition hover:bg-slate-800"
                >
                  <span>
                    {t(`navigation.sections.${section.key}`)}
                  </span>

                  {isOpen ? (
                    <ChevronDown size={17} />
                  ) : (
                    <ChevronRight size={17} />
                  )}
                </button>

                {/* Navigation Items */}
                {isOpen && (
                  <nav className="mt-1 space-y-1">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        location.pathname === item.path;

                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => navigate(item.path)}
                          title={t(`navigation.items.${item.key}`)}
                          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 pl-5 text-left text-sm transition ${
                            isActive
                              ? "bg-blue-600 font-semibold text-white"
                              : "text-slate-300 hover:bg-slate-800 hover:text-white"
                          }`}
                        >
                          <Icon size={18} />
                          <span>
                            {t(`navigation.items.${item.key}`)}
                          </span>
                        </button>
                      );
                    })}
                  </nav>
                )}
              </div>
            );
          })}
        </div>

        {/* Sidebar Footer */}
        <div className="border-t border-slate-700 p-5">
          <p className="text-xs text-slate-400">{t("app.name")}</p>
          <p className="mt-1 text-xs text-slate-500">
            {t("navigation.version")}
          </p>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1">
        {/* TOP APPLICATION HEADER */}
        <header className="flex min-h-20 flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3 md:px-8">
          {/* Current Page Topic */}
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-slate-800">
              {currentPageTitle}
            </h1>

            <p className="mt-1 text-xs text-slate-500">
              {t("navigation.currentPage")}
            </p>
          </div>

          {/* Right Side: Language, User and Logout */}
          <div className="flex items-center gap-3">
            {/* Language Selector */}
            <select
              value={i18n.language.startsWith("zh") ? "zh" : "en"}
              onChange={(e) => changeLanguage(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
              aria-label={t("login.language")}
            >
              <option value="en">English</option>
              <option value="zh">简体中文</option>
            </select>

            {/* User Avatar */}
            <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 sm:flex">
              {email.charAt(0).toUpperCase()}
            </div>

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={17} />
              <span className="hidden sm:inline">
                {t("navigation.logout")}
              </span>
            </button>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <Outlet />
      </main>
    </div>
  );
}
