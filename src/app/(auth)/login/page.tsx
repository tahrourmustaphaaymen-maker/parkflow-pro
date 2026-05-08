"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [justLoggedIn, setJustLoggedIn] = useState(false);

  const { signIn, user, loading: authLoading } = useAuth();
  const router = useRouter();

  // After signIn() resolves, wait for AuthContext to finish building
  // the user profile (role lookup from Firestore), then redirect directly.
  useEffect(() => {
    if (!justLoggedIn) return;
    if (authLoading) return;   // still fetching role from Firestore
    if (!user) return;
    if (user.role === "admin") {
      router.replace("/admin/dashboard");
    } else {
      router.replace("/owner/dashboard");
    }
  }, [justLoggedIn, authLoading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signIn(email, password);
      setJustLoggedIn(true);
      // Keep spinner on — useEffect will redirect once role is ready
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Email ou mot de passe invalide.";
      setError(msg.includes("auth/") ? "Email ou mot de passe invalide." : msg);
      setSubmitting(false);
    }
  };

  const demoLogin = (role: "admin" | "owner") => {
    const demos = {
      admin: { email: "admin@parkflow.pro", password: "demo1234" },
      owner: { email: "owner@parkflow.pro", password: "demo1234" },
    };
    setEmail(demos[role].email);
    setPassword(demos[role].password);
  };

  return (
    <div>
      <h2 className="text-display-md text-on-surface mb-1">Bon retour</h2>
      <p className="text-body-md text-on-surface-variant mb-8">
        Connectez-vous à votre compte ParkFlow Pro
      </p>

      {/* Boutons démo */}
      <div className="flex gap-2 mb-6">
        {([
          { role: "admin" as const, label: "Administrateur" },
          { role: "owner" as const, label: "Gérant de Parking" },
        ]).map(({ role, label }) => (
          <button
            key={role}
            type="button"
            onClick={() => demoLogin(role)}
            className="flex-1 py-1.5 text-label-xs font-semibold rounded-lg border border-outline-variant hover:border-primary hover:text-primary transition-all"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3 mb-6">
        <div className="h-px flex-1 bg-outline-variant" />
        <span className="text-label-xs text-on-surface-variant">ou se connecter par email</span>
        <div className="h-px flex-1 bg-outline-variant" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email */}
        <div>
          <label className="block text-label-md text-on-surface mb-1.5">Adresse email</label>
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
              mail
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="vous@exemple.com"
              className="w-full pl-10 pr-4 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-body-sm transition-all"
            />
          </div>
        </div>

        {/* Mot de passe */}
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label className="text-label-md text-on-surface">Mot de passe</label>
            <button type="button" className="text-label-xs text-primary hover:underline">
              Mot de passe oublié ?
            </button>
          </div>
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
              lock
            </span>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              className="w-full pl-10 pr-12 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-body-sm transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[20px]">
                {showPassword ? "visibility_off" : "visibility"}
              </span>
            </button>
          </div>
        </div>

        {/* Erreur */}
        {error && (
          <div className="flex items-center gap-2 p-3 bg-error-container rounded-lg text-error text-body-sm">
            <span className="material-symbols-outlined text-[18px]">error</span>
            {error}
          </div>
        )}

        {/* Soumettre */}
        <button
          type="submit"
          disabled={submitting || justLoggedIn}
          className="w-full bg-primary text-on-primary py-3 rounded-lg text-label-md font-semibold shadow-sm hover:opacity-90 transition-all disabled:opacity-60 flex items-center justify-center gap-2 mt-2"
        >
          {submitting || justLoggedIn ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Connexion en cours…
            </>
          ) : (
            "Se connecter"
          )}
        </button>
      </form>

      <p className="text-center text-body-sm text-on-surface-variant mt-6">
        Pas encore de compte ?{" "}
        <Link href="/register" className="text-primary font-semibold hover:underline">
          Créer un compte
        </Link>
      </p>
    </div>
  );
}
