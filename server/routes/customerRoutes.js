
import express from "express";
import { db } from "../firebaseAdmin.js";

const router = express.Router();

const customersRef = db.collection("customers");
const counterRef = db.collection("systemCounters").doc("customerCode");

// Convert values to trimmed strings.
const clean = (value) =>
  typeof value === "string" ? value.trim() : "";

// Generate the next customer code safely using a Firestore transaction.
const generateCustomerCode = async () => {
  return db.runTransaction(async (transaction) => {
    const counterDoc = await transaction.get(counterRef);

    let lastNumber = 0;

    if (counterDoc.exists) {
      lastNumber = Number(counterDoc.data().lastNumber) || 0;
    } else {
      // If the counter does not exist yet, check existing customer codes.
      // This preserves the sequence when upgrading an existing database.
      const customersSnapshot = await transaction.get(customersRef);

      customersSnapshot.docs.forEach((doc) => {
        const code = clean(doc.data().customerCode);
        const match = code.match(/^CUS(\d+)$/i);

        if (match) {
          lastNumber = Math.max(lastNumber, Number(match[1]));
        }
      });
    }

    const nextNumber = lastNumber + 1;
    const customerCode = `CUS${String(nextNumber).padStart(3, "0")}`;

    transaction.set(counterRef, {
      lastNumber: nextNumber,
      updatedAt: new Date(),
    });

    return customerCode;
  });
};

// Fields accepted from the Customer Management form.
const getCustomerFields = (data) => ({
  customerName: clean(data.customerName),
  shopCode: clean(data.shopCode),
  shopName: clean(data.shopName),
  contactPerson: clean(data.contactPerson),
  contactNumber: clean(data.contactNumber),
  email: clean(data.email),
  vatRegistrationNo: clean(data.vatRegistrationNo),
  tinNumber: clean(data.tinNumber),
  address: clean(data.address),
  isActive: data.isActive !== false,
});

// GET: Retrieve all customers.
router.get("/", async (req, res) => {
  try {
    const snapshot = await customersRef.orderBy("customerName").get();

    const customers = snapshot.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      .filter((customer) => !customer.isDeleted);

    res.json({
      success: true,
      count: customers.length,
      customers,
    });
  } catch (error) {
    console.error("Get customers error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve customers.",
    });
  }
});

// GET: Retrieve one customer.
router.get("/:id", async (req, res) => {
  try {
    const doc = await customersRef.doc(req.params.id).get();

    if (!doc.exists || doc.data().isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Customer not found.",
      });
    }

    res.json({
      success: true,
      customer: {
        id: doc.id,
        ...doc.data(),
      },
    });
  } catch (error) {
    console.error("Get customer error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve customer.",
    });
  }
});

// POST: Create a customer with an automatically generated code.
router.post("/", async (req, res) => {
  try {
    const customerCode = await generateCustomerCode();

    const customer = {
      ...getCustomerFields(req.body),
      customerCode,
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const docRef = await customersRef.add(customer);

    res.status(201).json({
      success: true,
      message: "Customer created successfully.",
      customer: {
        id: docRef.id,
        ...customer,
      },
    });
  } catch (error) {
    console.error("Create customer error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create customer.",
    });
  }
});

// PUT: Update a customer.
// The existing customer code is preserved and cannot be changed here.
router.put("/:id", async (req, res) => {
  try {
    const docRef = customersRef.doc(req.params.id);
    const existingDoc = await docRef.get();

    if (!existingDoc.exists || existingDoc.data().isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Customer not found.",
      });
    }

    const updatedCustomer = {
      ...getCustomerFields(req.body),
      updatedAt: new Date(),
    };

    await docRef.update(updatedCustomer);

    res.json({
      success: true,
      message: "Customer updated successfully.",
      customer: {
        id: req.params.id,
        ...existingDoc.data(),
        ...updatedCustomer,
      },
    });
  } catch (error) {
    console.error("Update customer error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update customer.",
    });
  }
});

// PATCH: Activate or deactivate a customer.
router.patch("/:id/status", async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "A valid active status is required.",
      });
    }

    const docRef = customersRef.doc(req.params.id);
    const doc = await docRef.get();

    if (!doc.exists || doc.data().isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Customer not found.",
      });
    }

    await docRef.update({
      isActive,
      updatedAt: new Date(),
    });

    res.json({
      success: true,
      message: "Customer status updated successfully.",
    });
  } catch (error) {
    console.error("Update customer status error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update customer status.",
    });
  }
});

// DELETE: Soft-delete a customer to preserve historical records.
router.delete("/:id", async (req, res) => {
  try {
    const docRef = customersRef.doc(req.params.id);
    const doc = await docRef.get();

    if (!doc.exists || doc.data().isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Customer not found.",
      });
    }

    await docRef.update({
      isDeleted: true,
      isActive: false,
      updatedAt: new Date(),
    });

    res.json({
      success: true,
      message: "Customer deleted successfully.",
    });
  } catch (error) {
    console.error("Delete customer error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete customer.",
    });
  }
});

export default router;
