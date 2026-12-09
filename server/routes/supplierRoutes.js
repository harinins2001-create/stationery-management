
import express from "express";
import { db } from "../firebaseAdmin.js";
import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

const allowedFields = [
  "supplierName",
  "contactPerson",
  "phoneNumber",
  "emailAddress",
  "address",
  "remarks",
];

const validateSupplier = (data, isUpdate = false) => {
  const errors = [];

  if (
    !isUpdate ||
    data.supplierName !== undefined
  ) {
    if (
      typeof data.supplierName !== "string" ||
      !data.supplierName.trim()
    ) {
      errors.push("Supplier name is required");
    }
  }

  if (
    data.emailAddress !== undefined &&
    data.emailAddress !== "" &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.emailAddress)
  ) {
    errors.push("Please enter a valid email address");
  }

  for (const field of [
    "contactPerson",
    "phoneNumber",
    "address",
    "remarks",
  ]) {
    if (
      data[field] !== undefined &&
      typeof data[field] !== "string"
    ) {
      errors.push(`${field} must be text`);
    }
  }

  return errors;
};

// GET: Retrieve all suppliers
router.get("/", verifyToken, async (req, res) => {
  try {
    const snapshot = await db
      .collection("suppliers")
      .orderBy("supplierName")
      .get();

    const suppliers = snapshot.docs
      .filter((doc) => doc.data().isDeleted !== true)
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

    return res.status(200).json({
      success: true,
      count: suppliers.length,
      suppliers,
    });
  } catch (error) {
    console.error("Error fetching suppliers:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve suppliers",
    });
  }
});

// POST: Add a new supplier
router.post("/", verifyToken, async (req, res) => {
  try {
    const supplierData = {};

    for (const field of allowedFields) {
      supplierData[field] = req.body[field] ?? "";
    }

    const errors = validateSupplier(supplierData);

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors.join(", "),
      });
    }

    const snapshot = await db
      .collection("suppliers")
      .get();

    const duplicate = snapshot.docs.some((doc) => {
      const supplier = doc.data();

      return (
        supplier.isDeleted !== true &&
        (supplier.supplierName || "").toLowerCase() ===
          supplierData.supplierName.trim().toLowerCase()
      );
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "A supplier with this name already exists",
      });
    }

    const now = new Date();

    const newSupplier = {
      ...supplierData,
      supplierName: supplierData.supplierName.trim(),
      isActive: true,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    };

    const docRef = await db
      .collection("suppliers")
      .add(newSupplier);

    return res.status(201).json({
      success: true,
      message: "Supplier added successfully",
      supplier: {
        id: docRef.id,
        ...newSupplier,
      },
    });
  } catch (error) {
    console.error("Error adding supplier:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add supplier",
    });
  }
});

// PUT: Update supplier details
router.put("/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid supplier details provided",
      });
    }

    const errors = validateSupplier(updates, true);

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors.join(", "),
      });
    }

    if (updates.supplierName !== undefined) {
      updates.supplierName = updates.supplierName.trim();

      const snapshot = await db
        .collection("suppliers")
        .get();

      const duplicate = snapshot.docs.some((doc) => {
        if (doc.id === id) return false;

        const supplier = doc.data();

        return (
          supplier.isDeleted !== true &&
          (supplier.supplierName || "").toLowerCase() ===
            updates.supplierName.toLowerCase()
        );
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Another supplier already uses this name",
        });
      }
    }

    const supplierRef = db.collection("suppliers").doc(id);
    const supplierDoc = await supplierRef.get();

    if (
      !supplierDoc.exists ||
      supplierDoc.data().isDeleted === true
    ) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found",
      });
    }

    updates.updatedAt = new Date();

    await supplierRef.update(updates);

    const updatedDoc = await supplierRef.get();

    return res.status(200).json({
      success: true,
      message: "Supplier updated successfully",
      supplier: {
        id: updatedDoc.id,
        ...updatedDoc.data(),
      },
    });
  } catch (error) {
    console.error("Error updating supplier:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update supplier",
    });
  }
});

// PATCH: Activate or deactivate supplier
router.patch("/:id/status", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false",
      });
    }

    const supplierRef = db.collection("suppliers").doc(id);
    const supplierDoc = await supplierRef.get();

    if (
      !supplierDoc.exists ||
      supplierDoc.data().isDeleted === true
    ) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found",
      });
    }

    await supplierRef.update({
      isActive,
      updatedAt: new Date(),
    });

    return res.status(200).json({
      success: true,
      message: isActive
        ? "Supplier activated successfully"
        : "Supplier deactivated successfully",
    });
  } catch (error) {
    console.error("Error changing supplier status:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to change supplier status",
    });
  }
});

// DELETE: Soft-delete supplier
router.delete("/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    const supplierRef = db
      .collection("suppliers")
      .doc(id);

    const supplierDoc = await supplierRef.get();

    if (
      !supplierDoc.exists ||
      supplierDoc.data().isDeleted === true
    ) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found",
      });
    }

    await supplierRef.update({
      isDeleted: true,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });

    return res.status(200).json({
      success: true,
      message: "Supplier deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting supplier:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete supplier",
    });
  }
});

export default router;
