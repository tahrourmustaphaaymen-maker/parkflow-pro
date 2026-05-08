"use client";
import TopBar from "@/components/TopBar";
import Modal from "@/components/Modal";
import { CardListSkeleton, KpiRowSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/Toast";
import ConfirmModal from "@/components/ConfirmModal";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  query,
  orderBy,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { OwnerStatus } from "@/lib/types";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Owner {
  id: string;
  name: string;
  email: string;
  company?: string;
  status: OwnerStatus;
  subscriptionStart?: { seconds: number };
  subscriptionEnd?: { seconds: number };
  createdAt?: { seconds: number };
}

interface OwnerPlan {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  pricePerMonth: number;
  durationMonths: number;
  totalAmount: number;
  startDate: { seconds: number };
  endDate: { seconds: number };
  status: "active" | "expired" | "cancelled";
  createdAt: { seconds: number };
}

// ─── Constants ───────────────────────────────────────────────────────────────

const DURATIONS = [
  { label: "1 Mois", months: 1 },
  { label: "3 Mois", months: 3 },
  { label: "6 Mois", months: 6 },
  { label: "1 An", months: 12 },
];

const STATUS_STYLES: Record<string, string> = {
  active: "text-emerald-700 bg-emerald-50 border-emerald-200",
  expired: "text-error bg-error-container border-error/20",
  cancelled: "text-gray-500 bg-gray-50 border-gray-200",
  pending: "text-amber-700 bg-amber-50 border-amber-200",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(ts?: { seconds: number } | null) {
  if (!ts) return "—";
  return new Date(ts.seconds * 1000).toLocaleDateString("fr-DZ", { month: "short", day: "numeric", year: "numeric" });
}

function daysLeft(ts?: { seconds: number } | null): number | null {
  if (!ts) return null;
  return Math.ceil((ts.seconds * 1000 - Date.now()) / 86400000);
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AdminSubscriptionsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [owners, setOwners] = useState<Owner[]>([]);
  const [revokeTarget, setRevokeTarget] = useState<OwnerPlan | null>(null);
  const [plans, setPlans] = useState<OwnerPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "expired" | "cancelled">("all");
  const [search, setSearch] = useState("");

  // Form state
  const [selectedOwner, setSelectedOwner] = useState<Owner | null>(null);
  const [customPrice, setCustomPrice] = useState("");
  const [selectedDuration, setSelectedDuration] = useState(1);
  const [customStart, setCustomStart] = useState(() => new Date().toISOString().split("T")[0]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [ownersSnap, plansSnap] = await Promise.all([
        getDocs(query(collection(db, "owners"), orderBy("createdAt", "desc"))),
        getDocs(query(collection(db, "ownerPlans"), orderBy("createdAt", "desc"))),
      ]);

      const fetchedOwners: Owner[] = ownersSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Owner, "id">),
      }));
      const fetchedPlans: OwnerPlan[] = plansSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<OwnerPlan, "id">),
      }));

      // Auto-expire: if an active plan's end date has passed, flip both to expired
      const now = Date.now();
      for (const plan of fetchedPlans) {
        if (plan.status === "active" && plan.endDate.seconds * 1000 < now) {
          await updateDoc(doc(db, "ownerPlans", plan.id), { status: "expired" });
          await updateDoc(doc(db, "owners", plan.ownerId), { status: "expired" });
          plan.status = "expired";
          const o = fetchedOwners.find((o) => o.id === plan.ownerId);
          if (o) o.status = "expired";
        }
      }

      setOwners(fetchedOwners);
      setPlans(fetchedPlans);
    } catch {
      setOwners([]); setPlans([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const openAssignModal = (owner?: Owner) => {
    setSelectedOwner(owner || null);
    setCustomPrice("");
    setSelectedDuration(1);
    setCustomStart(new Date().toISOString().split("T")[0]);
    setShowModal(true);
  };

  const handleAssign = async () => {
    if (!selectedOwner || !user) return;
    const price = parseFloat(customPrice);
    if (isNaN(price) || price <= 0) { toast.error("Veuillez saisir un prix valide"); return; }
    setSaving(true);
    try {
      const startDate = new Date(customStart);
      const endDate = addMonths(startDate, selectedDuration);

      await addDoc(collection(db, "ownerPlans"), {
        ownerId: selectedOwner.id,
        ownerName: selectedOwner.name,
        ownerEmail: selectedOwner.email,
        pricePerMonth: price,
        durationMonths: selectedDuration,
        totalAmount: price * selectedDuration,
        startDate: Timestamp.fromDate(startDate),
        endDate: Timestamp.fromDate(endDate),
        status: "active",
        assignedBy: user.uid,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, "owners", selectedOwner.id), {
        status: "active",
        subscriptionStart: Timestamp.fromDate(startDate),
        subscriptionEnd: Timestamp.fromDate(endDate),
      });

      setShowModal(false);
      setSelectedOwner(null);
      toast.success(`Abonnement activé pour ${selectedOwner.name}`);
      fetchAll();
    } catch {
      toast.error("Erreur lors de l'activation de l'abonnement");
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    const target = revokeTarget;
    setRevokeTarget(null);
    try {
      await updateDoc(doc(db, "ownerPlans", target.id), { status: "cancelled" });
      await updateDoc(doc(db, "owners", target.ownerId), { status: "suspended" });
      toast.success(`Plan de ${target.ownerName} révoqué`);
      fetchAll();
    } catch {
      toast.error("Impossible de révoquer ce plan");
    }
  };

  // Pending owners = registered but no active plan
  const pendingOwners = owners.filter(
    (o) => o.status === "pending" || (!plans.some((p) => p.ownerId === o.id && p.status === "active") && o.status !== "active")
  ).filter((o) => o.status === "pending");

  const filteredPlans = plans.filter((p) => {
    const matchFilter = filterStatus === "all" || p.status === filterStatus;
    const q = search.toLowerCase();
    const matchSearch = !q || p.ownerName.toLowerCase().includes(q) || p.ownerEmail.toLowerCase().includes(q);
    return matchFilter && matchSearch;
  });

  const activeCount = plans.filter((p) => p.status === "active").length;
  const expiredCount = plans.filter((p) => p.status === "expired").length;
  const totalMRR = plans
    .filter((p) => p.status === "active")
    .reduce((sum, p) => sum + (p.pricePerMonth || 0), 0);

  const startPreview = new Date(customStart);
  const endPreview = addMonths(startPreview, selectedDuration);

  return (
    <>
      <TopBar title="Plans d'Abonnement" />
      <main className="p-gutter space-y-stack-lg">

        {/* KPI Row */}
        {loading ? (
          <KpiRowSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {[
              { label: "En attente", value: String(pendingOwners.length), icon: "pending_actions", color: pendingOwners.length > 0 ? "text-amber-700 bg-amber-50" : "text-on-surface-variant bg-surface-container" },
              { label: "Plans actifs", value: String(activeCount), icon: "check_circle", color: "text-emerald-700 bg-emerald-50" },
              { label: "Plans expirés", value: String(expiredCount), icon: "timer_off", color: "text-error bg-error-container" },
              { label: "MRR Plateforme", value: `${totalMRR.toLocaleString("fr-DZ")} DZD`, icon: "payments", color: "text-primary bg-primary/10" },
            ].map((k) => (
              <div key={k.label} className="bg-surface border border-outline-variant rounded-xl p-4 flex items-center gap-3 shadow-sm">
                <div className={`p-2 rounded-lg flex-shrink-0 ${k.color}`}>
                  <span className="material-symbols-outlined text-[20px]">{k.icon}</span>
                </div>
                <div className="min-w-0">
                  <div className="text-label-xs text-on-surface-variant font-semibold uppercase tracking-wider truncate">{k.label}</div>
                  <div className="text-headline-sm font-black text-on-surface">{k.value}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Pending Requests Section ── */}
        {!loading && pendingOwners.length > 0 && (
          <section className="bg-surface border-2 border-amber-300 rounded-2xl overflow-hidden shadow-sm">
            <div className="flex items-center gap-3 px-5 py-4 bg-amber-50 border-b border-amber-200">
              <span className="material-symbols-outlined text-amber-600" style={{ fontVariationSettings: "'FILL' 1" }}>pending_actions</span>
              <div className="flex-1">
                <h3 className="text-label-md font-bold text-amber-900">
                  {pendingOwners.length} Nouvelle{pendingOwners.length > 1 ? "s" : ""} Demande{pendingOwners.length > 1 ? "s" : ""} — En attente d&apos;attribution d&apos;un plan
                </h3>
                <p className="text-label-xs text-amber-700 mt-0.5">
                  Ces comptes sont inscrits mais ne peuvent pas accéder au tableau de bord tant qu&apos;un plan n&apos;est pas attribué.
                </p>
              </div>
            </div>
            <div className="divide-y divide-amber-100">
              {pendingOwners.map((owner) => (
                <div key={owner.id} className="flex items-center gap-4 px-5 py-4 hover:bg-amber-50/50 transition-colors">
                  <div className="w-10 h-10 rounded-full bg-amber-100 border-2 border-amber-300 text-amber-800 flex items-center justify-center font-bold text-label-sm flex-shrink-0">
                    {owner.name?.charAt(0) || "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-label-md font-semibold text-on-surface">{owner.name}</div>
                    <div className="text-label-xs text-on-surface-variant">{owner.email}</div>
                    {owner.company && (
                      <div className="text-label-xs text-on-surface-variant">{owner.company}</div>
                    )}
                    <div className="text-label-xs text-amber-600 mt-0.5">
                      Inscrit le {formatDate(owner.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-label-xs px-2.5 py-1 rounded-full font-semibold border text-amber-700 bg-amber-50 border-amber-200">
                      En attente
                    </span>
                    <button
                      onClick={() => openAssignModal(owner)}
                      className="flex items-center gap-1.5 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-xs font-semibold hover:opacity-90 transition-all shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[16px]">add_card</span>
                      Attribuer un plan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── Active Plans Table ── */}
        <section className="bg-surface border border-outline-variant rounded-xl shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border-b border-outline-variant">
            <div className="text-label-md font-semibold text-on-surface">Tous les plans attribués</div>
            <div className="flex-1" />
            <div className="relative w-full sm:w-56">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
              <input
                type="search"
                placeholder="Rechercher un gérant…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-surface-container border border-outline-variant rounded-lg text-body-sm focus:outline-none focus:border-primary"
              />
            </div>
            <div className="flex gap-1.5 flex-shrink-0">
              {(["all", "active", "expired", "cancelled"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilterStatus(f)}
                  className={`px-3 py-1.5 rounded-full text-label-xs font-semibold capitalize transition-all ${filterStatus === f ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant hover:text-on-surface"}`}
                >
                  {f === "all" ? "Tous" : f === "active" ? "Actif" : f === "expired" ? "Expiré" : "Annulé"}
                </button>
              ))}
            </div>
            <button
              onClick={() => openAssignModal()}
              className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-xs font-semibold hover:opacity-90 flex-shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              Attribuer un plan
            </button>
          </div>

          {loading ? (
            <div className="p-4">
              <CardListSkeleton count={5} />
            </div>
          ) : filteredPlans.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl text-outline">card_membership</span>
              <p className="text-label-md text-center px-4">
                {search || filterStatus !== "all" ? "Aucun plan ne correspond au filtre" : "Aucun plan attribué pour l'instant"}
              </p>
            </div>
          ) : (
            <>
              {/* ── Mobile: Cards ── */}
              <div className="md:hidden divide-y divide-outline-variant">
                {filteredPlans.map((plan) => {
                  const days = daysLeft(plan.endDate);
                  const isExpired = plan.status === "expired" || (days !== null && days < 0);
                  const isWarnSoon = !isExpired && days !== null && days <= 7;
                  return (
                    <div key={plan.id} className="p-4 space-y-3">
                      {/* Header row */}
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-label-sm flex-shrink-0">
                          {plan.ownerName?.charAt(0) || "?"}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-label-md font-bold text-on-surface">{plan.ownerName}</div>
                          <div className="text-label-xs text-on-surface-variant truncate">{plan.ownerEmail}</div>
                        </div>
                        <span className={`text-label-xs px-2.5 py-1 rounded-full font-semibold border flex-shrink-0 ${STATUS_STYLES[plan.status]}`}>
                          {plan.status === "active" ? "Actif" : plan.status === "expired" ? "Expiré" : "Annulé"}
                        </span>
                      </div>
                      {/* Info pills */}
                      <div className="flex flex-wrap gap-2">
                        <span className="text-label-xs px-2.5 py-1 rounded-full font-semibold border border-primary/20 text-primary bg-primary/5">
                          {plan.pricePerMonth?.toLocaleString("fr-DZ")} DZD/mois
                        </span>
                        <span className="text-label-xs px-2.5 py-1 rounded-full font-semibold border border-outline-variant text-on-surface-variant bg-surface-container">
                          {plan.durationMonths} mois
                        </span>
                        {isExpired ? (
                          <span className="text-label-xs font-semibold text-error px-2.5 py-1 bg-error-container rounded-full">Expiré</span>
                        ) : days !== null ? (
                          <span className={`text-label-xs font-semibold px-2.5 py-1 rounded-full ${isWarnSoon ? "text-amber-700 bg-amber-50" : "text-emerald-700 bg-emerald-50"}`}>
                            {days}j restants{isWarnSoon ? " ⚠️" : ""}
                          </span>
                        ) : null}
                      </div>
                      {/* Period */}
                      <div className="text-label-xs text-on-surface-variant">
                        {formatDate(plan.startDate)} → {formatDate(plan.endDate)}
                      </div>
                      {/* Actions */}
                      {plan.status !== "cancelled" && (
                        <div className="flex gap-2">
                          {(plan.status === "active" || plan.status === "expired") && (
                            <button
                              onClick={() => openAssignModal(owners.find((o) => o.id === plan.ownerId))}
                              className="flex-1 py-2 text-label-xs font-semibold text-primary border border-primary/30 rounded-lg hover:bg-primary/5 transition-all"
                            >
                              Renouveler
                            </button>
                          )}
                          {plan.status === "active" && (
                            <button
                              onClick={() => setRevokeTarget(plan)}
                              className="flex-1 py-2 text-label-xs font-semibold text-error border border-error/30 rounded-lg hover:bg-error/5 transition-all"
                            >
                              Révoquer
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* ── Desktop: Table ── */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-surface-container">
                      {["Gérant", "Prix/mois", "Durée", "Période", "Jours restants", "Statut", "Actions"].map((h) => (
                        <th key={h} className="text-left px-4 py-3 text-label-xs text-on-surface-variant uppercase tracking-wider font-semibold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPlans.map((plan) => {
                      const days = daysLeft(plan.endDate);
                      const isExpired = plan.status === "expired" || (days !== null && days < 0);
                      const isWarnSoon = !isExpired && days !== null && days <= 7;
                      return (
                        <tr key={plan.id} className="border-t border-outline-variant hover:bg-surface-container/50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-label-xs flex-shrink-0">
                                {plan.ownerName?.charAt(0) || "?"}
                              </div>
                              <div>
                                <div className="text-label-md font-semibold text-on-surface">{plan.ownerName}</div>
                                <div className="text-label-xs text-on-surface-variant">{plan.ownerEmail}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-label-xs px-2.5 py-1 rounded-full font-semibold border border-primary/20 text-primary bg-primary/5 whitespace-nowrap">
                              {plan.pricePerMonth?.toLocaleString("fr-DZ")} DZD/mois
                            </span>
                          </td>
                          <td className="px-4 py-3 text-body-sm text-on-surface-variant">{plan.durationMonths} mois</td>
                          <td className="px-4 py-3 text-label-xs text-on-surface-variant whitespace-nowrap">
                            {formatDate(plan.startDate)} → {formatDate(plan.endDate)}
                          </td>
                          <td className="px-4 py-3">
                            {isExpired ? (
                              <span className="text-label-xs font-semibold text-error">Expiré</span>
                            ) : days !== null ? (
                              <span className={`text-label-xs font-semibold ${isWarnSoon ? "text-amber-600" : "text-emerald-600"}`}>
                                {days}j restants
                                {isWarnSoon && (
                                  <span className="ml-1 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full border border-amber-200">Bientôt</span>
                                )}
                              </span>
                            ) : "—"}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-label-xs px-2.5 py-1 rounded-full font-semibold border capitalize ${STATUS_STYLES[plan.status]}`}>
                              {plan.status === "active" ? "Actif" : plan.status === "expired" ? "Expiré" : "Annulé"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex gap-2">
                              {(plan.status === "active" || plan.status === "expired") && (
                                <button
                                  onClick={() => openAssignModal(owners.find((o) => o.id === plan.ownerId))}
                                  className="text-label-xs text-primary font-semibold hover:underline"
                                >
                                  Renouveler
                                </button>
                              )}
                              {plan.status === "active" && (
                                <button
                                  onClick={() => setRevokeTarget(plan)}
                                  className="text-label-xs text-on-surface-variant hover:text-error font-semibold hover:underline"
                                >
                                  Révoquer
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="px-4 py-3 border-t border-outline-variant">
                  <span className="text-label-xs text-on-surface-variant">
                    {filteredPlans.length} sur {plans.length} plan{plans.length !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>
            </>
          )}
        </section>
      </main>

      {/* ── Revoke Confirm Modal ── */}
      <ConfirmModal
        isOpen={!!revokeTarget}
        title="Révoquer ce plan"
        message={`Voulez-vous révoquer l'abonnement de ${revokeTarget?.ownerName} ? Leur compte sera suspendu immédiatement.`}
        confirmLabel="Révoquer"
        variant="danger"
        onConfirm={handleRevoke}
        onCancel={() => setRevokeTarget(null)}
      />

      {/* ── Assign Plan Modal ── */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Attribuer un Plan d'Abonnement">
        <div className="space-y-5">
          {/* Owner selector */}
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-2">Sélectionner un gérant *</label>
            <div className="max-h-44 overflow-y-auto border border-outline-variant rounded-xl divide-y divide-outline-variant">
              {owners.length === 0 ? (
                <p className="p-4 text-label-xs text-on-surface-variant text-center">Aucun gérant inscrit pour l&apos;instant</p>
              ) : owners.map((o) => {
                const hasActivePlan = plans.some((p) => p.ownerId === o.id && p.status === "active");
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setSelectedOwner(o)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-surface-container transition-colors ${selectedOwner?.id === o.id ? "bg-primary/5 border-l-4 border-primary" : ""}`}
                  >
                    <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-label-xs flex-shrink-0">
                      {o.name?.charAt(0) || "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-label-md text-on-surface">{o.name}</div>
                      <div className="text-label-xs text-on-surface-variant truncate">{o.email}</div>
                    </div>
                    <span className={`text-label-xs px-2 py-0.5 rounded-full font-semibold border flex-shrink-0 ${STATUS_STYLES[o.status] || STATUS_STYLES.pending}`}>
                      {hasActivePlan ? "Actif" : o.status === "pending" ? "En attente" : o.status}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Price per month */}
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-2">Prix par mois (DZD) *</label>
            <input
              type="number"
              min="0"
              step="100"
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              placeholder="ex. 5000"
              className="w-full px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-body-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Duration */}
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-2">Durée *</label>
            <div className="grid grid-cols-4 gap-2">
              {DURATIONS.map((d) => (
                <button
                  key={d.months}
                  type="button"
                  onClick={() => setSelectedDuration(d.months)}
                  className={`py-2.5 rounded-xl border-2 transition-all text-center text-label-xs font-semibold ${selectedDuration === d.months ? "border-primary bg-primary/5 text-primary" : "border-outline-variant text-on-surface-variant hover:border-primary/40"}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Start date */}
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-2">Date de début</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="w-full px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-body-sm focus:outline-none focus:border-primary"
            />
          </div>

          {/* Summary */}
          {selectedOwner && customPrice && parseFloat(customPrice) > 0 && (
            <div className="bg-surface-container rounded-xl p-4 border border-outline-variant space-y-2">
              <div className="text-label-xs text-on-surface-variant uppercase font-semibold tracking-wider mb-2">Récapitulatif</div>
              <div className="flex justify-between text-label-sm">
                <span className="text-on-surface-variant">Gérant</span>
                <span className="text-on-surface font-semibold">{selectedOwner.name}</span>
              </div>
              <div className="flex justify-between text-label-sm">
                <span className="text-on-surface-variant">Prix mensuel</span>
                <span className="text-on-surface font-semibold">{parseFloat(customPrice).toLocaleString("fr-DZ")} DZD/mois</span>
              </div>
              <div className="flex justify-between text-label-sm">
                <span className="text-on-surface-variant">Période d&apos;accès</span>
                <span className="text-on-surface font-semibold">
                  {formatDate({ seconds: startPreview.getTime() / 1000 })} → {formatDate({ seconds: endPreview.getTime() / 1000 })}
                </span>
              </div>
              <div className="flex justify-between text-label-sm border-t border-outline-variant pt-2 mt-1">
                <span className="text-on-surface font-semibold">Total</span>
                <span className="text-primary font-black text-[18px]">
                  {(parseFloat(customPrice) * selectedDuration).toLocaleString("fr-DZ")} DZD
                </span>
              </div>
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={() => setShowModal(false)}
              className="flex-1 py-2.5 border border-outline-variant rounded-xl text-label-md text-on-surface hover:bg-surface-container transition-all"
            >
              Annuler
            </button>
            <button
              onClick={handleAssign}
              disabled={saving || !selectedOwner}
              className="flex-1 py-2.5 bg-primary text-on-primary rounded-xl text-label-md font-semibold hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving ? (
                <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Activation…</>
              ) : (
                <><span className="material-symbols-outlined text-[18px]">add_card</span>Activer le compte</>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
