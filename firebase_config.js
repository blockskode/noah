// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyB1KUHh9O1RYd80YBJCVhHi29yFp01vBA4", // gitleaks:allow
  authDomain: "alphagamez.firebaseapp.com",
  projectId: "alphagamez",
  storageBucket: "alphagamez.firebasestorage.app",
  messagingSenderId: "883949864177",
  appId: "1:883949864177:web:a179092231bd2a41729550",
  measurementId: "G-K04ZJ3GNC6"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);