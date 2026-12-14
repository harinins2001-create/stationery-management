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

router.use(verifyToken, requireSuperAdmin);

// GET: List users
router.get("/", async (req, res) => {
  try {
    const snapshot = await db.collection("users").get();

    const users = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    res.json({ success: true, users });
  } catch (error) {
    console.error("Get users error:", error);
    res.status(500).json({
      message: "Failed to retrieve users.",
    });
  }
});

// POST: Create a Firebase Auth account and Firestore user profile
router.post("/", async (req, res) => {
  let createdUid = null;

  try {
    const {
      name,
      email,
      password,
      role,
      departname,
    } = req.body;

    if (!name?.trim() || !email?.trim() || !password || !role) {
      return res.status(400).json({
        message: "Name, email, password and role are required.",
      });
    }

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid user role.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters.",
      });
    }

    const userRecord = await adminAuth.createUser({
      email: email.trim().toLowerCase(),
      password,
      displayName: name.trim(),
      disabled: false,
    });

    createdUid = userRecord.uid;

    await db.collection("users").doc(createdUid).set({
      uid: createdUid,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      departname: departname?.trim() || "",
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    res.status(201).json({
      success: true,
      message: "User created successfully.",
      uid: createdUid,
    });
  } catch (error) {
    console.error("Create user error:", error);

    // Remove the Auth account if creating its Firestore profile failed.
    if (createdUid) {
      try {
        await adminAuth.deleteUser(createdUid);
      } catch (deleteError) {
        console.error("User rollback error:", deleteError);
      }
    }

    res.status(400).json({
      message:
        error.code === "auth/email-already-exists"
          ? "This email address is already registered."
          : error.message || "Failed to create user.",
    });
  }
});

// PUT: Update user details, role and department name
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      role,
      departname,
    } = req.body;

    if (!name?.trim() || !role) {
      return res.status(400).json({
        message: "Name and role are required.",
      });
    }

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid user role.",
      });
    }

    const userRef = db.collection("users").doc(id);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    // Update Firebase Authentication display name.
    await adminAuth.updateUser(id, {
      displayName: name.trim(),
    });

    // Update Firestore user profile.
    await userRef.update({
      name: name.trim(),
      role,
      departname: departname?.trim() || "",
      updatedAt: FieldValue.serverTimestamp(),
    });

    res.json({
      success: true,
      message: "User details updated successfully.",
    });
  } catch (error) {
    console.error("Update user error:", error);

    res.status(400).json({
      message: error.message || "Failed to update user.",
    });
  }
});

// PATCH: Activate or deactivate a user
router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        message: "A valid account status is required.",
      });
    }

    if (id === req.user.uid && !isActive) {
      return res.status(400).json({
        message: "You cannot deactivate your own account.",
      });
    }

    const userRef = db.collection("users").doc(id);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return res.status(404).json({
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

    res.json({
      success: true,
      message: `User ${isActive ? "activated" : "deactivated"} successfully.`,
    });
  } catch (error) {
    console.error("Update user status error:", error);

    res.status(400).json({
      message: error.message || "Failed to update user status.",
    });
  }
});

export default router;