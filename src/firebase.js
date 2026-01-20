import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB1KUHh9O1RYd80YBJCVhHi29yFp01vBA4", // gitleaks:allow
  authDomain: "alphagamez.firebaseapp.com",
  projectId: "alphagamez",
  storageBucket: "alphagamez.firebasestorage.app",
  messagingSenderId: "883949864177",
  appId: "1:883949864177:web:a179092231bd2a41729550",
  measurementId: "G-K04ZJ3GNC6"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
