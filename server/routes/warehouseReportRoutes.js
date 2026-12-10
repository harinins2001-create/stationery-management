
import express from "express";
import { db } from "../firebaseAdmin.js";
import {
  verifyToken,
  requireWarehouseAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(verifyToken, requireWarehouseAdmin);

const toDateString = (value) => {
  if (!value) return "";

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  if (value?.toDate) {
    return value.toDate().toISOString().slice(0, 10);
  }

  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  return "";
};

// GET: Generate warehouse stock report for a selected date range.
router.get("/", async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "Start date and end date are required.",
      });
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(endDate) ||
      startDate > endDate
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid date range.",
      });
    }

    const [itemsSnapshot, receiptsSnapshot, issuesSnapshot] =
      await Promise.all([
        db.collection("warehouseItems").get(),
        db.collection("warehouseReceipts").get(),
        db.collection("warehouseIssues").get(),
      ]);

    const receipts = receiptsSnapshot.docs.map((doc) => doc.data());
    const issues = issuesSnapshot.docs.map((doc) => doc.data());

    const report = itemsSnapshot.docs
      .map((doc) => {
        const item = doc.data();

        if (item.isDeleted === true) {
          return null;
        }

        const itemReceipts = receipts.filter(
          (receipt) => receipt.itemId === doc.id
        );

        const itemIssues = issues.filter(
          (issue) => issue.itemId === doc.id
        );

        const openingStock = Number(item.openingStock || 0) +
          itemReceipts.reduce((total, receipt) => {
            const date = toDateString(receipt.receiptDate);

            return date && date < startDate
              ? total + Number(receipt.quantity || 0)
              : total;
          }, 0) -
          itemIssues.reduce((total, issue) => {
            const date = toDateString(issue.issueDate);

            return date && date < startDate
              ? total + Number(issue.quantity || 0)
              : total;
          }, 0);

        const stockReceived = itemReceipts.reduce(
          (total, receipt) => {
            const date = toDateString(receipt.receiptDate);

            return date >= startDate && date <= endDate
              ? total + Number(receipt.quantity || 0)
              : total;
          },
          0
        );

        const stockIssued = itemIssues.reduce(
          (total, issue) => {
            const date = toDateString(issue.issueDate);

            return date >= startDate && date <= endDate
              ? total + Number(issue.quantity || 0)
              : total;
          },
          0
        );

        return {
          itemId: doc.id,
          itemCode: item.itemCode || "",
          itemName: item.name || "",
          openingStock,
          stockReceived,
          stockIssued,
          closingStock: openingStock + stockReceived - stockIssued,
        };
      })
      .filter(Boolean)
      .sort((a, b) =>
        String(a.itemCode).localeCompare(String(b.itemCode))
      );

    return res.status(200).json({
      success: true,
      startDate,
      endDate,
      totalItems: report.length,
      report,
    });
  } catch (error) {
    console.error("Warehouse report error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate warehouse stock report.",
    });
  }
});

export default router;
