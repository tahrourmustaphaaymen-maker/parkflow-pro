"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { ParkFlowUser, UserRole, OwnerStatus } from "@/lib/types";

interface AuthContextType {
  user: ParkFlowUser | null;
  firebaseUser: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    displayName: string,
    role?: UserRole,
    company?: string,
    phone?: string,
    address?: string
  ) => Promise<void>;
  logOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ParkFlowUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  async function buildUser(fbUser: User): Promise<ParkFlowUser> {
    const userDoc = await getDoc(doc(db, "users", fbUser.uid));
    if (!userDoc.exists()) {
      return {
        uid: fbUser.uid,
        email: fbUser.email || "",
        displayName: fbUser.displayName || "User",
        role: "owner",
        ownerStatus: "pending",
      };
    }

    const data = userDoc.data();
    const role = data.role as UserRole;

    // For owners, fetch their current status from the owners collection
    let ownerStatus: OwnerStatus | undefined;
    if (role === "owner") {
      const ownerDoc = await getDoc(doc(db, "owners", fbUser.uid));
      if (ownerDoc.exists()) {
        ownerStatus = ownerDoc.data().status as OwnerStatus;
      } else {
        ownerStatus = "pending";
      }
    }

    return {
      uid: fbUser.uid,
      email: fbUser.email || "",
      displayName: data.displayName || fbUser.displayName || "",
      role,
      ownerStatus,
    };
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setFirebaseUser(fbUser);
        try {
          const profile = await buildUser(fbUser);
          setUser(profile);
        } catch {
          setUser({
            uid: fbUser.uid,
            email: fbUser.email || "",
            displayName: fbUser.displayName || "User",
            role: "owner",
            ownerStatus: "pending",
          });
        }
      } else {
        setFirebaseUser(null);
        setUser(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  /** Call after admin assigns a plan so the owner's UI updates without re-login */
  const refreshUser = async () => {
    if (!firebaseUser) return;
    try {
      const profile = await buildUser(firebaseUser);
      setUser(profile);
    } catch {/* silent */}
  };

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signUp = async (
    email: string,
    password: string,
    displayName: string,
    role: UserRole = "owner",
    company?: string,
    phone?: string,
    address?: string
  ) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    // Create user document
    await setDoc(doc(db, "users", cred.user.uid), {
      email,
      displayName,
      role,
      createdAt: serverTimestamp(),
    });
    // Create owner document with PENDING status — requires admin approval
    if (role === "owner") {
      await setDoc(doc(db, "owners", cred.user.uid), {
        name: displayName,
        email,
        company: company || "",
        phone: phone || "",
        address: address || "",
        planType: null,
        status: "pending",
        createdAt: serverTimestamp(),
      });
    }
  };

  const logOut = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{ user, firebaseUser, loading, signIn, signUp, logOut, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
