
/**
 * Warehouse opening stock import
 *
 * Run from the server folder:
 * node scripts/importWarehouseItems.js
 *
 * Existing item codes are skipped.
 */

import { db } from "../firebaseAdmin.js";
import { FieldValue } from "firebase-admin/firestore";

const items = [
  { itemCode: "10000039", name: "Black Tea", openingStock: 48 },
  { itemCode: "10000001", name: "Milk Tea Flavored Powder C92", openingStock: 2377 },
  { itemCode: "10000002", name: "Vanilla Flavor Sundae Powder", openingStock: 0 },
  { itemCode: "10000003", name: "Strawberry Flavored Ice Cream Powder", openingStock: 1540 },
  { itemCode: "10000004", name: "Matcha Soft Serve Flavored Powder", openingStock: 1438 },
  { itemCode: "10000005", name: "Chocolate Flavored Ice Cream Powder", openingStock: 1317 },
  { itemCode: "10000006", name: "Aromatic Cocoa Flavored Powder", openingStock: 354 },
  { itemCode: "10000007", name: "Pudding Flavored Powde", openingStock: 406 },
  { itemCode: "10000008", name: "Aiyu Flavored Powder", openingStock: 792 },
  { itemCode: "10000009", name: "Coffee Flavored Powder", openingStock: 760 },
  { itemCode: "10000010", name: "Hefeng Matcha Flavored Powder No.2", openingStock: 420 },
  { itemCode: "10000011", name: "Aromatic Taro Flavored Powder", openingStock: 602 },
  { itemCode: "10000012", name: "Lemon-Flavored Fructose Syrup", openingStock: 670 },
  { itemCode: "10000013", name: "Fructose Flavored Beverage No.2 (Concentrated)", openingStock: 1279 },
  { itemCode: "10000014", name: "Aromatic Brown Sugar Flavored Syrup", openingStock: 403 },
  { itemCode: "10000015", name: "Mango Flavored Beverage (Concentrated) No.2", openingStock: 312 },
  { itemCode: "10000016", name: "Lizhenduo Mango Pulp Jam", openingStock: 176 },
  { itemCode: "10000017", name: "Lizhenduo Blueberry Pulp Jam", openingStock: 228 },
  { itemCode: "10000018", name: "Lizhenduo Strawberry Pulp Jam", openingStock: 152 },
  { itemCode: "10000019", name: "Lizhenduo Passion Fruit Pulp Jam", openingStock: 382 },
  { itemCode: "10000020", name: "Purple Red Grape Juice Beverage (Concentrated)", openingStock: 0 },
  { itemCode: "10000021", name: "Strawberry Flavored Popping Boba", openingStock: 34 },
  { itemCode: "10000022", name: "Mango Flavored Popping Boba", openingStock: 38 },
  { itemCode: "10000023", name: "Blueberry Flavored Popping Boba", openingStock: 14 },
  { itemCode: "10000024", name: "Original Coconut Topping", openingStock: 338 },
  { itemCode: "10000025", name: "BODUO Crushed Biscuits/BODUO", openingStock: 1363 },
  { itemCode: "10000026", name: "Black Tapioca Boba", openingStock: 28 },
  { itemCode: "10000027", name: "Agar Crystal Ball Flavored Beverage", openingStock: 164 },
  { itemCode: "10000028", name: "Ice Cream Cone", openingStock: 9 },
  { itemCode: "10000029", name: "Ice-cream cone wrap", openingStock: 0 },
  { itemCode: "10000030", name: "Matte dual-use sealing film", openingStock: 33 },
  { itemCode: "10000031", name: "Ice Cream Scoop", openingStock: 0 },
  { itemCode: "10000032", name: "Label cashier paper", openingStock: 158 },
  { itemCode: "10000033", name: "80*60 Label cashier paper/80×60", openingStock: 22 },
  { itemCode: "10000042", name: "Jasmine Flavored Green Tea", openingStock: 342 },

  { itemCode: "20000005", name: "90 caliber automatic sealing machine/90", openingStock: 0 },
  { itemCode: "20000006", name: "Shaved Ice Machine", openingStock: 0 },
  { itemCode: "20000007", name: "Integrated water purification system", openingStock: 0 },
  { itemCode: "20000008", name: "Induction cooker for tea", openingStock: 0 },
  { itemCode: "20000009", name: "30L water boiler", openingStock: 0 },
  { itemCode: "20000010", name: "1.8M Refrigerated Main Workstation", openingStock: 0 },
  { itemCode: "20000011", name: "0.6m sink table", openingStock: 0 },
  { itemCode: "20000012", name: "Sink table rack", openingStock: 0 },
  { itemCode: "20000013", name: "1.5M Single Pool Workbench", openingStock: 0 },
  { itemCode: "20000014", name: "1 Stainless Steel Workbench", openingStock: 0 },
  { itemCode: "20000015", name: "24-inch Smart Commercial Display Screen", openingStock: 0 },

  { itemCode: "40000002", name: "Round Insulated Bucket*8L", openingStock: 0 },
  { itemCode: "40000003", name: "Stainless Steel Tea Strainer", openingStock: 0 },
  { itemCode: "40000004", name: "100ml Measuring Cup/100ml", openingStock: 0 },
  { itemCode: "40000005", name: "250ml Measuring Cup/250ml", openingStock: 0 },
  { itemCode: "40000006", name: "2400ml Measuring Cup/2400ml", openingStock: 0 },
  { itemCode: "40000007", name: "5000ml Measuring Cup/5000ml", openingStock: 0 },
  { itemCode: "40000008", name: "Food Pan Lid (1/6 Size)", openingStock: 0 },
  { itemCode: "40000009", name: "Food Pan (1/6 Size)", openingStock: 0 },
  { itemCode: "40000010", name: "Press Pot/", openingStock: 0 },
  { itemCode: "40000011", name: "Coffee Spoon/", openingStock: 0 },
  { itemCode: "40000012", name: "Plastic Square Straw Holder", openingStock: 0 },
  { itemCode: "40000013", name: "30L Storage Box/30L", openingStock: 0 },
  { itemCode: "40000014", name: "Angled Four-Cup Holder Set", openingStock: 0 },
  { itemCode: "40000015", name: "26.5cm Plastic Ice Scraper/26.5cm", openingStock: 0 },
  { itemCode: "40000016", name: "Stainless Steel A4 Table Card Dual Connection", openingStock: 0 },
  { itemCode: "40000017", name: "Stainless Steel Ice Crusher", openingStock: 0 },
  { itemCode: "40000018", name: "Boiling Pot/", openingStock: 0 },
  { itemCode: "40000019", name: "Stainless Steel Stirrer (S)/", openingStock: 0 },
  { itemCode: "40000020", name: "Stainless Steel Stirrer (L)/", openingStock: 0 },
  { itemCode: "40000021", name: "Whisk (12 Inch)/", openingStock: 0 },
  { itemCode: "40000022", name: "30cm Strainer/30cm", openingStock: 0 },
  { itemCode: "40000023", name: "16.5CM Food Clip/16.5cm", openingStock: 0 },
  { itemCode: "40000024", name: "Red Tip Colander", openingStock: 0 },
  { itemCode: "40000025", name: "20-inch PP Cotton Filter Cartridge", openingStock: 0 },
  { itemCode: "40000026", name: "Pearl Pot", openingStock: 0 },
  { itemCode: "40000027", name: "25L Waste Bin/25L", openingStock: 0 },

  { itemCode: "50000001", name: "Mosquito Trap", openingStock: 0 },
  { itemCode: "50000002", name: "T shirtXL", openingStock: 0 },
  { itemCode: "50000003", name: "T shirt2XL", openingStock: 0 },
  { itemCode: "50000004", name: "Apron", openingStock: 0 },
  { itemCode: "50000005", name: "Baseball Cap", openingStock: 0 },

  { itemCode: "30000001", name: "Penguin Toy", openingStock: 0 },
  { itemCode: "30000002", name: "1.5M Ice Cream Model (with colorful lights", openingStock: 0 },

  { itemCode: "10000034", name: "Jasmine Flavored Green Tea", openingStock: 0 },
  { itemCode: "10000035", name: "10-ounce paper cup –", openingStock: 38000 },
  { itemCode: "10000036", name: "16-ounce paper cup", openingStock: 51000 },
  { itemCode: "10000037", name: "22-ounce paper cup", openingStock: 83200 },
  { itemCode: "10000043", name: "single cup packing bag", openingStock: 0 },
  { itemCode: "10000040", name: "23cm paper staw", openingStock: 10000 },
  { itemCode: "10000044", name: "Double cup packing bag", openingStock: 0 }
];

