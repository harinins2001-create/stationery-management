
import express from "express";
import { db } from "../firebaseAdmin.js";
import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

// VALIDATE SUPPLIER AND ORDER ITEMS
const getValidatedOrderDetails = async (
  supplierId,
  orderItems,
  transaction,
) => {
  // Check required fields
  if (
    !supplierId ||
    !Array.isArray(orderItems) ||
    orderItems.length === 0
  ) {
    throw new Error(
      "Please select a supplier and add at least one item.",
    );
  }

  // Validate supplier
  const supplierRef = db.collection("suppliers").doc(supplierId);
  const supplierSnapshot = await transaction.get(supplierRef);

  if (
    !supplierSnapshot.exists ||
    supplierSnapshot.data().isDeleted === true ||
    supplierSnapshot.data().isActive !== true
  ) {
    throw new Error(
      "The selected supplier does not exist or is inactive.",
    );
  }

  const supplier = supplierSnapshot.data();

  const seenItemIds = new Set();
  const validatedItems = [];

  // Validate each item
  for (const line of orderItems) {
    const { itemId, quantity, unitPrice } = line;

    if (
      typeof itemId !== "string" ||
      !itemId.trim() ||
      seenItemIds.has(itemId)
    ) {
      throw new Error(
        "Each order item must be valid and appear only once.",
      );
    }

    seenItemIds.add(itemId);

    const qty = Number(quantity);
    const price = Number(unitPrice);

    if (
      !Number.isFinite(qty) ||
      qty <= 0 ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      throw new Error(
        "Item quantities must be positive and prices cannot be negative.",
      );
    }

    // Check item in Firestore
    const itemRef = db.collection("items").doc(itemId);
    const itemSnapshot = await transaction.get(itemRef);

    const itemData = itemSnapshot.exists
      ? itemSnapshot.data()
      : null;

    console.log("PURCHASE ORDER ITEM CHECK:", {
      requestedItemId: itemId,
      documentExists: itemSnapshot.exists,
      itemName: itemData?.name,
      isActive: itemData?.isActive,
      isDeleted: itemData?.isDeleted,
    });

    if (
      !itemSnapshot.exists ||
      itemData.isDeleted === true ||
      itemData.isActive !== true
    ) {
      throw new Error(
        "One of the selected items does not exist or is inactive.",
      );
    }

    validatedItems.push({
      itemId,
      itemName: itemData.name,
      unit: itemData.unit,
      quantity: qty,
      unitPrice: price,
      lineTotal: Number((qty * price).toFixed(2)),
    });
  }

  // Calculate total amount
  const totalAmount = Number(
    validatedItems
      .reduce((total, item) => total + item.lineTotal, 0)
      .toFixed(2),
  );

  return {
    supplierId,
    supplierName: supplier.supplierName,
    items: validatedItems,
    totalAmount,
  };
};

// VALIDATE ORDER DATES
const validateOrderDates = (
  orderDate,
  expectedDeliveryDate,
) => {
  if (!orderDate || Number.isNaN(Date.parse(orderDate))) {
    throw new Error("A valid order date is required.");
  }

  if (
    expectedDeliveryDate &&
    Number.isNaN(Date.parse(expectedDeliveryDate))
  ) {
    throw new Error(
      "Expected delivery date must be a valid date.",
    );
  }

  if (
    expectedDeliveryDate &&
    new Date(expectedDeliveryDate) < new Date(orderDate)
  ) {
    throw new Error(
      "Expected delivery date cannot be earlier than the order date.",
    );
  }
};

// GET ALL PURCHASE ORDERS
router.get("/", verifyToken, async (req, res) => {
  try {
    const snapshot = await db
      .collection("purchaseOrders")
      .orderBy("createdAt", "desc")
      .get();

    const purchaseOrders = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    res.status(200).json(purchaseOrders);
  } catch (error) {
    console.error("Error fetching purchase orders:", error);

    res.status(500).json({
      message: "Failed to fetch purchase orders.",
    });
  }
});

