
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
} from "lucide-react";

const adminNavigation = [
  { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { name: "Item Management", icon: Package, path: "/items" },
  { name: "Supplier Management", icon: Truck, path: "/suppliers" },
  { name: "Purchase Orders", icon: ShoppingCart, path: "/purchase-orders" },
  { name: "Goods Receiving", icon: ArrowDownToLine, path: "/goods-receiving" },
  { name: "Stock Register", icon: ClipboardList, path: "/stock-register" },
  { name: "Stock Issuing", icon: ArrowUpFromLine, path: "/stock-issuing" },
  { name: "Reorder Management", icon: AlertTriangle, path: "/reorder-management" },
  { name: "Reports & Analytics", icon: FileBarChart, path: "/reports" },
  { name: "Department Management", icon: Building2, path: "/departments" },
  { name: "Department Requests", icon: ClipboardList, path: "/admin-requests"},
];

const departmentNavigation = [
  { name: "Submit Request", icon: FilePlus, path: "/department-requests" },
  { name: "My Requests", icon: History, path: "/my-requests" },
];

export default function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const { userRole, departmentId } = useAuth();

  const email = auth.currentUser?.email || "Shared account";

  const navigation =
    userRole === "admin" ? adminNavigation : departmentNavigation;

  const currentPage =
    navigation.find((item) => item.path === location.pathname)?.name ||
    "Stationery Management";

  const pageDescriptions = {
    Dashboard: "Overview of stationery inventory and purchases",
    "Item Management": "Manage your stationery inventory items",
    "Supplier Management": "Manage suppliers and their contact details",
    "Purchase Orders": "Create and manage purchase orders",
    "Goods Receiving": "Record received stationery items",
    "Stock Register": "View stationery stock movements and balances",
    "Stock Issuing": "Manage stationery issues",
    "Reorder Management": "Monitor items that need replenishment",
    "Reports & Analytics": "View stationery management reports",
    "Department Management": "Create and manage department login accounts",
    "Submit Request": "Request stationery for your department",
    "My Requests": "View your department's stationery requests",
  };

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
      {/* SIDEBAR */}
      <aside className="hidden w-64 shrink-0 flex-col bg-slate-900 text-white lg:flex">
        <div className="flex h-20 items-center gap-3 border-b border-slate-700 px-6">
          <div className="rounded-xl bg-blue-600 p-2">
            <Package size={25} />
          </div>

          <div>
            <h1 className="text-sm font-bold">Stationery Manager</h1>
            <p className="text-xs text-slate-400">
              {userRole === "admin" ? "Administrator" : "Department Portal"}
            </p>
          </div>
        </div>

        <div className="px-4 py-6">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Main Menu
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;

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

        <div className="mt-auto border-t border-slate-700 p-5">
          <p className="text-xs text-slate-400">
            Stationery Management System
          </p>
          <p className="mt-1 text-xs text-slate-500">Version 1.0</p>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1">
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

          <div className="flex items-center gap-3">
            <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 sm:flex">
              {email.charAt(0).toUpperCase()}
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={17} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <Outlet />
      </main>
    </div>
  );
}
