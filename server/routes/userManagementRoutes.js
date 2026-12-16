
import express from "express";
import { FieldValue } from "firebase-admin/firestore";
import { db, adminAuth } from "../firebaseAdmin.js";
import {
  verifyToken,
  requireSuperAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

const allowedRoles = [
  "superAdmin",
  "stationeryAdmin",
  "warehouseAdmin",
  "receiptingAdmin",
  "department",
];

// Apply authentication and Super Admin authorization to every route.
router.use(verifyToken, requireSuperAdmin);

// GET: List users (exclude soft-deleted users)
router.get("/", async (req, res) => {
  try {
    const snapshot = await db.collection("users").get();

    const users = snapshot.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      .filter((user) => user.isDeleted !== true);

    return res.status(200).json({
      success: true,
      users,
    });
  } catch (error) {
    console.error("Get users error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve users.",
    });
  }
});

// POST: Create Firebase Auth account and Firestore profile
router.post("/", async (req, res) => {
  let createdUid = null;

  try {
    const { name, email, password, role, departname } = req.body;

    if (!name?.trim() || !email?.trim() || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Name, email, password and role are required.",
      });
    }

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user role.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 6 characters.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const userRecord = await adminAuth.createUser({
      email: normalizedEmail,
      password,
      displayName: name.trim(),
      disabled: false,
    });

    createdUid = userRecord.uid;

    await db.collection("users").doc(createdUid).set({
      uid: createdUid,
      name: name.trim(),
      email: normalizedEmail,
      role,
      departname: departname?.trim() || "",
      isActive: true,
      isDeleted: false,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(201).json({
      success: true,
      message: "User created successfully.",
      uid: createdUid,
    });
  } catch (error) {
    console.error("Create user error:", error);

    // Roll back Firebase Authentication account if profile creation fails.
    if (createdUid) {
      try {
        await adminAuth.deleteUser(createdUid);
      } catch (deleteError) {
        console.error("User rollback error:", deleteError);
      }
    }

    return res.status(400).json({
      success: false,
      message:
        error.code === "auth/email-already-exists"
          ? "This email address is already registered."
          : error.message || "Failed to create user.",
    });
  }
});

// PUT: Update user details, role and department
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, role, departname } = req.body;

    if (!name?.trim() || !role) {
      return res.status(400).json({
        success: false,
        message: "Name and role are required.",
      });
    }

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user role.",
      });
    }

    const userRef = db.collection("users").doc(id);
    const userDoc = await userRef.get();

    if (!userDoc.exists || userDoc.data().isDeleted === true) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    await adminAuth.updateUser(id, {
      displayName: name.trim(),
    });

    await userRef.update({
      name: name.trim(),
      role,
      departname: departname?.trim() || "",
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({
      success: true,
      message: "User details updated successfully.",
    });
  } catch (error) {
    console.error("Update user error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Failed to update user.",
    });
  }
});

// PATCH: Activate or deactivate user
router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "A valid account status is required.",
      });
    }

    if (id === req.user.uid && !isActive) {
      return res.status(400).json({
        success: false,
        message: "You cannot deactivate your own account.",
      });
    }

    const userRef = db.collection("users").doc(id);
    const userDoc = await userRef.get();

    if (!userDoc.exists || userDoc.data().isDeleted === true) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    await adminAuth.updateUser(id, {
      disabled: !isActive,
    });

    await userRef.update({
      isActive,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({
      success: true,
      message: `User ${isActive ? "activated" : "deactivated"} successfully.`,
    });
  } catch (error) {
    console.error("Update user status error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Failed to update user status.",
    });
  }
});

// DELETE: Soft-delete user
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    console.log("Delete request received for UID:", id);

    // Prevent deleting the currently logged-in account.
    if (id === req.user.uid) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account.",
      });
    }

    const userRef = db.collection("users").doc(id);
    const userDoc = await userRef.get();

    console.log("Firestore document exists:", userDoc.exists);

    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "No Firestore user profile found for this UID.",
        uid: id,
      });
    }

    if (userDoc.data().isDeleted === true) {
      return res.status(404).json({
        success: false,
        message: "This user has already been deleted.",
        uid: id,
      });
    }

    await userRef.update({
      isDeleted: true,
      deletedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
    });
  } catch (error) {
    console.error("Error deleting user:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete user.",
    });
  }
});

export default router;
