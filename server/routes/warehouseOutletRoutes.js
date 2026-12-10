import express from "express";
import { db } from "../firebaseAdmin.js";
import {
  verifyToken,
  requireWarehouseAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(verifyToken, requireWarehouseAdmin);

const outlets = [
  ["Shop 001", "Bambalapitiya"],
  ["Shop 002", "Ratnapura"],
  ["Shop 003", "Gampaha"],
  ["Shop 004", "N/A"],
  ["Shop 005", "N/A"],
  ["Shop 006", "Maharagama"],
  ["Shop 007", "Galle - 01"],
  ["Shop 008", "Nugegoda - 01"],
  ["Shop 009", "Green Gall Face"],
  ["Shop 010", "Horana"],
  ["Shop 011", "Jaffna - 01"],
  ["Shop 012", "Matara - 01"],
  ["Shop 013", "Galle 02"],
  ["Shop 014", "Nugegoda 02"],
  ["Shop 015", "Matara 02"],
  ["Shop 016", "Negombo 1"],
  ["Shop 017", "Kurunegala 1"],
  ["Shop 018", "Kurunegala 2"],
  ["Shop 019", "Eheliyagoda"],
  ["Shop 020", "Katunayaka 2"],
  ["Shop 021", "Jaffna 2"],
  ["Shop 022", "Wattala"],
  ["Shop 023", "Gampola"],
  ["Shop 024", "Galle 3"],
  ["Shop 025", "Malabe"],
  ["Shop 026", "Kandy"],
  ["Shop 027", "Maharagama 2"],
  ["Shop 028", "Matale"],
  ["Shop 029", "Jaffna 3"],
  ["Shop 030", "Kurunegala 3"],
  ["Shop 031", "Gothatuwa"],
  ["Shop 032", "Mount Lavinia"],
  ["Shop 033", "N/A"],
  ["Shop 034", "N/A"],
  ["Shop 035", "Kandy 2"],
  ["Shop 036", "Kaththankudy"],
  ["Shop 037", "Puttalam"],
  ["Shop 038", "N/A"],
  ["Shop 039", "N/A"],
  ["Shop 040", "N/A"],
];

router.get("/", async (req, res) => {
  try {
    const collection = db.collection("warehouseOutlets");
    const snapshot = await collection.get();

    if (snapshot.empty) {
      const batch = db.batch();

      outlets.forEach(([outletCode, shopName]) => {
        const ref = collection.doc(outletCode.replace(/\s/g, ""));
        batch.set(ref, {
          outletCode,
          shopName,
          isActive: true,
          createdAt: new Date(),
        });
      });

      await batch.commit();
    }

    const updatedSnapshot = await collection
      .where("isActive", "==", true)
      .get();

    const result = updatedSnapshot.docs
      .map((doc) => doc.data())
      .sort((a, b) => a.outletCode.localeCompare(b.outletCode));

    res.json({ success: true, outlets: result });
  } catch (error) {
    console.error("Warehouse outlets error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load outlets",
    });
  }
});

export default router;
