
import express from "express";
import { db } from "../firebaseAdmin.js";

const router = express.Router();

const invoicesRef = db.collection("invoices");
const countersRef = db.collection("invoiceCounters");

const clean = (value) =>
  typeof value === "string" ? value.trim() : "";

const getCurrentInvoicePrefix = () => {
  const now = new Date();

  const year = String(now.getFullYear()).slice(-2);
  const month = now
    .toLocaleString("en-US", { month: "short" })
    .toUpperCase();

  return {
    year,
    month,
    counterId: `${year}${month}`,
    prefix: `${year}${month}_HO`,
  };
};

// GET: Retrieve all invoices.
router.get("/", async (req, res) => {
  try {
    const snapshot = await invoicesRef
      .orderBy("createdAt", "desc")
      .get();

    const invoices = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    res.json({
      success: true,
      count: invoices.length,
      invoices,
    });
  } catch (error) {
    console.error("Get invoices error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve invoices.",
    });
  }
});

// GET: Retrieve one invoice.
router.get("/:id", async (req, res) => {
  try {
    const doc = await invoicesRef.doc(req.params.id).get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    res.json({
      success: true,
      invoice: {
        id: doc.id,
        ...doc.data(),
      },
    });
  } catch (error) {
    console.error("Get invoice error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve invoice.",
    });
  }
});

// POST: Create an invoice with an automatically generated number.
router.post("/", async (req, res) => {
  try {
    const data = req.body;

    const {
      counterId,
      prefix,
    } = getCurrentInvoicePrefix();

    const counterRef = countersRef.doc(counterId);
    const invoiceRef = invoicesRef.doc();

    const invoice = await db.runTransaction(async (transaction) => {
      const counterDoc = await transaction.get(counterRef);

      const lastNumber = counterDoc.exists
        ? Number(counterDoc.data().lastNumber) || 0
        : 0;

      const nextNumber = lastNumber + 1;

      const invoiceNumber =
        `${prefix}_${String(nextNumber).padStart(3, "0")}`;

      const newInvoice = {
        ...data,
        invoiceNumber,
        invoiceYearMonth: counterId,
        invoiceSequence: nextNumber,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: req.user?.uid || null,
      };

      transaction.set(counterRef, {
        lastNumber: nextNumber,
        updatedAt: new Date(),
      });

      transaction.set(invoiceRef, newInvoice);

      return {
        id: invoiceRef.id,
        ...newInvoice,
      };
    });

    res.status(201).json({
      success: true,
      message: "Invoice created successfully.",
      invoice,
    });
  } catch (error) {
    console.error("Create invoice error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create invoice.",
    });
  }
});

// PUT: Update an existing invoice.
// The generated invoice number cannot be changed.
router.put("/:id", async (req, res) => {
  try {
    const invoiceRef = invoicesRef.doc(req.params.id);
    const existingDoc = await invoiceRef.get();

    if (!existingDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    const data = { ...req.body };

    delete data.invoiceNumber;
    delete data.invoiceYearMonth;
    delete data.invoiceSequence;
    delete data.createdAt;
    delete data.createdBy;

    const updatedData = {
      ...data,
      updatedAt: new Date(),
    };

    await invoiceRef.update(updatedData);

    res.json({
      success: true,
      message: "Invoice updated successfully.",
      invoice: {
        id: req.params.id,
        ...existingDoc.data(),
        ...updatedData,
      },
    });
  } catch (error) {
    console.error("Update invoice error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update invoice.",
    });
  }
});

// DELETE: Delete an invoice.
router.delete("/:id", async (req, res) => {
  try {
    const invoiceRef = invoicesRef.doc(req.params.id);
    const doc = await invoiceRef.get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    // Soft delete to preserve invoice history.
    await invoiceRef.update({
      isDeleted: true,
      updatedAt: new Date(),
    });

    res.json({
      success: true,
      message: "Invoice deleted successfully.",
    });
  } catch (error) {
    console.error("Delete invoice error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete invoice.",
    });
  }
});

export default router;
