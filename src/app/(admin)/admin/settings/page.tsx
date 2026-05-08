"use client";
import TopBar from "@/components/TopBar";
import { useAuth } from "@/contexts/AuthContext";
import { useState } from "react";
import {
  updatePassword, reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";

export default function AdminSettingsPage() {
  const { user, firebaseUser } = useAuth();
  const [passwords, setPasswords] = useState({ current: "", newPass: "", confirm: "" });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [showPw, setShowPw] = useState({ current: false, newPass: false, confirm: false });

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser?.email) return;
    if (passwords.newPass !== passwords.confirm) {
      setPwMsg({ type: "err", text: "Les nouveaux mots de passe ne correspondent pas." });
      return;
    }
    if (passwords.newPass.length < 6) {
      setPwMsg({ type: "err", text: "Le mot de passe doit comporter au moins 6 caractères." });
      return;
    }
    setPwSaving(true);
    setPwMsg(null);
    try {
      const credential = EmailAuthProvider.credential(firebaseUser.email, passwords.current);
      await reauthenticateWithCredential(firebaseUser, credential);
      await updatePassword(firebaseUser, passwords.newPass);
      setPasswords({ current: "", newPass: "", confirm: "" });
      setPwMsg({ type: "ok", text: "Mot de passe modifié avec succès." });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      setPwMsg({
        type: "err",
        text: msg.includes("wrong-password") || msg.includes("invalid-credential")
          ? "Mot de passe actuel incorrect."
          : "Erreur lors du changement de mot de passe. Veuillez réessayer.",
      });
    } finally {
      setPwSaving(false);
    }
  };

  const inputCls = "w-full px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-body-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all";
  const labelCls = "block text-label-xs text-on-surface-variant mb-1";

  return (
    <>
      <TopBar title="Paramètres administrateur" />
      <main className="p-gutter space-y-stack-lg max-w-3xl">

        {/* Carte profil admin */}
        <div className="bg-surface border border-outline-variant rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center text-on-primary text-display-sm font-black flex-shrink-0">
              {(user?.displayName || "A").charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="text-headline-sm text-on-surface">{user?.displayName || "Administrateur"}</div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">{user?.email}</div>
              <span className="mt-2 inline-block text-label-xs px-2.5 py-0.5 rounded-full font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                Super Administrateur
              </span>
            </div>
          </div>
        </div>

        {/* Informations plateforme */}
        <div className="bg-surface border border-outline-variant rounded-xl p-5 shadow-sm">
          <h3 className="text-headline-sm text-on-surface mb-4">Configuration de la plateforme</h3>
          <div className="space-y-3">
            {[
              { label: "Nom de la plateforme", value: "ParkFlow Pro" },
              { label: "Version", value: "1.0.0" },
              { label: "Base de données", value: "Firebase Firestore" },
              { label: "Authentification", value: "Firebase Auth" },
              { label: "Votre rôle", value: "Administrateur (Super Admin)" },
            ].map((item) => (
              <div key={item.label} className="flex justify-between items-center py-2 border-b border-outline-variant last:border-0">
                <span className="text-label-sm text-on-surface-variant">{item.label}</span>
                <span className="text-label-sm font-semibold text-on-surface">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Changement de mot de passe */}
        <div className="bg-surface border border-outline-variant rounded-xl p-5 shadow-sm">
          <h3 className="text-headline-sm text-on-surface mb-1">Modifier le mot de passe</h3>
          <p className="text-label-xs text-on-surface-variant mb-4">Sécurisez votre compte administrateur avec un mot de passe robuste.</p>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            {[
              { label: "Mot de passe actuel", key: "current" as const, placeholder: "Votre mot de passe actuel" },
              { label: "Nouveau mot de passe", key: "newPass" as const, placeholder: "Min. 6 caractères" },
              { label: "Confirmer le nouveau mot de passe", key: "confirm" as const, placeholder: "Répéter le nouveau mot de passe" },
            ].map((f) => (
              <div key={f.key}>
                <label className={labelCls}>{f.label}</label>
                <div className="relative">
                  <input
                    type={showPw[f.key] ? "text" : "password"}
                    value={passwords[f.key]}
                    onChange={(e) => setPasswords((p) => ({ ...p, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    className={`${inputCls} pr-12`}
                  />
                  <button type="button" onClick={() => setShowPw((p) => ({ ...p, [f.key]: !p[f.key] }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface">
                    <span className="material-symbols-outlined text-[20px]">{showPw[f.key] ? "visibility_off" : "visibility"}</span>
                  </button>
                </div>
              </div>
            ))}

            {pwMsg && (
              <div className={`flex items-center gap-2 p-3 rounded-lg text-body-sm ${pwMsg.type === "ok" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-error-container text-error"}`}>
                <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  {pwMsg.type === "ok" ? "check_circle" : "error"}
                </span>
                {pwMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={pwSaving || !passwords.current || !passwords.newPass || !passwords.confirm}
              className="px-6 py-2.5 bg-primary text-on-primary rounded-xl text-label-md font-semibold hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {pwSaving ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Mise à jour…</> : "Modifier le mot de passe"}
            </button>
          </form>
        </div>

        {/* Recommandations de sécurité */}
        <div className="bg-surface-container rounded-xl p-4 border border-outline-variant flex items-start gap-3">
          <span className="material-symbols-outlined text-primary mt-0.5">security</span>
          <div>
            <div className="text-label-md font-semibold text-on-surface">Recommandations de sécurité</div>
            <ul className="text-label-xs text-on-surface-variant mt-1.5 space-y-1 list-disc list-inside">
              <li>Utilisez un mot de passe unique et robuste (12+ caractères)</li>
              <li>Ne partagez jamais vos identifiants administrateur</li>
              <li>Les comptes admin ne sont pas visibles par les propriétaires</li>
              <li>Toutes les modifications d&apos;abonnement sont enregistrées dans Firestore</li>
            </ul>
          </div>
        </div>

      </main>
    </>
  );
}