async function importWarehouseItems() {
  const collection = db.collection("warehouseItems");

  const existingSnapshot = await collection.get();
  const existingCodes = new Set(
    existingSnapshot.docs.map(doc =>
      String(doc.data().itemCode || "").trim()
    )
  );

  const newItems = items.filter(
    item => !existingCodes.has(item.itemCode)
  );

  const skipped = items.length - newItems.length;

  if (newItems.length === 0) {
    console.log(`No new items to import. ${skipped} item codes already exist.`);
    return;
  }

  const batch = db.batch();

  for (const item of newItems) {
    const ref = collection.doc();

    batch.set(ref, {
      itemCode: item.itemCode,
      name: item.name,
      unit: "",
      openingStock: item.openingStock,
      initialStock: item.openingStock,
      totalStockIn: 0,
      totalStockOut: 0,
      currentStock: item.openingStock,
      reorderLevel: 0,
      isActive: true,
      isDeleted: false,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
  }

  await batch.commit();

  console.log("Warehouse item import completed.");
  console.log(`Rows in script: ${items.length}`);
  console.log(`New items imported: ${newItems.length}`);
  console.log(`Existing item codes skipped: ${skipped}`);
  console.log("Existing records and stock balances were not changed.");
}

importWarehouseItems()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("Warehouse item import failed:", error);
    process.exit(1);
  });