// GET ONE PURCHASE ORDER
router.get("/:id", verifyToken, async (req, res) => {
  try {
    const doc = await db
      .collection("purchaseOrders")
      .doc(req.params.id)
      .get();

    if (!doc.exists) {
      return res.status(404).json({
        message: "Purchase order not found.",
      });
    }

    res.status(200).json({
      id: doc.id,
      ...doc.data(),
    });
  } catch (error) {
    console.error("Error fetching purchase order:", error);

    res.status(500).json({
      message: "Failed to fetch purchase order.",
    });
  }
});

// CREATE PURCHASE ORDER
router.post("/", verifyToken, async (req, res) => {
  try {
    const {
      supplierId,
      orderDate,
      expectedDeliveryDate = "",
      orderItems,
      remarks = "",
    } = req.body;

    // Validate dates
    validateOrderDates(orderDate, expectedDeliveryDate);

    const orderRef = db.collection("purchaseOrders").doc();

    const result = await db.runTransaction(async (transaction) => {
      const details = await getValidatedOrderDetails(
        supplierId,
        orderItems,
        transaction,
      );

      const orderNumber = `PO-${Date.now()}-${orderRef.id
        .slice(0, 5)
        .toUpperCase()}`;

      const purchaseOrder = {
        orderNumber,
        ...details,
        orderDate,
        expectedDeliveryDate,
        remarks: String(remarks).trim(),
        status: "Draft",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      transaction.set(orderRef, purchaseOrder);

      return {
        id: orderRef.id,
        ...purchaseOrder,
      };
    });

    res.status(201).json({
      message: "Purchase order created successfully.",
      purchaseOrder: result,
    });
  } catch (error) {
    console.error("Error creating purchase order:", error);

    res.status(400).json({
      message: error.message,
    });
  }
});

// UPDATE A DRAFT PURCHASE ORDER
router.put("/:id", verifyToken, async (req, res) => {
  try {
    const {
      supplierId,
      orderDate,
      expectedDeliveryDate = "",
      orderItems,
      remarks = "",
    } = req.body;

    // Validate dates
    validateOrderDates(orderDate, expectedDeliveryDate);

    const orderRef = db
      .collection("purchaseOrders")
      .doc(req.params.id);

    const result = await db.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);

      if (!orderSnapshot.exists) {
        throw new Error("Purchase order not found.");
      }

      if (orderSnapshot.data().status !== "Draft") {
        throw new Error(
          "Only Draft purchase orders can be edited.",
        );
      }

      const details = await getValidatedOrderDetails(
        supplierId,
        orderItems,
        transaction,
      );

      const updatedData = {
        ...details,
        orderDate,
        expectedDeliveryDate,
        remarks: String(remarks).trim(),
        updatedAt: new Date(),
      };

      transaction.update(orderRef, updatedData);

      return {
        id: orderRef.id,
        ...orderSnapshot.data(),
        ...updatedData,
      };
    });

    res.status(200).json({
      message: "Purchase order updated successfully.",
      purchaseOrder: result,
    });
  } catch (error) {
    console.error("Error updating purchase order:", error);

    res.status(400).json({
      message: error.message,
    });
  }
});

// UPDATE PURCHASE ORDER STATUS
router.patch("/:id/status", verifyToken, async (req, res) => {
  try {
    const { status } = req.body;

    const allowedTransitions = {
      Draft: ["Pending", "Cancelled"],
      Pending: ["Cancelled"],
      Cancelled: [],
    };

    const orderRef = db
      .collection("purchaseOrders")
      .doc(req.params.id);

    const updatedOrder = await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(orderRef);

      if (!snapshot.exists) {
        throw new Error("Purchase order not found.");
      }

      const currentStatus = snapshot.data().status;
      const allowed = allowedTransitions[currentStatus] || [];

      if (!allowed.includes(status)) {
        throw new Error(
          `Cannot change purchase order status from ${currentStatus} to ${status}.`,
        );
      }

      transaction.update(orderRef, {
        status,
        updatedAt: new Date(),
      });

      return {
        id: snapshot.id,
        ...snapshot.data(),
        status,
      };
    });

    res.status(200).json({
      message: "Purchase order status updated successfully.",
      purchaseOrder: updatedOrder,
    });
  } catch (error) {
    console.error("Error updating purchase order status:", error);

    res.status(400).json({
      message: error.message,
    });
  }
});

export default router;
