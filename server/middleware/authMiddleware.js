
import { adminAuth, db } from "../firebaseAdmin.js";

export const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required",
      });
    }

    const token = authHeader.split(" ")[1];
    const decodedToken = await adminAuth.verifyIdToken(token);

    const userRef = db.collection("users").doc(decodedToken.uid);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return res.status(403).json({
        success: false,
        message: "User account is not registered in the system",
      });
    }

    const userData = userDoc.data();

    if (userData.isActive !== true) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Contact the administrator.",
      });
    }

    req.user = {
      ...decodedToken,
      role: userData.role,
      departmentId: userData.departmentId || null,
    };

    next();
  } catch (error) {
    console.error("Authentication error:", error.message);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token",
    });
  }
};

// Administrator-only permission middleware
export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Administrator permission required",
    });
  }

  next();
};

// Department-only permission middleware
export const requireDepartment = (req, res, next) => {
  if (!req.user || req.user.role !== "department") {
    return res.status(403).json({
      success: false,
      message: "Department account permission required",
    });
  }

  next();
};
