
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "../firebase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [departmentId, setDepartmentId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setLoading(true);

      if (!user) {
        setCurrentUser(null);
        setUserRole(null);
        setDepartmentId(null);
        setLoading(false);
        return;
      }

      try {
        const userRef = doc(db, "users", user.uid);
        const userSnapshot = await getDoc(userRef);

        if (!userSnapshot.exists()) {
          console.error("User profile not found in Firestore.");

          setCurrentUser(user);
          setUserRole(null);
          setDepartmentId(null);
          return;
        }

        const userData = userSnapshot.data();

        if (userData.isActive !== true) {
          console.error("This user account is inactive.");

          setCurrentUser(user);
          setUserRole(null);
          setDepartmentId(null);
          return;
        }

        const allowedRoles = [
          "admin",
          "superAdmin",
          "stationeryAdmin",
          "warehouseAdmin",
          "department",
        ];

        const role = userData.role || null;

        if (!allowedRoles.includes(role)) {
          console.error("Invalid user role.");

          setCurrentUser(user);
          setUserRole(null);
          setDepartmentId(null);
          return;
        }

        setCurrentUser(user);
        setUserRole(role);
        setDepartmentId(userData.departmentId || null);
      } catch (error) {
        console.error("Error loading user profile:", error);

        setCurrentUser(user);
        setUserRole(null);
        setDepartmentId(null);
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userRole,
        departmentId,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
