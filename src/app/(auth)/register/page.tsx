"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { signUp } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError("Le mot de passe doit comporter au moins 6 caractères.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await signUp(email, password, name, "owner", company, phone, address);
      router.replace("/owner/dashboard");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Échec de l'inscription.";
      setError(msg.includes("email-already-in-use") ? "Cet email est déjà enregistré." : msg);
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "w-full pl-10 pr-4 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-body-sm transition-all";

  return (
    <div>
      <h2 className="text-display-md text-on-surface mb-1">Créer un compte</h2>
      <p className="text-body-md text-on-surface-variant mb-6">
        Inscrivez votre entreprise de parking sur ParkFlow Pro
      </p>

      {/* Badge gérant */}
      <div className="flex items-center gap-3 p-3 rounded-xl border-2 border-primary bg-primary/5 text-primary mb-1">
        <span className="material-symbols-outlined text-[20px]">business</span>
        <span className="text-label-md font-semibold">Compte Gérant de Parking</span>
      </div>
      <p className="text-label-xs text-on-surface-variant mb-5">
        Votre compte sera examiné et activé par l&apos;administrateur.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Nom + Entreprise */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-label-md text-on-surface mb-1.5">Nom complet *</label>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">person</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Votre nom complet"
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-label-md text-on-surface mb-1.5">Nom de l&apos;entreprise</label>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">store</span>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Votre entreprise de parking"
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Téléphone + Adresse */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-label-md text-on-surface mb-1.5">Téléphone</label>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">phone</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+213 5XX XX XX XX"
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-label-md text-on-surface mb-1.5">Adresse</label>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">location_on</span>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Rue, Wilaya, Algérie"
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Email */}
        <div>
          <label className="block text-label-md text-on-surface mb-1.5">Adresse email *</label>
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">mail</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="vous@exemple.com"
              className={inputCls}
            />
          </div>
        </div>

        {/* Mot de passe */}
        <div>
          <label className="block text-label-md text-on-surface mb-1.5">Mot de passe *</label>
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">lock</span>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Min. 6 caractères"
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
          <p className="text-label-xs text-on-surface-variant mt-1">Doit comporter au moins 6 caractères</p>
        </div>

        {/* Erreur */}
        {error && (
          <div className="flex items-center gap-2 p-3 bg-error-container rounded-lg text-error text-body-sm">
            <span className="material-symbols-outlined text-[18px]">error</span>
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary text-on-primary py-3 rounded-lg text-label-md font-semibold shadow-sm hover:opacity-90 transition-all disabled:opacity-60 flex items-center justify-center gap-2 mt-2"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Création du compte…
            </>
          ) : (
            "Créer un compte et demander l'accès"
          )}
        </button>
      </form>

      <p className="text-center text-body-sm text-on-surface-variant mt-6">
        Vous avez déjà un compte ?{" "}
        <Link href="/login" className="text-primary font-semibold hover:underline">
          Se connecter
        </Link>
      </p>
    </div>
  );
}
