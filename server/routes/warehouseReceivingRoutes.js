
import express from "express";
import { db } from "../firebaseAdmin.js";
import {
  verifyToken,
  requireWarehouseAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(verifyToken, requireWarehouseAdmin);

// Create a receipt and generate sequential individual barcodes.
router.post("/", async (req, res) => {
  try {
    const {
      itemId,
      supplierId,
      quantity,
      receiptDate,
      receivedBy,
      grnReference,
      remarks,
    } = req.body;

    const receivedQuantity = Number(quantity);

    if (!itemId || !supplierId) {
      return res.status(400).json({
        success: false,
        message: "Item and supplier are required.",
      });
    }

    if (!receivedBy || !receivedBy.trim()) {
      return res.status(400).json({
        success: false,
        message: "Received By is required.",
      });
    }

    if (
      !Number.isInteger(receivedQuantity) ||
      receivedQuantity <= 0 ||
      receivedQuantity > 400
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a whole number between 1 and 400.",
      });
    }

    const itemRef = db.collection("warehouseItems").doc(itemId);
    const supplierRef = db.collection("warehouseSuppliers").doc(supplierId);
    const receiptRef = db.collection("warehouseReceipts").doc();
    const transactionRef = db.collection("warehouseStockTransactions").doc();

    // Each physical unit gets its own Firestore document.
    const unitRefs = Array.from({ length: receivedQuantity }, () =>
      db.collection("warehouseUnits").doc()
    );

    // Each item has its own sequential barcode counter.
    const counterRef = db
      .collection("warehouseBarcodeCounters")
      .doc(itemId);

    const receiptNumber = `WR-${Date.now()}-${receiptRef.id
      .slice(0, 6)
      .toUpperCase()}`;

    let barcodeRecords = [];

    await db.runTransaction(async (transaction) => {
      // Read all documents before performing any writes.
      const itemSnapshot = await transaction.get(itemRef);
      const supplierSnapshot = await transaction.get(supplierRef);
      const counterSnapshot = await transaction.get(counterRef);

      if (!itemSnapshot.exists || itemSnapshot.data().isDeleted === true) {
        throw new Error("Warehouse item not found.");
      }

      if (
        !supplierSnapshot.exists ||
        supplierSnapshot.data().isDeleted === true ||
        supplierSnapshot.data().isActive !== true
      ) {
        throw new Error("Active warehouse supplier not found.");
      }

      const item = itemSnapshot.data();
      const supplier = supplierSnapshot.data();

      const currentStock = Number(item.currentStock || 0);
      const totalStockIn = Number(item.totalStockIn || 0);

      if (
        !Number.isFinite(currentStock) ||
        !Number.isFinite(totalStockIn)
      ) {
        throw new Error("The item's existing stock information is invalid.");
      }

      // Build barcode prefix from item name and item code.
      const namePrefix = String(item.name || "")
        .trim()
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(0, 2)
        .toUpperCase();

      const codePrefix = String(item.itemCode || "")
        .trim()
        .replace(/[^a-zA-Z0-9]/g, "")
        .toUpperCase();

      if (!namePrefix || !codePrefix) {
        throw new Error("Item name and item code are required for barcode generation.");
      }

      const barcodePrefix = `WH-${namePrefix}-${codePrefix}`;

      // Continue from the last number used for this item.
      const lastNumber = counterSnapshot.exists
        ? Number(counterSnapshot.data().lastNumber || 0)
        : 0;

      const firstNumber = lastNumber + 1;
      const lastGeneratedNumber = lastNumber + receivedQuantity;

      barcodeRecords = unitRefs.map((unitRef, index) => {
        const runningNumber = firstNumber + index;
        const formattedNumber = String(runningNumber).padStart(4, "0");

        return {
          unitId: unitRef.id,
          barcode: `${barcodePrefix}-${formattedNumber}`,
        };
      });

      const now = new Date();

      // Save receipt header.
      transaction.create(receiptRef, {
        receiptNumber,
        itemId,
        itemCode: item.itemCode,
        itemName: item.name,
        supplierId,
        supplierName: supplier.supplierName,
        quantity: receivedQuantity,
        receiptDate: receiptDate || now.toISOString().slice(0, 10),
        receivedBy: receivedBy.trim(),
        grnReference: grnReference?.trim() || "",
        remarks: remarks?.trim() || "",
        createdAt: now,
        createdBy: req.user.uid,
      });

      // Save one barcode record for every physical unit.
      unitRefs.forEach((unitRef, index) => {
        transaction.create(unitRef, {
          barcode: barcodeRecords[index].barcode,
          itemId,
          itemCode: item.itemCode,
          itemName: item.name,
          unit: item.unit,
          receiptId: receiptRef.id,
          receiptNumber,
          supplierId,
          supplierName: supplier.supplierName,
          status: "available",
          receivedAt: now,
          createdBy: req.user.uid,
        });
      });

      // Save the updated barcode counter.
      transaction.set(counterRef, {
        itemId,
        itemCode: item.itemCode,
        itemName: item.name,
        lastNumber: lastGeneratedNumber,
        updatedAt: now,
      });

      // Update Head Office warehouse stock.
      transaction.update(itemRef, {
        currentStock: currentStock + receivedQuantity,
        totalStockIn: totalStockIn + receivedQuantity,
        updatedAt: now,
      });

      // Record stock movement.
      transaction.create(transactionRef, {
        type: "IN",
        itemId,
        itemCode: item.itemCode,
        itemName: item.name,
        quantity: receivedQuantity,
        receiptId: receiptRef.id,
        receiptNumber,
        supplierId,
        supplierName: supplier.supplierName,
        date: now,
        createdBy: req.user.uid,
      });
    });

    return res.status(201).json({
      success: true,
      message: `${receivedQuantity} sequential barcodes generated successfully.`,
      receiptId: receiptRef.id,
      receiptNumber,
      barcodes: barcodeRecords,
    });
  } catch (error) {
    console.error("Warehouse receiving error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Failed to record warehouse receipt.",
    });
  }
});

// Get warehouse receiving history.
router.get("/", async (req, res) => {
  try {
    const snapshot = await db
      .collection("warehouseReceipts")
      .orderBy("createdAt", "desc")
      .get();

    const receipts = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return res.status(200).json({
      success: true,
      receipts,
    });
  } catch (error) {
    console.error("Warehouse receipt history error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load warehouse receiving history.",
    });
  }
});

export default router;
