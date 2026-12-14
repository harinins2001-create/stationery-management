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
  Menu,
  Warehouse,
  Users,
  Lock,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

const stationeryNavigation = [
  { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { name: "Item Management", icon: Package, path: "/items" },
  { name: "Supplier Management", icon: Truck, path: "/suppliers" },
  { name: "Purchase Orders", icon: ShoppingCart, path: "/purchase-orders" },
  { name: "Goods Receiving", icon: ArrowDownToLine, path: "/goods-receiving" },
  { name: "Stock Register", icon: ClipboardList, path: "/stock-register" },
  { name: "Stock Issuing", icon: ArrowUpFromLine, path: "/stock-issuing" },
  {
    name: "Reorder Management",
    icon: AlertTriangle,
    path: "/reorder-management",
  },
  { name: "Reports & Analytics", icon: FileBarChart, path: "/reports" },
];

const warehouseNavigation = [
  {
    name: "Warehouse Dashboard",
    icon: LayoutDashboard,
    path: "/warehouse/dashboard",
  },
  { name: "Warehouse Items", icon: Package, path: "/warehouse/items" },
  { name: "Warehouse Suppliers", icon: Truck, path: "/warehouse/suppliers" },
  {
    name: "Stock Receiving",
    icon: ArrowDownToLine,
    path: "/warehouse/receiving",
  },
  { name: "Stock Issuing", icon: ArrowUpFromLine, path: "/warehouse/issuing" },
  { name: "Warehouse Stock", icon: ClipboardList, path: "/warehouse/stock" },
  { name: "Barcode Management", icon: Package, path: "/warehouse/barcodes" },
  { name: "Warehouse Reports", icon: FileBarChart, path: "/warehouse/reports" },
];

const departmentAdminNavigation = [
  { name: "Department Requests", icon: ClipboardList, path: "/admin-requests" },
];

const departmentUserNavigation = [
  { name: "Submit Request", icon: FilePlus, path: "/department-requests" },
  { name: "My Requests", icon: History, path: "/my-requests" },
];

const userManagementNavigation = [
  { name: "User Management", icon: Users, path: "/user-management" },
];

const accountNavigation = [
  { name: "Change Password", icon: Lock, path: "/change-password" },
];

export default function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { userRole } = useAuth();
  const { t } = useTranslation();

  const changeLanguage = (language) => {
    i18n.changeLanguage(language);
    localStorage.setItem("preferredLanguage", language);
  };

  const [openSection, setOpenSection] = useState(null);

  const email = auth.currentUser?.email || "Shared account";

  const isSuperAdmin = ["admin", "superAdmin"].includes(userRole);

  const navigationSections = [];

  if (isSuperAdmin || userRole === "stationeryAdmin") {
    navigationSections.push({
      title: "STATIONERY MANAGEMENT",
      items: stationeryNavigation,
    });
  }

  if (isSuperAdmin || userRole === "warehouseAdmin") {
    navigationSections.push({
      title: "WAREHOUSE MANAGEMENT",
      items: warehouseNavigation,
    });
  }

  if (isSuperAdmin || userRole === "stationeryAdmin") {
    navigationSections.push({
      title: "DEPARTMENT STATIONERY REQUESTS",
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
      title: "STATIONERY REQUESTS",
      items: departmentUserNavigation,
    });
  }

  if (isSuperAdmin) {
    navigationSections.push({
      title: "SYSTEM ADMINISTRATION",
      items: userManagementNavigation,
    });
  }

  navigationSections.push({
    title: "ACCOUNT",
    items: accountNavigation,
  });

  const allNavigationItems = navigationSections.flatMap(
    (section) => section.items,
  );

  const currentPage =
    allNavigationItems.find((item) => item.path === location.pathname)?.name ||
    "Management System";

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
      <aside className="hidden w-64 shrink-0 flex-col bg-slate-900 text-white lg:flex">
        <div className="flex h-20 items-center gap-3 border-b border-slate-700 px-6">
          <div className="rounded-xl bg-blue-600 p-2">
            <Warehouse size={25} />
          </div>

          <div>
            <h1 className="text-sm font-bold">{t("app.name")}</h1>
            <p className="text-xs text-slate-400">{portalTitle}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6">
          {navigationSections.map((section) => {
            const isActiveSection = section.items.some(
              (item) => item.path === location.pathname,
            );

            const isOpen =
              openSection === section.title ||
              (openSection === null && isActiveSection);

            return (
              <div key={section.title} className="mb-4">
                <button
                  type="button"
                  onClick={() => setOpenSection(isOpen ? null : section.title)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-xs font-bold uppercase tracking-wider text-blue-400 transition hover:bg-slate-800"
                >
                  <span>{t(`navigation.sections.${section.title}`)}</span>

                  {isOpen ? (
                    <ChevronDown size={17} />
                  ) : (
                    <ChevronRight size={17} />
                  )}
                </button>

                {isOpen && (
                  <nav className="mt-1 space-y-1">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = location.pathname === item.path;

                      return (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() => navigate(item.path)}
                          title={t(`navigation.items.${item.name}`)}
                          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 pl-5 text-left text-sm transition ${
                            isActive
                              ? "bg-blue-600 font-semibold text-white"
                              : "text-slate-300 hover:bg-slate-800 hover:text-white"
                          }`}
                        >
                          <Icon size={18} />
                          <span>{t(`navigation.items.${item.name}`)}</span>
                        </button>
                      );
                    })}
                  </nav>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-slate-700 p-5">
          <p className="text-xs text-slate-400">{t("app.name")}</p>
          <p className="mt-1 text-xs text-slate-500">
            {t("navigation.version")}
          </p>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-5 md:px-8">
          {/* LANGUAGE SELECTOR, USER INFORMATION AND LOGOUT */}

          <div className="flex items-center gap-3">
            <select
              value={i18n.language.startsWith("zh") ? "zh" : "en"}
              onChange={(e) => changeLanguage(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
              aria-label={t("login.language")}
            >
              <option value="en">English</option>
              <option value="zh">简体中文</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 sm:flex">
              {email.charAt(0).toUpperCase()}
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={17} />
              <span className="hidden sm:inline">{t("navigation.logout")}</span>
            </button>
          </div>
        </header>

        <Outlet />
      </main>
    </div>
  );
}
