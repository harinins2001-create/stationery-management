
import express from "express";
import { db } from "../firebaseAdmin.js";
import {
  verifyToken,
  requireWarehouseAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(verifyToken, requireWarehouseAdmin);

// Get all warehouse suppliers
router.get("/", async (req, res) => {
  try {
    const snapshot = await db.collection("warehouseSuppliers")
      .orderBy("supplierName")
      .get();

    const suppliers = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter((supplier) => supplier.isDeleted !== true);

    res.json({ success: true, suppliers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Add a warehouse supplier
router.post("/", async (req, res) => {
  try {
    const {
      supplierName,
      contactPerson = "",
      phone = "",
      email = "",
      address = "",
    } = req.body;

    if (!supplierName?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Supplier name is required.",
      });
    }

    const snapshot = await db.collection("warehouseSuppliers").get();

    const duplicate = snapshot.docs.some((doc) => {
      const supplier = doc.data();
      return (
        supplier.isDeleted !== true &&
        supplier.supplierName?.toLowerCase() === supplierName.trim().toLowerCase()
      );
    });

    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: "A supplier with this name already exists.",
      });
    }

    const supplierData = {
      supplierName: supplierName.trim(),
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      isActive: true,
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const docRef = await db.collection("warehouseSuppliers").add(supplierData);

    res.status(201).json({
      success: true,
      message: "Warehouse supplier added successfully.",
      supplier: { id: docRef.id, ...supplierData },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update a warehouse supplier
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      supplierName,
      contactPerson = "",
      phone = "",
      email = "",
      address = "",
    } = req.body;

    if (!supplierName?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Supplier name is required.",
      });
    }

    const supplierRef = db.collection("warehouseSuppliers").doc(id);
    const supplierDoc = await supplierRef.get();

    if (!supplierDoc.exists || supplierDoc.data().isDeleted === true) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found.",
      });
    }

    const duplicateSnapshot = await db.collection("warehouseSuppliers").get();

    const duplicate = duplicateSnapshot.docs.some((doc) => {
      const supplier = doc.data();
      return (
        doc.id !== id &&
        supplier.isDeleted !== true &&
        supplier.supplierName?.toLowerCase() === supplierName.trim().toLowerCase()
      );
    });

    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: "Another supplier with this name already exists.",
      });
    }

    await supplierRef.update({
      supplierName: supplierName.trim(),
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      updatedAt: new Date(),
    });

    res.json({ success: true, message: "Supplier updated successfully." });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Activate or deactivate a supplier
router.patch("/:id/status", async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "A valid supplier status is required.",
      });
    }

    const supplierRef = db.collection("warehouseSuppliers").doc(req.params.id);
    const supplierDoc = await supplierRef.get();

    if (!supplierDoc.exists || supplierDoc.data().isDeleted === true) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found.",
      });
    }

    await supplierRef.update({
      isActive,
      updatedAt: new Date(),
    });

    res.json({ success: true, message: "Supplier status updated." });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Soft-delete a supplier
router.delete("/:id", async (req, res) => {
  try {
    const supplierRef = db.collection("warehouseSuppliers").doc(req.params.id);
    const supplierDoc = await supplierRef.get();

    if (!supplierDoc.exists || supplierDoc.data().isDeleted === true) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found.",
      });
    }

    await supplierRef.update({
      isDeleted: true,
      isActive: false,
      updatedAt: new Date(),
    });

    res.json({ success: true, message: "Supplier deleted successfully." });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
