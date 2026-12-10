
import express from "express";
import { db } from "../firebaseAdmin.js";
import {
  verifyToken,
  requireWarehouseAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(verifyToken, requireWarehouseAdmin);

const validateItem = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || data.itemCode !== undefined) {
    if (typeof data.itemCode !== "string" || !data.itemCode.trim()) {
      errors.push("Item code is required");
    }
  }

  if (!isUpdate || data.name !== undefined) {
    if (typeof data.name !== "string" || !data.name.trim()) {
      errors.push("Item name is required");
    }
  }

  if (!isUpdate || data.unit !== undefined) {
    if (typeof data.unit !== "string" || !data.unit.trim()) {
      errors.push("Unit is required");
    }
  }

  if (data.reorderLevel !== undefined) {
    if (
      typeof data.reorderLevel !== "number" ||
      !Number.isFinite(data.reorderLevel) ||
      data.reorderLevel < 0
    ) {
      errors.push("Reorder level must be a non-negative number");
    }
  }

  if (data.openingStock !== undefined) {
    if (
      typeof data.openingStock !== "number" ||
      !Number.isFinite(data.openingStock) ||
      data.openingStock < 0
    ) {
      errors.push("Opening stock must be a non-negative number");
    }
  }

  return errors;
};

// GET: Retrieve warehouse items
router.get("/", async (req, res) => {
  try {
    const snapshot = await db
      .collection("warehouseItems")
      .orderBy("name")
      .get();

    const items = snapshot.docs
      .filter((doc) => doc.data().isDeleted !== true)
      .map((doc) => ({ id: doc.id, ...doc.data() }));

    res.status(200).json({
      success: true,
      count: items.length,
      items,
    });
  } catch (error) {
    console.error("Error fetching warehouse items:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve warehouse items",
    });
  }
});

// POST: Create a warehouse item
router.post("/", async (req, res) => {
  try {
    const {
      itemCode,
      name,
      unit,
      category = "",
      location = "",
      reorderLevel = 0,
      openingStock = 0,
      barcode = "",
    } = req.body;

    const errors = validateItem({
      itemCode,
      name,
      unit,
      reorderLevel,
      openingStock,
    });

    if (errors.length) {
      return res.status(400).json({
        success: false,
        message: errors.join(", "),
      });
    }

    const code = itemCode.trim();
    const trimmedName = name.trim();

    const snapshot = await db.collection("warehouseItems").get();

    const duplicate = snapshot.docs.some((doc) => {
      const item = doc.data();

      return (
        item.isDeleted !== true &&
        (
          (item.itemCode || "").toLowerCase() === code.toLowerCase() ||
          (item.name || "").toLowerCase() === trimmedName.toLowerCase()
        )
      );
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "An item with this code or name already exists",
      });
    }

    // Opening stock becomes the initial current stock.
    const initialStock = openingStock;

    const newItem = {
      itemCode: code,
      name: trimmedName,
      unit: unit.trim(),
      category: String(category).trim(),
      location: String(location).trim(),
      reorderLevel,

      openingStock: initialStock,
      totalStockIn: 0,
      totalStockOut: 0,
      currentStock: initialStock,

      barcode: String(barcode).trim() || code,
      isActive: true,
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const docRef = await db.collection("warehouseItems").add(newItem);

    res.status(201).json({
      success: true,
      message: "Warehouse item created successfully",
      item: { id: docRef.id, ...newItem },
    });
  } catch (error) {
    console.error("Error creating warehouse item:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create warehouse item",
    });
  }
});

// PUT: Update warehouse item details
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const allowedFields = [
      "itemCode",
      "name",
      "unit",
      "category",
      "location",
      "reorderLevel",
      "barcode",
    ];

    // Opening stock and current stock cannot be changed through Edit.
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({
        success: false,
        message: "No valid item details provided",
      });
    }

    const errors = validateItem(updates, true);

    if (errors.length) {
      return res.status(400).json({
        success: false,
        message: errors.join(", "),
      });
    }

    for (const field of [
      "itemCode",
      "name",
      "unit",
      "category",
      "location",
      "barcode",
    ]) {
      if (typeof updates[field] === "string") {
        updates[field] = updates[field].trim();
      }
    }

    const itemRef = db.collection("warehouseItems").doc(id);
    const itemDoc = await itemRef.get();

    if (!itemDoc.exists || itemDoc.data().isDeleted === true) {
      return res.status(404).json({
        success: false,
        message: "Warehouse item not found",
      });
    }

    if (updates.itemCode || updates.name) {
      const snapshot = await db.collection("warehouseItems").get();

      const duplicate = snapshot.docs.some((doc) => {
        if (doc.id === id || doc.data().isDeleted === true) return false;

        const other = doc.data();

        return (
          (updates.itemCode &&
            (other.itemCode || "").toLowerCase() ===
              updates.itemCode.toLowerCase()) ||
          (updates.name &&
            (other.name || "").toLowerCase() ===
              updates.name.toLowerCase())
        );
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Another warehouse item already uses this code or name",
        });
      }
    }

    updates.updatedAt = new Date();
    await itemRef.update(updates);

    const updatedDoc = await itemRef.get();

    res.status(200).json({
      success: true,
      message: "Warehouse item updated successfully",
      item: { id: updatedDoc.id, ...updatedDoc.data() },
    });
  } catch (error) {
    console.error("Error updating warehouse item:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update warehouse item",
    });
  }
});

// PATCH: Activate or deactivate an item
router.patch("/:id/status", async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false",
      });
    }

    const itemRef = db.collection("warehouseItems").doc(req.params.id);
    const itemDoc = await itemRef.get();

    if (!itemDoc.exists || itemDoc.data().isDeleted === true) {
      return res.status(404).json({
        success: false,
        message: "Warehouse item not found",
      });
    }

    await itemRef.update({
      isActive,
      updatedAt: new Date(),
    });

    res.status(200).json({
      success: true,
      message: "Warehouse item status updated",
    });
  } catch (error) {
    console.error("Error changing warehouse item status:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update warehouse item status",
    });
  }
});

// DELETE: Soft-delete an item only when its stock is zero
router.delete("/:id", async (req, res) => {
  try {
    const itemRef = db.collection("warehouseItems").doc(req.params.id);

    const result = await db.runTransaction(async (transaction) => {
      const itemDoc = await transaction.get(itemRef);

      if (!itemDoc.exists || itemDoc.data().isDeleted === true) {
        return { status: 404, message: "Warehouse item not found" };
      }

      if (Number(itemDoc.data().currentStock || 0) !== 0) {
        return {
          status: 409,
          message:
            "Cannot delete an item while its warehouse stock is not zero",
        };
      }

      transaction.update(itemRef, {
        isDeleted: true,
        deletedAt: new Date(),
        updatedAt: new Date(),
      });

      return {
        status: 200,
        message: "Warehouse item deleted successfully",
      };
    });

    res.status(result.status).json({
      success: result.status === 200,
      message: result.message,
    });
  } catch (error) {
    console.error("Error deleting warehouse item:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete warehouse item",
    });
  }
});

export default router;
