
import { db } from "../firebaseAdmin.js";

async function backfillStockTransactions() {
  try {
    console.log("Starting stock transaction history recovery...");

    const receiptsSnapshot = await db
      .collection("goodsReceipts")
      .get();

    if (receiptsSnapshot.empty) {
      console.log("No goods receipts found.");
      return;
    }

    let batch = db.batch();
    let batchCount = 0;
    let totalCreated = 0;

    for (const receiptDoc of receiptsSnapshot.docs) {
      const receipt = receiptDoc.data();

      if (!Array.isArray(receipt.items)) {
        continue;
      }

      for (const item of receipt.items) {
        const quantity = Number(item.quantityReceived);

        if (
          !item.itemId ||
          !Number.isFinite(quantity) ||
          quantity <= 0
        ) {
          console.log(
            `Skipping invalid item in receipt ${receiptDoc.id}`
          );
          continue;
        }

        // Deterministic ID prevents duplicate records
        const transactionId =
          `${receiptDoc.id}__${item.itemId}`;

        const transactionRef = db
          .collection("stockTransactions")
          .doc(transactionId);

        batch.set(
          transactionRef,
          {
            itemId: item.itemId,
            itemName: item.itemName,
            unit: item.unit || "",

            transactionType: "IN",
            transactionDate: receipt.receiptDate,
            quantity,

            referenceType: "Goods Receipt",
            referenceId: receiptDoc.id,
            referenceNumber:
              receipt.purchaseOrderNumber || receiptDoc.id,

            purchaseOrderId: receipt.purchaseOrderId || "",
            purchaseOrderNumber:
              receipt.purchaseOrderNumber || "",
            supplierName: receipt.supplierName || "",

            createdAt: receipt.createdAt || null,
            createdBy: receipt.createdBy || "Historical Recovery",
          },
          { merge: true }
        );

        batchCount++;
        totalCreated++;

        // Firestore batch limit is 500 writes
        if (batchCount === 450) {
          await batch.commit();
          console.log(`${totalCreated} records processed...`);

          batch = db.batch();
          batchCount = 0;
        }
      }
    }

    if (batchCount > 0) {
      await batch.commit();
    }

    console.log(
      `Recovery completed. ${totalCreated} transaction records processed.`
    );
  } catch (error) {
    console.error("Stock transaction recovery failed:", error);
    process.exitCode = 1;
  }
}

backfillStockTransactions();
