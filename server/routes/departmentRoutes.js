
import express from "express";
import { db, adminAuth } from "../firebaseAdmin.js";
import {
  verifyToken,
  requireAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All department management routes require administrator access.
router.use(verifyToken, requireAdmin);

// GET: List all departments
router.get("/", async (req, res) => {
  try {
    const snapshot = await db
      .collection("departments")
      .orderBy("departmentName")
      .get();

    const departments = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    res.status(200).json({
      success: true,
      departments,
    });
  } catch (error) {
    console.error("Get departments error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve departments",
    });
  }
});

// POST: Create a department and its shared login account
router.post("/", async (req, res) => {
  let createdUserUid = null;

  try {
    const {
      departmentName,
      email,
      password,
    } = req.body;

    if (
      !departmentName?.trim() ||
      !email?.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Department name, email and password are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters",
      });
    }

    const normalizedName = departmentName.trim();
    const normalizedEmail = email.trim().toLowerCase();

    // Check for an existing department name
    const existingDepartments = await db
      .collection("departments")
      .get();

    const duplicateName = existingDepartments.docs.some(
      (doc) =>
        doc.data().departmentName?.toLowerCase() ===
        normalizedName.toLowerCase()
    );

    if (duplicateName) {
      return res.status(409).json({
        success: false,
        message: "This department already exists",
      });
    }

    // Create Firebase Authentication account
    const authUser = await adminAuth.createUser({
      email: normalizedEmail,
      password,
      displayName: normalizedName,
      disabled: false,
    });

    createdUserUid = authUser.uid;

    // Create Firestore department and user documents
    const departmentRef = db.collection("departments").doc();

    const batch = db.batch();

    batch.set(departmentRef, {
      departmentName: normalizedName,
      email: normalizedEmail,
      authUid: authUser.uid,
      isActive: true,
      createdAt: new Date(),
      createdBy: req.user.uid,
    });

    batch.set(db.collection("users").doc(authUser.uid), {
      uid: authUser.uid,
      email: normalizedEmail,
      role: "department",
      departmentId: departmentRef.id,
      isActive: true,
      createdAt: new Date(),
      createdBy: req.user.uid,
    });

    await batch.commit();

    res.status(201).json({
      success: true,
      message: "Department and login account created successfully",
      department: {
        id: departmentRef.id,
        departmentName: normalizedName,
        email: normalizedEmail,
        isActive: true,
      },
    });
  } catch (error) {
    console.error("Create department error:", error);

    // Remove the Firebase account if Firestore creation failed
    if (createdUserUid) {
      try {
        await adminAuth.deleteUser(createdUserUid);
      } catch (cleanupError) {
        console.error(
          "Firebase account cleanup failed:",
          cleanupError.message
        );
      }
    }

    const duplicateEmail =
      error.code === "auth/email-already-exists";

    res.status(duplicateEmail ? 409 : 500).json({
      success: false,
      message: duplicateEmail
        ? "This email address is already registered"
        : "Failed to create department",
    });
  }
});

// PATCH: Activate or deactivate a department

// PATCH: Activate or deactivate a department
router.patch("/:id/status", async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "A valid account status is required",
      });
    }

    const departmentRef = db
      .collection("departments")
      .doc(req.params.id);

    const departmentDoc = await departmentRef.get();

    if (!departmentDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Department not found",
      });
    }

    const department = departmentDoc.data();

    if (!department.email) {
      return res.status(400).json({
        success: false,
        message: "Department email is missing",
      });
    }

    // Find the actual Firebase Authentication user by email.
    const authUser = await adminAuth.getUserByEmail(
      department.email.trim().toLowerCase()
    );

    const actualUid = authUser.uid;

    // Update Firebase Authentication account status.
    await adminAuth.updateUser(actualUid, {
      disabled: !isActive,
    });

    // Synchronize the department and user documents.
    const batch = db.batch();

    batch.update(departmentRef, {
      authUid: actualUid,
      isActive,
      updatedAt: new Date(),
    });

    batch.set(
      db.collection("users").doc(actualUid),
      {
        uid: actualUid,
        email: department.email,
        role: "department",
        departmentId: departmentRef.id,
        isActive,
        updatedAt: new Date(),
      },
      { merge: true }
    );

    await batch.commit();

    return res.status(200).json({
      success: true,
      message: isActive
        ? "Department account activated successfully"
        : "Department account deactivated successfully",
    });
  } catch (error) {
    console.error("Update department status error:", error);

    return res.status(500).json({
      success: false,
      message:
        error.code === "auth/user-not-found"
          ? "No Firebase Authentication account was found for this department email. Check that the backend uses the correct Firebase project."
          : "Failed to update department status",
    });
  }
});


export default router;
