
import express from "express";
import { db } from "../firebaseAdmin.js";
import {
  verifyToken,
  requireWarehouseAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(verifyToken, requireWarehouseAdmin);

// Get all individual warehouse barcode records.
router.get("/", async (req, res) => {
  try {
    const snapshot = await db
      .collection("warehouseUnits")
      .orderBy("receivedAt", "desc")
      .get();

    let units = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    const { search, status } = req.query;

    if (search) {
      const searchText = search.trim().toLowerCase();

      units = units.filter((unit) =>
        [
          unit.barcode,
          unit.itemCode,
          unit.itemName,
          unit.receiptNumber,
          unit.supplierName,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(searchText)
          )
      );
    }

    if (status && status !== "all") {
      units = units.filter(
        (unit) => unit.status === status
      );
    }

    return res.status(200).json({
      success: true,
      total: units.length,
      units,
    });
  } catch (error) {
    console.error("Warehouse barcode retrieval error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load warehouse barcode records.",
    });
  }
});

export default router;
