"use client";
import { useState, useEffect } from "react";
import TopBar from "@/components/TopBar";
import StatusBadge from "@/components/StatusBadge";
import { KpiRowSkeleton, CardListSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/Toast";
import ConfirmModal from "@/components/ConfirmModal";
import { collection, getDocs, query, orderBy, updateDoc, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";

interface Owner {
  id: string;
  name: string;
  company?: string;
  email: string;
  phone?: string;
  address?: string;
  status: string;
  activeLots?: number;
  createdAt?: { seconds: number };
}

export default function AdminOwnersPage() {
  const toast = useToast();
  const [owners, setOwners] = useState<Owner[]>([]);
  const [mrr, setMrr] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "active" | "expired" | "suspended">("all");

  // Confirm modal
  const [confirmTarget, setConfirmTarget] = useState<Owner | null>(null);
  const [confirmAction, setConfirmAction] = useState<"suspend" | "reactivate">("suspend");

  const fetchOwners = async () => {
    setLoading(true);
    try {
      const [snap, plansSnap] = await Promise.all([
        getDocs(query(collection(db, "owners"), orderBy("name"))),
        getDocs(collection(db, "ownerPlans")),
      ]);
      setOwners(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Owner, "id">) })));
      const activePlansMrr = plansSnap.docs
        .map((d) => d.data())
        .filter((p) => p.status === "active")
        .reduce((sum: number, p) => sum + (p.pricePerMonth || p.monthlyRate || 0), 0);
      setMrr(activePlansMrr);
    } catch {
      setOwners([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOwners(); }, []);

  const promptToggle = (owner: Owner) => {
    setConfirmTarget(owner);
    setConfirmAction(owner.status === "active" ? "suspend" : "reactivate");
  };

  const handleToggle = async () => {
    if (!confirmTarget) return;
    const next = confirmAction === "suspend" ? "suspended" : "active";
    const target = confirmTarget;
    setConfirmTarget(null);
    try {
      await updateDoc(doc(db, "owners", target.id), { status: next });
      setOwners((prev) => prev.map((o) => o.id === target.id ? { ...o, status: next } : o));
      toast.success(`${target.name} ${next === "suspended" ? "suspendu" : "réactivé"}`);
    } catch {
      toast.error("Une erreur est survenue");
    }
  };

  const filtered = owners.filter((o) => {
    const q = search.toLowerCase();
    const matchSearch = !q || o.name.toLowerCase().includes(q) || (o.company || "").toLowerCase().includes(q) || o.email.toLowerCase().includes(q);
    const matchFilter = filter === "all" || o.status === filter;
    return matchSearch && matchFilter;
  });

  const activeCount = owners.filter((o) => o.status === "active").length;
  const pendingCount = owners.filter((o) => o.status === "pending").length;

  const FILTERS = [
    { key: "all", label: "Tous" },
    { key: "active", label: "Actifs" },
    { key: "pending", label: "En attente" },
    { key: "expired", label: "Expirés" },
    { key: "suspended", label: "Suspendus" },
  ] as const;

  return (
    <>
      <TopBar
        title="Gérants"
        showSearch
        searchPlaceholder="Rechercher un gérant…"
        onSearch={setSearch}
      />
      <main className="p-gutter space-y-stack-lg">

        {/* KPI Row */}
        {loading ? (
          <KpiRowSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {[
              { label: "Total gérants", value: String(owners.length), icon: "business", color: "text-primary bg-primary/10" },
              { label: "Actifs", value: String(activeCount), icon: "check_circle", color: "text-emerald-700 bg-emerald-50" },
              { label: "En attente", value: String(pendingCount), icon: "pending_actions", color: "text-amber-700 bg-amber-50" },
              { label: "Revenu plateforme", value: `${mrr.toLocaleString("fr-DZ")} DZD`, icon: "payments", color: "text-primary bg-primary/10" },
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

        {/* Owners panel */}
        <div className="bg-surface rounded-xl border border-outline-variant shadow-sm overflow-hidden">

          {/* Toolbar */}
          <div className="p-4 border-b border-outline-variant space-y-3">
            {/* Filter chips */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
              {FILTERS.map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 rounded-full text-label-xs font-semibold whitespace-nowrap transition-all flex-shrink-0 ${
                    filter === key
                      ? "bg-primary text-on-primary shadow-sm"
                      : "bg-surface-container text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {label}
                  {key !== "all" && owners.filter((o) => o.status === key).length > 0 && (
                    <span className={`ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full ${filter === key ? "bg-white/20" : "bg-outline-variant/40"}`}>
                      {owners.filter((o) => o.status === key).length}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Summary line */}
            <div className="flex items-center justify-between">
              <span className="text-label-xs text-on-surface-variant">
                {filtered.length} / {owners.length} gérant{owners.length !== 1 ? "s" : ""}
              </span>
              <Link
                href="/admin/subscriptions"
                className="flex items-center gap-1 text-label-xs text-primary font-semibold"
              >
                <span className="material-symbols-outlined text-[14px]">add_card</span>
                Attribuer un plan
              </Link>
            </div>
          </div>

          {/* Content */}
          {loading ? (
            <div className="p-4">
              <CardListSkeleton count={5} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl text-outline">business</span>
              <p className="text-label-md text-center px-4">
                {search || filter !== "all" ? "Aucun gérant ne correspond à la recherche" : "Aucun gérant inscrit pour l'instant"}
              </p>
            </div>
          ) : (
            <>
              {/* ── Mobile: Contact Cards ── */}
              <div className="md:hidden divide-y divide-outline-variant">
                {filtered.map((owner) => (
                  <div key={owner.id} className="p-4 space-y-3">

                    {/* ── Row 1: Avatar + Identity + Plan badge ── */}
                    <div className="flex items-center gap-3">
                      {/* Avatar */}
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary to-primary/60 text-on-primary flex items-center justify-center font-black text-title-sm flex-shrink-0 shadow-sm">
                        {owner.name?.charAt(0)?.toUpperCase() || "?"}
                      </div>

                      {/* Name + company */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-label-md font-bold text-on-surface leading-tight">{owner.name}</span>
                          <StatusBadge status={owner.status || "pending"} />
                        </div>
                        <span className="text-label-xs text-on-surface-variant">
                          {owner.company || "Gérant de parking"}
                        </span>
                      </div>

                    </div>

                    {/* ── Row 2: Contact info chips ── */}
                    <div className="bg-surface-container rounded-xl px-3 py-2.5 space-y-2">
                      {/* Email */}
                      <div className="flex items-center gap-2.5">
                        <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <span className="material-symbols-outlined text-[13px] text-primary">mail</span>
                        </div>
                        <span className="text-label-xs text-on-surface truncate">{owner.email}</span>
                      </div>

                      {/* Phone */}
                      {owner.phone && (
                        <div className="flex items-center gap-2.5">
                          <div className="w-6 h-6 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                            <span className="material-symbols-outlined text-[13px] text-emerald-600">phone</span>
                          </div>
                          <span className="text-label-xs text-on-surface">{owner.phone}</span>
                        </div>
                      )}

                      {/* Address */}
                      {owner.address && (
                        <div className="flex items-start gap-2.5">
                          <div className="w-6 h-6 rounded-lg bg-amber-500/10 flex items-center justify-center flex-shrink-0 mt-px">
                            <span className="material-symbols-outlined text-[13px] text-amber-600">location_on</span>
                          </div>
                          <span className="text-label-xs text-on-surface leading-relaxed">{owner.address}</span>
                        </div>
                      )}
                    </div>

                    {/* ── Row 3: Actions ── */}
                    <div className="flex gap-2">
                      <Link
                        href="/admin/subscriptions"
                        className="flex-1 py-2.5 text-center text-label-xs font-bold text-primary border border-primary/30 rounded-xl hover:bg-primary/5 active:scale-95 transition-all"
                      >
                        {owner.status === "pending" ? "✚ Attribuer un plan" : "Gérer le plan"}
                      </Link>
                      {(owner.status === "active" || owner.status === "suspended") && (
                        <button
                          onClick={() => promptToggle(owner)}
                          className={`flex-1 py-2.5 text-label-xs font-bold border rounded-xl active:scale-95 transition-all ${
                            owner.status === "active"
                              ? "text-error border-error/30 hover:bg-error/5"
                              : "text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                          }`}
                        >
                          {owner.status === "active" ? "Suspendre" : "Réactiver"}
                        </button>
                      )}
                    </div>

                  </div>
                ))}
              </div>


              {/* ── Desktop: Table ── */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-surface-container">
                      {["Gérant", "Contact", "Plan", "Statut", "Actions"].map((h) => (
                        <th key={h} className="text-left px-5 py-3 text-label-xs text-on-surface-variant uppercase tracking-wider font-semibold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((owner) => (
                      <tr key={owner.id} className="border-t border-outline-variant hover:bg-surface-container/50 transition-colors">

                        {/* ── Gérant ── */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary/60 text-on-primary flex items-center justify-center font-black text-label-md flex-shrink-0 shadow-sm">
                              {owner.name?.charAt(0)?.toUpperCase() || "?"}
                            </div>
                            <div className="min-w-0">
                              <div className="text-label-md font-bold text-on-surface">{owner.name}</div>
                              <div className="text-label-xs text-on-surface-variant">{owner.company || "Gérant de parking"}</div>
                            </div>
                          </div>
                        </td>

                        {/* ── Contact ── */}
                        <td className="px-5 py-4">
                          <div className="space-y-1.5">
                            {/* Email */}
                            <div className="flex items-center gap-2">
                              <div className="w-5 h-5 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                                <span className="material-symbols-outlined text-[11px] text-primary">mail</span>
                              </div>
                              <span className="text-label-xs text-on-surface">{owner.email}</span>
                            </div>
                            {/* Phone */}
                            {owner.phone && (
                              <div className="flex items-center gap-2">
                                <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                                  <span className="material-symbols-outlined text-[11px] text-emerald-600">phone</span>
                                </div>
                                <span className="text-label-xs text-on-surface">{owner.phone}</span>
                              </div>
                            )}
                            {/* Address */}
                            {owner.address && (
                              <div className="flex items-start gap-2">
                                <div className="w-5 h-5 rounded-md bg-amber-500/10 flex items-center justify-center flex-shrink-0 mt-px">
                                  <span className="material-symbols-outlined text-[11px] text-amber-600">location_on</span>
                                </div>
                                <span className="text-label-xs text-on-surface max-w-[200px]">{owner.address}</span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* ── Statut ── */}
                        <td className="px-5 py-4">
                          <StatusBadge status={owner.status || "active"} />
                        </td>

                        {/* ── Actions ── */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <Link href="/admin/subscriptions" className="text-label-xs text-primary font-semibold hover:underline whitespace-nowrap">
                              {owner.status === "pending" ? "Attribuer un abonnement" : "Gérer l'abonnement"}
                            </Link>
                            {(owner.status === "active" || owner.status === "suspended") && (
                              <button
                                onClick={() => promptToggle(owner)}
                                className={`text-label-xs font-semibold hover:underline whitespace-nowrap ${
                                  owner.status === "active" ? "text-on-surface-variant hover:text-error" : "text-emerald-600"
                                }`}
                              >
                                {owner.status === "active" ? "Suspendre" : "Réactiver"}
                              </button>
                            )}
                          </div>
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="px-5 py-3 border-t border-outline-variant">
                  <span className="text-label-xs text-on-surface-variant">
                    Affichage de {filtered.length} sur {owners.length} gérant{owners.length !== 1 ? "s" : ""}
                  </span>
                </div>

              </div>
            </>
          )}
        </div>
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
        onConfirm={handleToggle}
        onCancel={() => setConfirmTarget(null)}
      />
    </>
  );
}
