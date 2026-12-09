
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);

const serviceAccountPath = path.join(
  currentDirectory,
  "serviceAccountKey.json"
);

const serviceAccount = JSON.parse(
  fs.readFileSync(serviceAccountPath, "utf8")
);

const firebaseApp = initializeApp({
  credential: cert(serviceAccount),
});

export const db = getFirestore(firebaseApp);
export const adminAuth = getAuth(firebaseApp);

console.log("Firebase Admin connected successfully!");
