
import express from "express";
import { db } from "../firebaseAdmin.js";
import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

// GET STOCK REGISTER
router.get("/", verifyToken, async (req, res) => {
  try {
    // Retrieve all stock transactions
    const transactionSnapshot = await db
      .collection("stockTransactions")
      .orderBy("transactionDate", "desc")
      .get();

    const transactions = transactionSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    // Retrieve inventory items
    const itemSnapshot = await db
      .collection("items")
      .get();

    const items = itemSnapshot.docs
      .map((doc) => {
        const item = doc.data();

        const openingStock = Number(item.openingStock || 0);
        const receivedIn = Number(item.receivedIn || 0);
        const issuedOut = Number(item.issuedOut || 0);

        return {
          id: doc.id,
          name: item.name,
          unit: item.unit,
          openingStock,
          receivedIn,
          issuedOut,
          balance: openingStock + receivedIn - issuedOut,
          reorderLevel: item.reorderLevel ?? null,
          isActive: item.isActive,
        };
      })
      .filter((item) => {
        const originalItem = itemSnapshot.docs.find(
          (doc) => doc.id === item.id
        );

        return originalItem?.data().isDeleted !== true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    return res.status(200).json({
      success: true,
      transactions,
      items,
      summary: {
        totalItems: items.length,
        totalTransactions: transactions.length,
      },
    });
  } catch (error) {
    console.error("Get stock register error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve stock register",
    });
  }
});

// GET STOCK TRANSACTIONS FOR ONE ITEM
router.get("/item/:itemId", verifyToken, async (req, res) => {
  try {
    const { itemId } = req.params;

    const itemRef = db.collection("items").doc(itemId);
    const itemDoc = await itemRef.get();

    if (!itemDoc.exists || itemDoc.data().isDeleted === true) {
      return res.status(404).json({
        success: false,
        message: "Inventory item not found",
      });
    }

    const snapshot = await db
      .collection("stockTransactions")
      .where("itemId", "==", itemId)
      .get();

    const transactions = snapshot.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      .sort((a, b) =>
        String(b.transactionDate).localeCompare(
          String(a.transactionDate)
        )
      );

    const item = itemDoc.data();

    const openingStock = Number(item.openingStock || 0);
    const receivedIn = Number(item.receivedIn || 0);
    const issuedOut = Number(item.issuedOut || 0);

    return res.status(200).json({
      success: true,
      item: {
        id: itemDoc.id,
        name: item.name,
        unit: item.unit,
        openingStock,
        receivedIn,
        issuedOut,
        balance: openingStock + receivedIn - issuedOut,
      },
      transactions,
    });
  } catch (error) {
    console.error("Get item stock transactions error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve item stock transactions",
    });
  }
});

export default router;
