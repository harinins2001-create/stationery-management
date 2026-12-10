
import { useNavigate, useLocation, Outlet } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { useAuth } from "../context/AuthContext";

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
  Building2,
  FilePlus,
  History,
  LogOut,
  Menu,
  Warehouse,
} from "lucide-react";

// ==========================================
// STATIONERY MANAGEMENT NAVIGATION
// ==========================================

const stationeryNavigation = [
  { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { name: "Item Management", icon: Package, path: "/items" },
  { name: "Supplier Management", icon: Truck, path: "/suppliers" },
  { name: "Purchase Orders", icon: ShoppingCart, path: "/purchase-orders" },
  { name: "Goods Receiving", icon: ArrowDownToLine, path: "/goods-receiving" },
  { name: "Stock Register", icon: ClipboardList, path: "/stock-register" },
  { name: "Stock Issuing", icon: ArrowUpFromLine, path: "/stock-issuing" },
  { name: "Reorder Management", icon: AlertTriangle, path: "/reorder-management" },
  { name: "Reports & Analytics", icon: FileBarChart, path: "/reports" },
];

// ==========================================
// WAREHOUSE MANAGEMENT NAVIGATION
// ==========================================

const warehouseNavigation = [
  { name: "Warehouse Dashboard", icon: LayoutDashboard, path: "/warehouse/dashboard" },
  { name: "Warehouse Items", icon: Package, path: "/warehouse/items" },
  { name: "Warehouse Suppliers", icon: Truck, path: "/warehouse/suppliers" },
  { name: "Stock Receiving", icon: ArrowDownToLine, path: "/warehouse/receiving" },
  { name: "Stock Issuing", icon: ArrowUpFromLine, path: "/warehouse/issuing" },
  { name: "Warehouse Stock", icon: ClipboardList, path: "/warehouse/stock" },
  { name: "Barcode Management", icon: Package, path: "/warehouse/barcodes" },
  { name: "Warehouse Reports", icon: FileBarChart, path: "/warehouse/reports" },
];

// ==========================================
// DEPARTMENT STATIONERY REQUESTS
// ==========================================

const departmentAdminNavigation = [
  { name: "Department Management", icon: Building2, path: "/departments" },
  { name: "Department Requests", icon: ClipboardList, path: "/admin-requests" },
];

const departmentUserNavigation = [
  { name: "Submit Request", icon: FilePlus, path: "/department-requests" },
  { name: "My Requests", icon: History, path: "/my-requests" },
];

// ==========================================
// PAGE DESCRIPTIONS
// ==========================================

const pageDescriptions = {
  Dashboard: "Overview of stationery inventory and purchases",
  "Item Management": "Manage stationery inventory items",
  "Supplier Management": "Manage stationery suppliers",
  "Purchase Orders": "Create and manage purchase orders",
  "Goods Receiving": "Record received stationery items",
  "Stock Register": "View stationery stock movements and balances",
  "Stock Issuing": "Manage stationery issues",
  "Reorder Management": "Monitor items that need replenishment",
  "Reports & Analytics": "View stationery management reports",

  "Warehouse Dashboard": "Overview of Head Office warehouse inventory",
  "Warehouse Items": "Manage warehouse materials",
  "Warehouse Suppliers": "Manage warehouse suppliers",
  "Stock Receiving": "Record materials received at Head Office",
  "Warehouse Stock": "View Head Office warehouse stock balances",
  "Barcode Management": "Manage warehouse item barcodes",
  "Warehouse Reports": "View warehouse reports",

  "Department Management": "Create and manage department accounts",
  "Department Requests": "Review department stationery requests",
  "Submit Request": "Request stationery for your department",
  "My Requests": "View your department stationery requests",
};

// ==========================================
// DASHBOARD LAYOUT
// ==========================================

export default function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const { userRole } = useAuth();

  const email = auth.currentUser?.email || "Shared account";

  // Existing admin role and new superAdmin role
  // both receive Super Admin access.
  const isSuperAdmin = ["admin", "superAdmin"].includes(userRole);

  // Build navigation sections according to user role.
  const navigationSections = [];

  // Stationery Management
  if (isSuperAdmin || userRole === "stationeryAdmin") {
    navigationSections.push({
      title: "STATIONERY MANAGEMENT",
      items: stationeryNavigation,
    });
  }

  // Warehouse Management
  if (isSuperAdmin || userRole === "warehouseAdmin") {
    navigationSections.push({
      title: "WAREHOUSE MANAGEMENT",
      items: warehouseNavigation,
    });
  }

  // Department stationery requests for administrators
  if (isSuperAdmin || userRole === "stationeryAdmin") {
    navigationSections.push({
      title: "DEPARTMENT STATIONERY REQUESTS",
      items: departmentAdminNavigation,
    });
  }

  // Department users
  if (userRole === "department") {
    navigationSections.push({
      title: "DEPARTMENT STATIONERY REQUESTS",
      items: departmentUserNavigation,
    });
  }

  const allNavigationItems = navigationSections.flatMap(
    (section) => section.items
  );

  // Role title
  const portalTitle = isSuperAdmin
    ? "Super Administrator"
    : userRole === "stationeryAdmin"
    ? "Stationery Administrator"
    : userRole === "warehouseAdmin"
    ? "Warehouse Administrator"
    : userRole === "department"
    ? "Department Portal"
    : "Management Portal";

  // Current page
  const currentPage =
    allNavigationItems.find(
      (item) => item.path === location.pathname
    )?.name || "Management System";

  // Logout
  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
      alert("Unable to log out. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 lg:flex">

      {/* ================================== */}
      {/* SIDEBAR */}
      {/* ================================== */}

      <aside className="hidden w-64 shrink-0 flex-col bg-slate-900 text-white lg:flex">

        {/* Logo and System Name */}

        <div className="flex h-20 items-center gap-3 border-b border-slate-700 px-6">
          <div className="rounded-xl bg-blue-600 p-2">
            <Warehouse size={25} />
          </div>

          <div>
            <h1 className="text-sm font-bold">
              Management System
            </h1>

            <p className="text-xs text-slate-400">
              {portalTitle}
            </p>
          </div>
        </div>

        {/* Navigation Sections */}

        <div className="flex-1 overflow-y-auto px-4 py-6">

          {navigationSections.map((section) => (
            <div key={section.title} className="mb-7">

              <p className="mb-3 px-3 text-xs font-bold uppercase tracking-wider text-blue-400">
                {section.title}
              </p>

              <nav className="space-y-1">

                {section.items.map((item) => {
                  const Icon = item.icon;

                  const isActive =
                    location.pathname === item.path;

                  return (
                    <button
                      key={item.name}
                      onClick={() => navigate(item.path)}
                      title={item.name}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm transition ${
                        isActive
                          ? "bg-blue-600 font-semibold text-white"
                          : "text-slate-300 hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      <Icon size={19} />

                      <span>{item.name}</span>
                    </button>
                  );
                })}

              </nav>
            </div>
          ))}

        </div>

        {/* Sidebar Footer */}

        <div className="border-t border-slate-700 p-5">
          <p className="text-xs text-slate-400">
            Management System
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Version 1.0
          </p>
        </div>

      </aside>

      {/* ================================== */}
      {/* MAIN CONTENT */}
      {/* ================================== */}

      <main className="min-w-0 flex-1">

        {/* Header */}

        <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-5 md:px-8">

          <div className="flex items-center gap-3">

            <button
              className="text-slate-600 lg:hidden"
              title="Mobile navigation is not available yet"
            >
              <Menu size={24} />
            </button>

            <div>
              <h2 className="text-lg font-bold text-slate-800">
                {currentPage}
              </h2>

              <p className="hidden text-xs text-slate-500 sm:block">
                {pageDescriptions[currentPage] || ""}
              </p>
            </div>

          </div>

          {/* User Information and Logout */}

          <div className="flex items-center gap-3">

            <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 sm:flex">
              {email.charAt(0).toUpperCase()}
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={17} />

              <span className="hidden sm:inline">
                Logout
              </span>
            </button>

          </div>

        </header>

        {/* Page Content */}

        <Outlet />

      </main>

    </div>
  );
}
