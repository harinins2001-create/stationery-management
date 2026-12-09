
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";

import Login from "./pages/Login";
import DashboardLayout from "./components/DashboardLayout";
import ProtectedRoute from "./components/ProtectedRoute";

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

  if (userRole === "admin") {
    return <Navigate to="/dashboard" replace />;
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
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Login />} />

          {/* Administrator-only pages */}
          <Route
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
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
            <Route
              path="/reorder-management"
              element={<ReorderManagement />}
            />
            <Route path="/stock-register" element={<StockRegister />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/departments" element={<Departments />} />
            <Route path="/admin-requests" element={<AdminRequests />} />
          </Route>

          {/* Department-only pages */}
          <Route
            element={
              <ProtectedRoute allowedRoles={["department"]}>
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

          {/* Handle unknown routes */}
          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
