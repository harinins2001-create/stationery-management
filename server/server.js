
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { db } from "./firebaseAdmin.js";

import {
  verifyToken,
  requireAdmin,
  requireReceiptingAdmin,
} from "./middleware/authMiddleware.js";

import itemRoutes from "./routes/itemRoutes.js";
import supplierRoutes from "./routes/supplierRoutes.js";
import purchaseOrderRoutes from "./routes/purchaseOrderRoutes.js";
import goodsReceivingRoutes from "./routes/goodsReceivingRoutes.js";
import stockRegisterRoutes from "./routes/stockRegisterRoutes.js";
import stockIssuingRoutes from "./routes/stockIssuingRoutes.js";
import reorderRoutes from "./routes/reorderRoutes.js";
import departmentRoutes from "./routes/departmentRoutes.js";
import departmentRequestRoutes from "./routes/departmentRequestRoutes.js";
import warehouseItemRoutes from "./routes/warehouseItemRoutes.js";
import warehouseSupplierRoutes from "./routes/warehouseSupplierRoutes.js";
import warehouseReceivingRoutes from "./routes/warehouseReceivingRoutes.js";
import warehouseOutletRoutes from "./routes/warehouseOutletRoutes.js";
import warehouseIssuingRoutes from "./routes/warehouseIssuingRoutes.js";
import warehouseBarcodeRoutes from "./routes/warehouseBarcodeRoutes.js";
import warehouseReportRoutes from "./routes/warehouseReportRoutes.js";
import userManagementRoutes from "./routes/userManagementRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5174",
  })
);

app.use(express.json());

// Existing management modules: administrator access only
app.use("/api/items", verifyToken, requireAdmin, itemRoutes);
app.use("/api/suppliers", verifyToken, requireAdmin, supplierRoutes);
app.use("/api/purchase-orders", verifyToken, requireAdmin, purchaseOrderRoutes);
app.use("/api/goods-receiving", verifyToken, requireAdmin, goodsReceivingRoutes);
app.use("/api/stock-register", verifyToken, requireAdmin, stockRegisterRoutes);
app.use("/api/stock-issuing", verifyToken, requireAdmin, stockIssuingRoutes);
app.use("/api/reorder", verifyToken, requireAdmin, reorderRoutes);
app.use("/api/department-requests", departmentRequestRoutes);

// Department account management: administrator only
app.use("/api/departments", departmentRoutes);

// User management: Super Admin only
app.use("/api/users", userManagementRoutes);

// Warehouse management: warehouse admin and super admin access
app.use("/api/warehouse/items", warehouseItemRoutes);
app.use("/api/warehouse/suppliers", warehouseSupplierRoutes);
app.use("/api/warehouse/receiving", warehouseReceivingRoutes);
app.use("/api/warehouse/outlets", warehouseOutletRoutes);
app.use("/api/warehouse/issuing", warehouseIssuingRoutes);
app.use("/api/warehouse/barcodes", warehouseBarcodeRoutes);
app.use("/api/warehouse/reports", warehouseReportRoutes);

//Receipting Management
app.use(
  "/api/customers",
  verifyToken,
  requireReceiptingAdmin,
  customerRoutes
);
app.use(
  "/api/invoices",
  verifyToken,
  requireReceiptingAdmin,
  invoiceRoutes
);

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Stationery Management API is running!",
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "OK",
  });
});

app.get("/api/firebase-test", async (req, res) => {
  try {
    await db.collection("items").limit(1).get();

    res.json({
      success: true,
      message: "Firebase Firestore connected successfully!",
    });
  } catch (error) {
    console.error("Firestore test failed:", error);

    res.status(500).json({
      success: false,
      message: "Firebase connection failed",
    });
  }
});

app.get("/api/protected", verifyToken, (req, res) => {
  res.json({
    success: true,
    message: "You are successfully authenticated!",
    uid: req.user.uid,
    role: req.user.role,
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
