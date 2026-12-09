
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FieldValue } from "firebase-admin/firestore";

import { db } from "./firebaseAdmin.js";

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);

const dataPath = path.join(
  currentDirectory,
  "data",
  "initial-data.json"
);

async function seedInitialData() {
  try {
    const rawData = fs.readFileSync(dataPath, "utf8");
    const data = JSON.parse(rawData);

    const records = [];

    // Prepare stationery item records.
    for (const item of data.items) {
      const documentId = `legacy-item-${String(item.legacyNo).padStart(3, "0")}`;

      records.push({
        collection: "items",
        documentId,
        data: {
          itemCode: documentId,
          name: item.name,
          unit: item.unit,
          openingStock: item.openingStock,
          receivedIn: item.receivedIn,
          issuedOut: item.issuedOut,
          currentBalance:
            item.openingStock + item.receivedIn - item.issuedOut,
          reorderLevel: item.reorderLevel,
          status: item.status,
          active: true,
          source: "Excel import",
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
      });
    }

    // Prepare historical purchase records.
    for (const order of data.legacyPurchaseLines) {
      const documentId = `legacy-order-line-${order.legacyRow}`;

      records.push({
        collection: "legacyPurchaseLines",
        documentId,
        data: {
          ...order,
          source: "Excel import",
          recordType: "historical",
          createdAt: FieldValue.serverTimestamp(),
        },
      });
    }

    // Check existing records to avoid duplicate imports.
    const existingSnapshots = await Promise.all(
      records.map((record) =>
        db.collection(record.collection).doc(record.documentId).get()
      )
    );

    const batch = db.batch();
    let addedCount = 0;
    let skippedCount = 0;

    records.forEach((record, index) => {
      if (existingSnapshots[index].exists) {
        skippedCount++;
        return;
      }

      const ref = db
        .collection(record.collection)
        .doc(record.documentId);

      batch.set(ref, record.data);
      addedCount++;
    });

    if (addedCount > 0) {
      await batch.commit();
    }

    await db.collection("systemMetadata").doc("initialExcelImport").set(
      {
        completed: true,
        sourceFiles: data.sourceFiles,
        itemRecords: data.items.length,
        historicalPurchaseLines: data.legacyPurchaseLines.length,
        addedCount,
        skippedCount,
        completedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    console.log("--------------------------------");
    console.log("Initial Excel import completed!");
    console.log("New records:", addedCount);
    console.log("Existing records skipped:", skippedCount);
    console.log("--------------------------------");

  } catch (error) {
    console.error("Initial import failed:", error);
    process.exitCode = 1;
  }
}

seedInitialData();
