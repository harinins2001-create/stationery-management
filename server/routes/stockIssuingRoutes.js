
import express from "express";
import { db } from "../firebaseAdmin.js";
import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

const isValidDate = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return false;

  const parsed = new Date(`${date}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
};

// GET ALL STOCK ISSUING RECORDS
router.get("/", verifyToken, async (req, res) => {
  try {
    const snapshot = await db
      .collection("stockIssues")
      .orderBy("createdAt", "desc")
      .get();

    const records = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return res.status(200).json({
      success: true,
      records,
    });
  } catch (error) {
    console.error("Get stock issuing records error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve stock issuing records",
    });
  }
});

// GET APPROVED REQUESTS WITH QUANTITIES STILL TO BE ISSUED
// Keep this route BEFORE /:id.
router.get("/pending-requests", verifyToken, async (req, res) => {
  try {
    const snapshot = await db
      .collection("departmentRequests")
      .where("status", "in", ["Approved", "Partially Issued"])
      .get();

    const requests = snapshot.docs
      .map((doc) => {
        const data = doc.data();

        const pendingItems = (data.items || [])
          .map((item) => {
            const approvedQuantity = Number(item.approvedQuantity || 0);
            const issuedQuantity = Number(item.issuedQuantity || 0);
            const remainingQuantity = approvedQuantity - issuedQuantity;

            return {
              itemId: item.itemId,
              itemName: item.itemName,
              unit: item.unit,
              approvedQuantity,
              issuedQuantity,
              remainingQuantity,
            };
          })
          .filter((item) => item.remainingQuantity > 0);

        return {
          id: doc.id,
          departmentId: data.departmentId,
          departmentName: data.departmentName,
          requestedBy: data.requestedBy,
          requesterEmail: data.requesterEmail,
          requiredDate: data.requiredDate,
          purpose: data.purpose || "",
          remarks: data.remarks || "",
          submittedAt: data.submittedAt,
          items: pendingItems,
        };
      })
      .filter((request) => request.items.length > 0)
      .sort((a, b) =>
        String(b.submittedAt || "").localeCompare(
          String(a.submittedAt || "")
        )
      );

    return res.status(200).json({
      success: true,
      requests,
    });
  } catch (error) {
    console.error("Get approved department requests error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve approved department requests",
    });
  }
});

// GET ONE STOCK ISSUING RECORD
router.get("/:id", verifyToken, async (req, res) => {
  try {
    const issueRef = db.collection("stockIssues").doc(req.params.id);
    const issueDoc = await issueRef.get();

    if (!issueDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Stock issuing record not found",
      });
    }

    return res.status(200).json({
      success: true,
      record: {
        id: issueDoc.id,
        ...issueDoc.data(),
      },
    });
  } catch (error) {
    console.error("Get stock issuing record error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve stock issuing record",
    });
  }
});

// ISSUE ITEMS AGAINST AN APPROVED DEPARTMENT REQUEST
router.post("/", verifyToken, async (req, res) => {
  try {
    const { requestId, issueDate, issuedTo, items } = req.body;

    if (
      !requestId ||
      !isValidDate(issueDate) ||
      !issuedTo?.trim() ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "A valid request, issue date, recipient and at least one item are required",
      });
    }

    const itemIds = new Set();

    for (const line of items) {
      const quantity = Number(line.quantity);

      if (
        !line.itemId ||
        !Number.isSafeInteger(quantity) ||
        quantity <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Each item must have a valid ID and positive whole quantity",
        });
      }

      if (itemIds.has(line.itemId)) {
        return res.status(400).json({
          success: false,
          message: "An item cannot appear more than once in one issue",
        });
      }

      itemIds.add(line.itemId);
    }

    const requestRef = db
      .collection("departmentRequests")
      .doc(requestId);

    const issueRef = db.collection("stockIssues").doc();

    const result = await db.runTransaction(async (transaction) => {
      // READ THE DEPARTMENT REQUEST FIRST
      const requestDoc = await transaction.get(requestRef);

      if (!requestDoc.exists) {
        throw new Error("Department request not found");
      }

      const requestData = requestDoc.data();

      if (!["Approved", "Partially Issued"].includes(requestData.status)) {
        throw new Error(
          "Only approved requests with outstanding quantities can be issued"
        );
      }

      const requestItems = requestData.items || [];

      // Validate every submitted line against the approved request.
      const linesToIssue = items.map((line) => {
        const requestItem = requestItems.find(
          (item) => item.itemId === line.itemId
        );

        if (!requestItem) {
          throw new Error(
            "An item in this issue does not belong to the selected request"
          );
        }

        const approvedQuantity = Number(
          requestItem.approvedQuantity || 0
        );
        const issuedQuantity = Number(
          requestItem.issuedQuantity || 0
        );
        const remainingQuantity = approvedQuantity - issuedQuantity;
        const quantity = Number(line.quantity);

        if (quantity > remainingQuantity) {
          throw new Error(
            `Cannot issue ${quantity} of ${requestItem.itemName}. Remaining approved quantity: ${remainingQuantity}`
          );
        }

        return {
          itemId: line.itemId,
          quantity,
          requestItem,
        };
      });

      // READ ALL INVENTORY DOCUMENTS BEFORE ANY WRITES
      const itemRefs = linesToIssue.map((line) =>
        db.collection("items").doc(line.itemId)
      );

      const itemDocs = await Promise.all(
        itemRefs.map((itemRef) => transaction.get(itemRef))
      );

      const updates = [];
      const issueItems = [];

      for (let i = 0; i < itemDocs.length; i++) {
        const itemDoc = itemDocs[i];
        const line = linesToIssue[i];

        if (!itemDoc.exists || itemDoc.data().isDeleted === true) {
          throw new Error(
            `Inventory item ${line.requestItem.itemName} was not found`
          );
        }

        const itemData = itemDoc.data();

        if (itemData.isActive === false) {
          throw new Error(`${itemData.name} is inactive`);
        }

        const openingStock = Number(itemData.openingStock || 0);
        const receivedIn = Number(itemData.receivedIn || 0);
        const issuedOut = Number(itemData.issuedOut || 0);

        if (
          !Number.isFinite(openingStock) ||
          !Number.isFinite(receivedIn) ||
          !Number.isFinite(issuedOut)
        ) {
          throw new Error(
            `Invalid stock information for ${itemData.name}`
          );
        }

        const availableStock =
          openingStock + receivedIn - issuedOut;

        if (line.quantity > availableStock) {
          throw new Error(
            `Insufficient stock for ${itemData.name}. Available: ${availableStock}, Requested: ${line.quantity}`
          );
        }

        const newIssuedOut = issuedOut + line.quantity;
        const balanceAfter =
          openingStock + receivedIn - newIssuedOut;

        updates.push({
          itemRef: itemRefs[i],
          newIssuedOut,
          itemId: itemDoc.id,
          itemName: itemData.name,
          unit: itemData.unit,
          quantity: line.quantity,
          balanceAfter,
        });

        issueItems.push({
          itemId: itemDoc.id,
          itemName: itemData.name,
          unit: itemData.unit,
          quantity: line.quantity,
        });
      }

      const now = new Date().toISOString();

      const issueNumber = `SI-${Date.now()}-${issueRef.id
        .slice(0, 5)
        .toUpperCase()}`;

      // UPDATE INVENTORY AND CREATE STOCK OUT TRANSACTIONS
      for (const update of updates) {
        transaction.update(update.itemRef, {
          issuedOut: update.newIssuedOut,
          updatedAt: now,
        });

        const stockTransactionRef = db
          .collection("stockTransactions")
          .doc();

        transaction.set(stockTransactionRef, {
          itemId: update.itemId,
          itemName: update.itemName,
          unit: update.unit,
          transactionType: "OUT",
          transactionDate: issueDate,
          quantity: update.quantity,
          referenceType: "Department Request",
          referenceId: requestId,
          referenceNumber: issueNumber,
          stockIssueId: issueRef.id,
          issuedTo: issuedTo.trim(),
          department: requestData.departmentName || "",
          purpose: requestData.purpose || "",
          balanceAfter: update.balanceAfter,
          createdAt: now,
          createdBy: req.user.uid,
        });
      }

      // UPDATE ISSUED QUANTITIES IN THE DEPARTMENT REQUEST
      const updatedRequestItems = requestItems.map((requestItem) => {
        const issuedLine = linesToIssue.find(
          (line) => line.itemId === requestItem.itemId
        );

        if (!issuedLine) return requestItem;

        return {
          ...requestItem,
          issuedQuantity:
            Number(requestItem.issuedQuantity || 0) +
            issuedLine.quantity,
        };
      });

      const allFullyIssued = updatedRequestItems.every(
        (item) =>
          Number(item.issuedQuantity || 0) >=
          Number(item.approvedQuantity || 0)
      );

      const newStatus = allFullyIssued
        ? "Issued"
        : "Partially Issued";

      transaction.update(requestRef, {
        items: updatedRequestItems,
        status: newStatus,
        lastIssuedAt: now,
        updatedAt: now,
      });

      // CREATE STOCK ISSUE HISTORY RECORD
      transaction.set(issueRef, {
        issueNumber,
        requestId,
        issueDate,
        issuedTo: issuedTo.trim(),
        department: requestData.departmentName || "",
        departmentId: requestData.departmentId || "",
        purpose: requestData.purpose || "",
        items: issueItems,
        createdAt: now,
        createdBy: req.user.uid,
      });

      return {
        issueId: issueRef.id,
        issueNumber,
        requestStatus: newStatus,
        message: "Stationery issued against the department request successfully",
      };
    });

    return res.status(201).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Create stock issue error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Failed to issue stock",
    });
  }
});

export default router;
