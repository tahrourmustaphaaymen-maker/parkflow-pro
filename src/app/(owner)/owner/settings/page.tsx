"use client";
import TopBar from "@/components/TopBar";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/contexts/AuthContext";
import { useState, useEffect } from "react";
import {
  doc, getDoc, updateDoc, serverTimestamp,
} from "firebase/firestore";
import {
  updatePassword, reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";
import { db } from "@/lib/firebase";
import { formatDate, daysLeft } from "@/lib/format";

export default function OwnerSettingsPage() {
  const { user, firebaseUser, refreshUser } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({ name: "", company: "", phone: "", address: "" });
  const [passwords, setPasswords] = useState({ current: "", newPass: "", confirm: "" });
  const [profileSaving, setProfileSaving] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [showPw, setShowPw] = useState({ current: false, newPass: false, confirm: false });
  const [plan, setPlan] = useState<{ pricePerMonth?: number; startDate?: { seconds: number }; endDate?: { seconds: number } } | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    async function load() {
      const ownerSnap = await getDoc(doc(db, "owners", user!.uid));
      if (ownerSnap.exists()) {
        const d = ownerSnap.data();
        setForm({ name: d.name || "", company: d.company || "", phone: d.phone || "", address: d.address || "" });
      }
      const plansSnap = await getDoc(doc(db, "ownerPlans", user!.uid));
      if (plansSnap.exists()) setPlan(plansSnap.data());
    }
    load();
  }, [user]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    setProfileSaving(true);
    try {
      await updateDoc(doc(db, "owners", user.uid), {
        name: form.name,
        company: form.company,
        phone: form.phone,
        address: form.address,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, "users", user.uid), { displayName: form.name });
      await refreshUser();
      toast.success("Profil mis à jour avec succès.");
    } catch {
      toast.error("Erreur lors de la mise à jour. Veuillez réessayer.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser?.email) return;
    if (passwords.newPass !== passwords.confirm) {
      toast.error("Les nouveaux mots de passe ne correspondent pas.");
      return;
    }
    if (passwords.newPass.length < 6) {
      toast.error("Le mot de passe doit comporter au moins 6 caractères.");
      return;
    }
    setPwSaving(true);
    try {
      const credential = EmailAuthProvider.credential(firebaseUser.email, passwords.current);
      await reauthenticateWithCredential(firebaseUser, credential);
      await updatePassword(firebaseUser, passwords.newPass);
      setPasswords({ current: "", newPass: "", confirm: "" });
      toast.success("Mot de passe modifié avec succès.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("wrong-password") || msg.includes("invalid-credential")) {
        toast.error("Mot de passe actuel incorrect.");
      } else {
        toast.error("Erreur lors du changement de mot de passe. Veuillez réessayer.");
      }
    } finally {
      setPwSaving(false);
    }
  };

  const planDaysLeft = plan?.endDate ? daysLeft(plan.endDate) : null;

  const inputCls = "w-full px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-body-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all";
  const labelCls = "block text-label-xs text-on-surface-variant mb-1";

  return (
    <>
      <TopBar title="Paramètres" />
      <main className="p-gutter space-y-stack-lg max-w-3xl">

        {/* Account Summary */}
        <div className="bg-surface border border-outline-variant rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center text-display-sm font-black flex-shrink-0">
              {(form.name || user?.displayName || "?").charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-headline-sm text-on-surface">{form.name || user?.displayName}</div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">{user?.email}</div>
              <div className="flex items-center gap-2 mt-2">
                {(() => {
                  const statusMap: Record<string, { label: string; cls: string }> = {
                    active:    { label: "Actif",      cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                    pending:   { label: "En attente", cls: "bg-amber-50 text-amber-700 border-amber-200" },
                    expired:   { label: "Expiré",     cls: "bg-red-50 text-red-700 border-red-200" },
                    suspended: { label: "Suspendu",   cls: "bg-red-50 text-red-700 border-red-200" },
                  };
                  const s = statusMap[user?.ownerStatus || "pending"] ?? statusMap.pending;
                  return (
                    <span className={`text-label-xs px-2.5 py-0.5 rounded-full font-semibold border ${s.cls}`}>
                      {s.label}
                    </span>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>

        {/* Subscription Info */}
        {plan && (
          <div className="bg-surface border border-outline-variant rounded-xl p-5 shadow-sm">
            <h3 className="text-headline-sm text-on-surface mb-4">Abonnement</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: "Tarif mensuel", value: plan.pricePerMonth ? `${plan.pricePerMonth.toLocaleString("fr-DZ")} DZD/mois` : "—" },
                { label: "Début", value: formatDate(plan.startDate) },
                { label: "Expiration", value: formatDate(plan.endDate) },
                {
                  label: "Jours restants",
                  value: planDaysLeft !== null && planDaysLeft > 0 ? `${planDaysLeft} jours` : "Expiré",
                },
              ].map((item) => (
                <div key={item.label} className="bg-surface-container rounded-lg p-3">
                  <div className="text-label-xs text-on-surface-variant mb-0.5">{item.label}</div>
                  <div className={`text-label-md font-bold ${item.label === "Jours restants" && planDaysLeft !== null && planDaysLeft <= 7 ? "text-error" : "text-on-surface"}`}>
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Profile Form */}
        <div className="bg-surface border border-outline-variant rounded-xl p-5 shadow-sm">
          <h3 className="text-headline-sm text-on-surface mb-4">Informations du profil</h3>
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Nom complet</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Votre nom complet"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Entreprise / Société</label>
                <input
                  type="text"
                  value={form.company}
                  onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))}
                  placeholder="ex. Parking Centre SPA"
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Téléphone (optionnel)</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+213 5XX XX XX XX"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Adresse</label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[16px]">location_on</span>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Rue, Wilaya, Algérie"
                  className={`${inputCls} pl-10`}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Adresse e-mail</label>
              <input
                type="email"
                value={user?.email || ""}
                disabled
                className={`${inputCls} opacity-50 cursor-not-allowed`}
              />
              <p className="text-label-xs text-on-surface-variant mt-1">L&apos;adresse e-mail ne peut pas être modifiée depuis cet écran.</p>
            </div>

            <button
              type="submit"
              disabled={profileSaving}
              className="px-6 py-2.5 bg-primary text-on-primary rounded-xl text-label-md font-semibold hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {profileSaving ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Enregistrement…</> : "Enregistrer les modifications"}
            </button>
          </form>
        </div>

        {/* Password */}
        <div className="bg-surface border border-outline-variant rounded-xl p-5 shadow-sm">
          <h3 className="text-headline-sm text-on-surface mb-1">Modifier le mot de passe</h3>
          <p className="text-label-xs text-on-surface-variant mb-4">Votre mot de passe actuel sera demandé pour confirmer.</p>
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

            <button
              type="submit"
              disabled={pwSaving || !passwords.current || !passwords.newPass || !passwords.confirm}
              className="px-6 py-2.5 bg-surface border border-outline-variant text-on-surface rounded-xl text-label-md font-semibold hover:bg-surface-container transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {pwSaving ? <><span className="w-4 h-4 border-2 border-outline-variant border-t-primary rounded-full animate-spin" />Mise à jour…</> : "Modifier le mot de passe"}
            </button>
          </form>
        </div>

      </main>
    </>
  );
}
