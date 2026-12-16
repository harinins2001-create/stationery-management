import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";

import Login from "./pages/Login";
import DashboardLayout from "./components/DashboardLayout";
import ProtectedRoute from "./components/ProtectedRoute";

// Stationery pages
import Dashboard from "./pages/Dashboard";
import Items from "./pages/Items";
import Suppliers from "./pages/Suppliers";
import PurchaseOrders from "./pages/PurchaseOrders";
import GoodsReceiving from "./pages/GoodsReceiving";
import StockRegister from "./pages/StockRegister";
import StockIssuing from "./pages/StockIssuing";
import ReorderManagement from "./pages/ReorderManagement";
import Reports from "./pages/Reports";
import Departments from "./pages/Departments";
import DepartmentRequests from "./pages/DepartmentRequests";
import MyRequests from "./pages/MyRequests";
import AdminRequests from "./pages/AdminRequests";

// Warehouse pages
import WarehouseItems from "./pages/WarehouseItems";
import WarehouseSuppliers from "./pages/WarehouseSuppliers";
import WarehouseReceiving from "./pages/WarehouseReceiving";
import WarehouseIssuing from "./pages/WarehouseIssuing";
import WarehouseStock from "./pages/WarehouseStock";
import WarehouseBarcodeManagement from "./pages/WarehouseBarcodeManagement";
import WarehouseReports from "./pages/WarehouseReports";
import WarehouseDashboard from "./pages/WarehouseDashboard";

import UserManagement from "./pages/UserManagement";
import ChangePassword from "./pages/ChangePassword";

import Customers from "./pages/Customers";
import InvoiceManagement from "./pages/InvoiceManagement";
import InvoiceHistory from "./pages/InvoiceHistory";

// Temporary warehouse page
function WarehouseComingSoon() {
  return (
    <div className="p-6">
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h2 className="text-xl font-bold text-slate-800">
          Warehouse Management
        </h2>

        <p className="mt-3 text-sm text-slate-500">
          This warehouse page will be developed in the next steps.
        </p>
      </div>
    </div>
  );
}

// Redirect users after login according to their role
function HomeRedirect() {
  const { currentUser, userRole, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Checking authentication...
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/" replace />;
  }

  if (["admin", "superAdmin", "stationeryAdmin"].includes(userRole)) {
    return <Navigate to="/dashboard" replace />;
  }

  if (userRole === "warehouseAdmin") {
    return <Navigate to="/warehouse/dashboard" replace />;
  }

  if (userRole === "department") {
    return <Navigate to="/department-requests" replace />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      Your account is not authorized. Please contact the administrator.
    </div>
  );
}

function App() {
  const stationeryRoles = ["admin", "superAdmin", "stationeryAdmin"];

  const warehouseRoles = ["admin", "superAdmin", "warehouseAdmin"];

  const superAdminRoles = ["admin", "superAdmin"];

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* LOGIN */}
          <Route path="/" element={<Login />} />

          {/* STATIONERY MANAGEMENT */}
          <Route
            element={
              <ProtectedRoute allowedRoles={stationeryRoles}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/items" element={<Items />} />
            <Route path="/suppliers" element={<Suppliers />} />
            <Route path="/purchase-orders" element={<PurchaseOrders />} />
            <Route path="/stock-issuing" element={<StockIssuing />} />
            <Route path="/goods-receiving" element={<GoodsReceiving />} />
            <Route path="/reorder-management" element={<ReorderManagement />} />
            <Route path="/stock-register" element={<StockRegister />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/departments" element={<Departments />} />
            <Route path="/admin-requests" element={<AdminRequests />} />
          </Route>

          {/* WAREHOUSE MANAGEMENT */}
          <Route
            element={
              <ProtectedRoute allowedRoles={warehouseRoles}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route
              path="warehouse/dashboard"
              element={<WarehouseDashboard />}
            />

            <Route path="/warehouse/items" element={<WarehouseItems />} />

            <Route
              path="/warehouse/suppliers"
              element={<WarehouseSuppliers />}
            />

            <Route
              path="/warehouse/receiving"
              element={<WarehouseReceiving />}
            />

            <Route path="/warehouse/issuing" element={<WarehouseIssuing />} />

            <Route path="/warehouse/stock" element={<WarehouseStock />} />

            <Route
              path="/warehouse/barcodes"
              element={<WarehouseBarcodeManagement />}
            />

            <Route path="/warehouse/reports" element={<WarehouseReports />} />
          </Route>

          {/* USER MANAGEMENT - SUPER ADMIN ONLY */}
          <Route
            element={
              <ProtectedRoute allowedRoles={superAdminRoles}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/user-management" element={<UserManagement />} />
          </Route>

          {/* DEPARTMENT USERS */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={[
                  "department",
                  "warehouseAdmin",
                  "stationeryAdmin",
                  "superAdmin",
                  "admin",
                ]}
              >
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route
              path="/department-requests"
              element={<DepartmentRequests />}
            />

            <Route path="/my-requests" element={<MyRequests />} />
          </Route>

          {/* CHANGE PASSWORD - ALL AUTHENTICATED USERS */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={[
                  "admin",
                  "superAdmin",
                  "stationeryAdmin",
                  "warehouseAdmin",
                  "department",
                  "receiptingAdmin",
                ]}
              >
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/change-password" element={<ChangePassword />} />
          </Route>

          {/* BRANCH MANAGEMENT - RECEIPTING ADMINS */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={["admin", "superAdmin", "receiptingAdmin"]}
              >
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/customers" element={<Customers />} />
            <Route path="/invoices" element={<InvoiceManagement />} />
            <Route path="/invoice-history" element={<InvoiceHistory />} />
          </Route>

          {/* DEFAULT REDIRECT */}
          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
