
import express from "express";
import { db } from "../firebaseAdmin.js";
import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

// GET all items that need reordering
router.get("/", verifyToken, async (req, res) => {
  try {
    const snapshot = await db.collection("items").get();

    const reorderItems = snapshot.docs
      .map((doc) => {
        const item = doc.data();

        const openingStock = Number(item.openingStock || 0);
        const receivedIn = Number(item.receivedIn || 0);
        const issuedOut = Number(item.issuedOut || 0);

        const currentBalance =
          openingStock + receivedIn - issuedOut;

        const reorderLevel =
          item.reorderLevel === null ||
          item.reorderLevel === undefined ||
          item.reorderLevel === ""
            ? null
            : Number(item.reorderLevel);

        return {
          id: doc.id,
          name: item.name,
          unit: item.unit,
          currentBalance,
          reorderLevel,
          isActive: item.isActive !== false,
          isDeleted: item.isDeleted === true,
          shortage:
            reorderLevel !== null
              ? Math.max(0, reorderLevel - currentBalance)
              : 0,
          status:
            reorderLevel === null
              ? "Not Set"
              : currentBalance <= reorderLevel
                ? "Reorder Required"
                : "Sufficient",
        };
      })
      .filter(
        (item) =>
          !item.isDeleted &&
          item.isActive &&
          item.reorderLevel !== null &&
          item.currentBalance <= item.reorderLevel
      )
      .sort((a, b) => a.currentBalance - b.currentBalance);

    return res.status(200).json({
      success: true,
      totalReorderItems: reorderItems.length,
      items: reorderItems,
    });
  } catch (error) {
    console.error("Reorder management error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load reorder items",
    });
  }
});

export default router;
