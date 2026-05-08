/**
 * Run once to create the admin account in Firebase.
 * Usage: node scripts/create-admin.mjs
 */

import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";
import { getFirestore, doc, setDoc, serverTimestamp } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCjdqkBupwr0YU3yfDcOTmViI3sLOug-aI",
  authDomain: "parkflow-8fa14.firebaseapp.com",
  projectId: "parkflow-8fa14",
  storageBucket: "parkflow-8fa14.firebasestorage.app",
  messagingSenderId: "784527022320",
  appId: "1:784527022320:web:b6e8a2b2b66190ab2d4a35",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function createAdmin() {
  const email = "admin@parkflow.pro";
  const password = "demo1234";

  console.log("Creating admin account...");

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const uid = cred.user.uid;

    await setDoc(doc(db, "users", uid), {
      email,
      displayName: "Super Admin",
      role: "admin",
      createdAt: serverTimestamp(),
    });

    console.log("✅ Admin created successfully!");
    console.log("   Email:    admin@parkflow.pro");
    console.log("   Password: demo1234");
    console.log("   UID:      " + uid);
  } catch (err) {
    if (err.code === "auth/email-already-in-use") {
      console.log("⚠️  Admin email already exists in Auth.");
      console.log("   If you still can't log in, the Firestore 'users' doc may be missing.");
      console.log("   Check Firebase Console → Firestore → users collection.");
    } else {
      console.error("❌ Error:", err.message);
    }
  }

  process.exit(0);
}

createAdmin();
