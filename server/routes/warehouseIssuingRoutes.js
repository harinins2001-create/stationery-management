
import express from "express";
import { db } from "../firebaseAdmin.js";
import {
  verifyToken,
  requireWarehouseAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(verifyToken, requireWarehouseAdmin);

// GET: Load issuing history
router.get("/", async (req, res) => {
  try {
    const snapshot = await db
      .collection("warehouseIssues")
      .orderBy("createdAt", "desc")
      .get();

    const issues = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    res.json({ success: true, issues });
  } catch (error) {
    console.error("Load warehouse issues error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load issuing history",
    });
  }
});

// POST: Create a stock issue
router.post("/", async (req, res) => {
  try {
    const {
      outletCode,
      itemId,
      quantity,
      issuedBy,
      issueDate,
      issueReference = "",
      remarks = "",
      barcodes = [],
    } = req.body;

    if (!outletCode || !issuedBy || !issueDate) {
      return res.status(400).json({
        success: false,
        message: "Outlet, issue date and issued by are required",
      });
    }

    const barcodeMode = Array.isArray(barcodes) && barcodes.length > 0;

    if (!barcodeMode && (!itemId || !Number.isInteger(Number(quantity)) || Number(quantity) <= 0)) {
      return res.status(400).json({
        success: false,
        message: "Select an item and enter a valid issue quantity",
      });
    }

    if (barcodeMode && new Set(barcodes).size !== barcodes.length) {
      return res.status(400).json({
        success: false,
        message: "Duplicate barcodes were submitted",
      });
    }

    const outletSnapshot = await db
      .collection("warehouseOutlets")
      .where("outletCode", "==", outletCode)
      .limit(1)
      .get();

    if (outletSnapshot.empty) {
      return res.status(404).json({
        success: false,
        message: "Outlet not found",
      });
    }

    const outlet = outletSnapshot.docs[0].data();

    // Find scanned barcode documents before starting the transaction.
    let unitRefs = [];
    let selectedItemId = itemId;
    let selectedQuantity = Number(quantity);

    if (barcodeMode) {
      const unitResults = await Promise.all(
        barcodes.map((barcode) =>
          db.collection("warehouseUnits")
            .where("barcode", "==", barcode)
            .limit(1)
            .get()
        )
      );

      if (unitResults.some((result) => result.empty)) {
        return res.status(404).json({
          success: false,
          message: "One or more barcodes were not found",
        });
      }

      unitRefs = unitResults.map((result) => result.docs[0].ref);

      const firstUnit = unitResults[0].docs[0].data();
      selectedItemId = firstUnit.itemId;
      selectedQuantity = unitResults.length;

      const sameItem = unitResults.every(
        (result) => result.docs[0].data().itemId === selectedItemId
      );

      if (!sameItem) {
        return res.status(400).json({
          success: false,
          message: "Scan barcodes for one item at a time",
        });
      }
    }

    const itemRef = db.collection("warehouseItems").doc(selectedItemId);
    const issueRef = db.collection("warehouseIssues").doc();
    const transactionRef = db.collection("warehouseStockTransactions").doc();

    const result = await db.runTransaction(async (transaction) => {
      const itemDoc = await transaction.get(itemRef);

      if (!itemDoc.exists) {
        throw new Error("Warehouse item not found");
      }

      const item = itemDoc.data();

      if (item.isActive === false || item.isDeleted === true) {
        throw new Error("This item is inactive");
      }

      const currentStock = Number(item.currentStock || 0);

      if (currentStock < selectedQuantity) {
        throw new Error("Insufficient Head Office stock");
      }

      // Read all barcode unit documents before writing.
      const unitDocs = [];

      for (const ref of unitRefs) {
        const unitDoc = await transaction.get(ref);

        if (!unitDoc.exists || unitDoc.data().status !== "available") {
          throw new Error("A scanned barcode has already been issued or is unavailable");
        }

        unitDocs.push(unitDoc);
      }

      const issueNumber = `WI-${Date.now()}-${issueRef.id
        .slice(0, 6)
        .toUpperCase()}`;

      const issueData = {
        issueNumber,
        outletCode: outlet.outletCode,
        shopName: outlet.shopName,
        itemId: selectedItemId,
        itemCode: item.itemCode,
        itemName: item.name,
        unit: item.unit || "",
        quantity: selectedQuantity,
        issuedBy: issuedBy.trim(),
        issueDate,
        issueReference: issueReference.trim(),
        remarks: remarks.trim(),
        issueMethod: barcodeMode ? "barcode" : "manual",
        barcodes: barcodeMode ? barcodes : [],
        createdAt: new Date(),
        createdBy: req.user.uid,
      };

      transaction.set(issueRef, issueData);

      // Mark scanned physical units as issued.
      unitDocs.forEach((unitDoc) => {
        transaction.update(unitDoc.ref, {
          status: "issued",
          issuedAt: new Date(),
          issuedBy: issuedBy.trim(),
          issueId: issueRef.id,
          issueNumber,
          outletCode: outlet.outletCode,
          shopName: outlet.shopName,
        });
      });

      transaction.update(itemRef, {
        currentStock: currentStock - selectedQuantity,
        totalStockOut:
          Number(item.totalStockOut || 0) + selectedQuantity,
        updatedAt: new Date(),
      });

      transaction.set(transactionRef, {
        type: "OUT",
        itemId: selectedItemId,
        itemCode: item.itemCode,
        itemName: item.name,
        quantity: selectedQuantity,
        outletCode: outlet.outletCode,
        shopName: outlet.shopName,
        referenceId: issueRef.id,
        referenceNumber: issueNumber,
        transactionDate: issueDate,
        remarks: remarks.trim(),
        createdAt: new Date(),
        createdBy: req.user.uid,
      });

      return {
        issueNumber,
        quantity: selectedQuantity,
        itemCode: item.itemCode,
        itemName: item.name,
      };
    });

    res.status(201).json({
      success: true,
      message: "Stock issued successfully",
      issue: {
        id: issueRef.id,
        ...result,
        outletCode: outlet.outletCode,
        shopName: outlet.shopName,
      },
    });
  } catch (error) {
    console.error("Warehouse issuing error:", error);

    res.status(400).json({
      success: false,
      message: error.message || "Failed to issue stock",
    });
  }
});

export default router;
