"use client";
import TopBar from "@/components/TopBar";
import StatusBadge from "@/components/StatusBadge";
import { CardListSkeleton, KpiRowSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/Toast";
import ConfirmModal from "@/components/ConfirmModal";
import { useEffect, useState } from "react";
import {
  collection, getDocs, query, orderBy, limit,
  updateDoc, doc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";

interface OwnerRow {
  id: string;
  name: string;
  company?: string;
  email: string;
  phone?: string;
  status: string;
  createdAt?: { seconds: number };
}

interface OwnerPlan {
  ownerId: string;
  monthlyRate?: number;
  pricePerMonth?: number;
  status: "active" | "expired" | "cancelled";
}

export default function AdminDashboardPage() {
  const toast = useToast();
  const [owners, setOwners] = useState<OwnerRow[]>([]);
  const [plans, setPlans] = useState<OwnerPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  // Confirm modal
  const [confirmTarget, setConfirmTarget] = useState<OwnerRow | null>(null);
  const [confirmAction, setConfirmAction] = useState<"suspend" | "reactivate">("suspend");

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [recentSnap, plansSnap] = await Promise.all([
        getDocs(query(collection(db, "owners"), orderBy("createdAt", "desc"), limit(10))),
        getDocs(collection(db, "ownerPlans")),
      ]);
      setOwners(recentSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OwnerRow, "id">) })));
      setPlans(plansSnap.docs.map((d) => ({ ...(d.data() as OwnerPlan) })));
    } catch {
      setOwners([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const promptToggle = (owner: OwnerRow) => {
    setConfirmTarget(owner);
    setConfirmAction(owner.status === "suspended" ? "reactivate" : "suspend");
  };

  const handleToggleStatus = async () => {
    if (!confirmTarget) return;
    const newStatus = confirmAction === "suspend" ? "suspended" : "active";
    setActionId(confirmTarget.id);
    setConfirmTarget(null);
    try {
      await updateDoc(doc(db, "owners", confirmTarget.id), { status: newStatus });
      setOwners((prev) => prev.map((o) => o.id === confirmTarget.id ? { ...o, status: newStatus } : o));
      toast.success(`${confirmTarget.name} ${newStatus === "suspended" ? "suspendu" : "réactivé"}`);
    } catch {
      toast.error("Action impossible. Veuillez réessayer.");
    } finally {
      setActionId(null);
    }
  };

  const formatDate = (ts?: { seconds: number }) => {
    if (!ts) return "—";
    return new Date(ts.seconds * 1000).toLocaleDateString("fr-DZ", {
      month: "short", day: "numeric", year: "numeric",
    });
  };

  const pendingOwners = owners.filter((o) => o.status === "pending").length;
  const activeOwners = owners.filter((o) => o.status === "active").length;
  const activePlans = plans.filter((p) => p.status === "active");
  const mrr = activePlans.reduce((sum, p) => sum + (p.pricePerMonth || p.monthlyRate || 0), 0);

  return (
    <>
      <TopBar title="Vue d'ensemble" />
      <main className="p-gutter space-y-stack-lg">

        {/* Pending alert */}
        {!loading && pendingOwners > 0 && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3">
            <span className="material-symbols-outlined text-amber-600 flex-shrink-0 mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>pending_actions</span>
            <div className="flex-1 min-w-0">
              <div className="text-label-md font-bold text-amber-900">
                {pendingOwners} demande{pendingOwners > 1 ? "s" : ""} en attente d'approbation
              </div>
              <div className="text-label-xs text-amber-700 mt-0.5">
                Attribuez un plan d'abonnement pour activer leurs comptes
              </div>
            </div>
            <Link
              href="/admin/subscriptions"
              className="flex-shrink-0 px-3 py-1.5 bg-amber-600 text-white rounded-lg text-label-xs font-semibold hover:bg-amber-700 transition-all whitespace-nowrap"
            >
              Examiner →
            </Link>
          </div>
        )}

        {/* KPI Grid */}
        {loading ? (
          <KpiRowSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4">
            {[
              { label: "Total gérants", value: String(owners.length), icon: "business", color: "text-primary bg-primary/10", href: "/admin/owners" },
              { label: "Actifs", value: String(activeOwners), icon: "check_circle", color: "text-emerald-700 bg-emerald-50", href: "/admin/owners" },
              { label: "Plans actifs", value: String(activePlans.length), icon: "card_membership", color: "text-blue-700 bg-blue-50", href: "/admin/subscriptions" },
              { label: "Revenu plateforme", value: `${mrr.toLocaleString("fr-DZ")} DZD`, icon: "payments", color: "text-purple-700 bg-purple-50", href: "/admin/analytics" },
            ].map((kpi) => (
              <Link
                key={kpi.label}
                href={kpi.href}
                className="bg-surface border border-outline-variant rounded-xl p-4 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all block"
              >
                <div className={`p-2 ${kpi.color} rounded-lg w-fit mb-3`}>
                  <span className="material-symbols-outlined text-[20px]">{kpi.icon}</span>
                </div>
                <div className="text-label-xs text-on-surface-variant uppercase tracking-wider font-semibold mb-1 leading-tight">{kpi.label}</div>
                <div className="text-2xl md:text-display-md font-black text-on-surface leading-none">{kpi.value}</div>
              </Link>
            ))}
          </div>
        )}

        {/* Quick Actions */}
        <div className="bg-surface rounded-xl border border-outline-variant shadow-sm p-4">
          <h3 className="text-label-md font-bold text-on-surface mb-3">Actions rapides</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { label: "Gérer les abonnements", icon: "card_membership", href: "/admin/subscriptions", color: "bg-primary text-on-primary" },
              { label: "Voir tous les gérants", icon: "business", href: "/admin/owners", color: "bg-surface-container text-on-surface" },
              { label: "Analytiques plateforme", icon: "bar_chart", href: "/admin/analytics", color: "bg-surface-container text-on-surface" },
            ].map((action) => (
              <Link
                key={action.label}
                href={action.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-label-sm font-semibold shadow-sm hover:opacity-90 active:scale-[0.98] transition-all ${action.color}`}
              >
                <span className="material-symbols-outlined text-[20px]">{action.icon}</span>
                {action.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Recent registrations */}
        <section className="bg-surface rounded-xl border border-outline-variant shadow-sm overflow-hidden">
          <div className="flex justify-between items-center px-4 py-4 border-b border-outline-variant">
            <div>
              <h3 className="text-label-md font-bold text-on-surface">Inscriptions récentes</h3>
              <p className="text-label-xs text-on-surface-variant mt-0.5 hidden sm:block">Derniers gérants ayant rejoint la plateforme</p>
            </div>
            <Link href="/admin/owners" className="text-label-xs text-primary font-semibold hover:underline whitespace-nowrap">
              Voir tout →
            </Link>
          </div>

          {loading ? (
            <div className="p-4">
              <CardListSkeleton count={4} />
            </div>
          ) : owners.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl text-outline">business</span>
              <p className="text-label-md">Aucun gérant inscrit pour l'instant</p>
            </div>
          ) : (
            <>
              {/* ── Mobile: Cards ── */}
              <div className="md:hidden divide-y divide-outline-variant">
                {owners.map((owner) => (
                  <div key={owner.id} className="flex items-center gap-3 p-4">
                    <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-on-primary font-bold text-label-sm flex-shrink-0">
                      {owner.name?.charAt(0) || "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-label-md font-bold text-on-surface">{owner.name}</span>
                        <StatusBadge status={owner.status || "pending"} />
                      </div>
                      <div className="text-label-xs text-on-surface-variant truncate">{owner.company || owner.email}</div>
                      <div className="text-label-xs text-on-surface-variant">{formatDate(owner.createdAt)}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <Link href="/admin/subscriptions" className="text-label-xs text-primary font-semibold">
                        {owner.status === "pending" ? "Attribuer" : "Gérer"}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {/* ── Desktop: Table ── */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-surface-container">
                      {["Gérant", "Inscription", "Statut", "Actions"].map((h) => (
                        <th key={h} className="text-left px-5 py-3 text-label-xs text-on-surface-variant uppercase tracking-wider font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {owners.map((owner) => (
                      <tr key={owner.id} className="border-t border-outline-variant hover:bg-surface-container/50 transition-colors">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-label-xs flex-shrink-0">
                              {owner.name?.charAt(0) || "?"}
                            </div>
                            <div>
                              <div className="text-label-md font-semibold text-on-surface">{owner.name}</div>
                              <div className="text-label-xs text-on-surface-variant">{owner.company || owner.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-body-sm text-on-surface-variant whitespace-nowrap">{formatDate(owner.createdAt)}</td>
                        <td className="px-5 py-4"><StatusBadge status={owner.status || "pending"} /></td>
                        <td className="px-5 py-4">
                          <div className="flex gap-3">
                            <Link href="/admin/subscriptions" className="text-label-xs text-primary font-semibold hover:underline">
                              {owner.status === "pending" ? "Attribuer un abonnement" : "Gérer"}
                            </Link>
                            <button
                              onClick={() => promptToggle(owner)}
                              disabled={actionId === owner.id}
                              className={`text-label-xs font-semibold hover:underline disabled:opacity-50 ${owner.status === "suspended" ? "text-emerald-600" : "text-on-surface-variant hover:text-error"}`}
                            >
                              {actionId === owner.id ? "…" : owner.status === "suspended" ? "Réactiver" : "Suspendre"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </main>

      <ConfirmModal
        isOpen={!!confirmTarget}
        title={confirmAction === "suspend" ? "Suspendre ce gérant" : "Réactiver ce gérant"}
        message={
          confirmAction === "suspend"
            ? `Voulez-vous suspendre ${confirmTarget?.name} ? Son accès sera bloqué immédiatement.`
            : `Voulez-vous réactiver ${confirmTarget?.name} ? Son accès sera restauré.`
        }
        confirmLabel={confirmAction === "suspend" ? "Suspendre" : "Réactiver"}
        variant={confirmAction === "suspend" ? "danger" : "primary"}
        onConfirm={handleToggleStatus}
        onCancel={() => setConfirmTarget(null)}
      />
    </>
  );
}
