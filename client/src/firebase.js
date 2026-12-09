
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBkDvjCPr0leQuenDkv-QReJfoVsxIBOAQ",
  authDomain: "stationery-management-sy-1e93a.firebaseapp.com",
  projectId: "stationery-management-sy-1e93a",
  storageBucket: "stationery-management-sy-1e93a.firebasestorage.app",
  messagingSenderId: "299260507217",
  appId: "1:299260507217:web:2d782e538e212c1aa9f470",
  measurementId: "G-GW0MHF7BB2"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

export default app;
