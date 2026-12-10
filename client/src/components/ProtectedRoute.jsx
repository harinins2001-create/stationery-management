
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({
  children,
  allowedRoles = [],
}) {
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

  if (!userRole) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Your account is not authorized. Please contact the administrator.
      </div>
    );
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
    if (["admin", "superAdmin", "stationeryAdmin"].includes(userRole)) {
      return <Navigate to="/dashboard" replace />;
    }

    if (userRole === "warehouseAdmin") {
      return <Navigate to="/warehouse/dashboard" replace />;
    }

    if (userRole === "department") {
      return <Navigate to="/department-requests" replace />;
    }

    return <Navigate to="/" replace />;
  }

  return children;
}
