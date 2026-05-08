"use client";
import TopBar from "@/components/TopBar";
import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface Owner {
  id: string;
  status?: string;
}

interface Lot {
  ownerId: string;
  totalSpots?: number;
  occupiedSpots?: number;
}

export default function AdminAnalyticsPage() {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [mrr, setMrr] = useState(0);
  const [activePlanCount, setActivePlanCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetch() {
      try {
        const [ownersSnap, plansSnap] = await Promise.all([
          getDocs(collection(db, "owners")),
          getDocs(collection(db, "ownerPlans")),
        ]);
        setOwners(ownersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Owner, "id">) })));
        const activePlans = plansSnap.docs.map((d) => d.data()).filter((p) => p.status === "active");
        setActivePlanCount(activePlans.length);
        setMrr(activePlans.reduce((sum, p) => sum + (p.pricePerMonth || p.monthlyRate || 0), 0));
      } catch {
        setOwners([]);
      } finally {
        setLoading(false);
      }
    }
    fetch();
  }, []);

  const totalOwners = owners.length;
  const activeOwners = owners.filter((o) => o.status === "active").length;
  const pendingOwners = owners.filter((o) => o.status === "pending").length;
  const expiredOwners = owners.filter((o) => o.status === "expired").length;
  const suspendedOwners = owners.filter((o) => o.status === "suspended").length;

  return (
    <>
      <TopBar title="Analytiques" />
      <main className="p-gutter space-y-stack-lg">
        {/* KPI row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total propriétaires", value: loading ? "—" : String(totalOwners), icon: "business", color: "text-primary bg-primary/10" },
            { label: "Propriétaires actifs", value: loading ? "—" : String(activeOwners), icon: "check_circle", color: "text-emerald-700 bg-emerald-50" },
            { label: "Plans actifs", value: loading ? "—" : String(activePlanCount), icon: "card_membership", color: "text-blue-700 bg-blue-50" },
            { label: "Revenu plateforme", value: loading ? "—" : `${mrr.toLocaleString("fr-DZ")} DZD`, icon: "payments", color: "text-purple-700 bg-purple-50" },
          ].map((k) => (
            <div key={k.label} className="bg-surface border border-outline-variant rounded-xl p-4 flex items-center gap-4 shadow-sm">
              <div className={`p-2 rounded-lg ${k.color}`}>
                <span className="material-symbols-outlined">{k.icon}</span>
              </div>
              <div>
                <div className="text-label-xs text-on-surface-variant font-semibold uppercase tracking-wider">{k.label}</div>
                <div className="text-headline-sm font-black text-on-surface">{k.value}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-stack-lg">
          {/* MRR Card */}
          <div className="bg-surface border border-outline-variant rounded-xl p-stack-lg shadow-sm">
            <h3 className="text-headline-sm text-on-surface mb-5">Revenu mensuel récurrent (MRR)</h3>
            <div className="flex flex-col items-center justify-center py-8 gap-2">
              <span className="material-symbols-outlined text-4xl text-primary">payments</span>
              <div className="text-[42px] font-black text-primary leading-none">
                {loading ? "—" : mrr.toLocaleString("fr-DZ")}
              </div>
              <div className="text-label-md text-on-surface-variant font-semibold">DZD / mois</div>
              <div className="mt-4 text-label-xs text-on-surface-variant text-center">
                Basé sur {activePlanCount} abonnement{activePlanCount !== 1 ? "s" : ""} actif{activePlanCount !== 1 ? "s" : ""}
              </div>
            </div>
          </div>

          {/* Owner Status Breakdown */}
          <div className="bg-surface border border-outline-variant rounded-xl p-stack-lg shadow-sm">
            <h3 className="text-headline-sm text-on-surface mb-5">Statut des propriétaires</h3>
            {loading ? (
              <div className="flex items-center justify-center py-10 gap-3 text-on-surface-variant">
                <span className="w-5 h-5 border-2 border-outline-variant border-t-primary rounded-full animate-spin" />
                Loading…
              </div>
            ) : totalOwners === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-3 text-on-surface-variant">
                <span className="material-symbols-outlined text-3xl text-outline">bar_chart</span>
                <p className="text-label-md">No data yet</p>
              </div>
            ) : (
              <div className="space-y-5">
                {[
                  { label: "Actif", count: activeOwners, color: "bg-emerald-500", textColor: "text-emerald-700" },
                  { label: "En attente", count: pendingOwners, color: "bg-amber-400", textColor: "text-amber-700" },
                  { label: "Expiré", count: expiredOwners, color: "bg-error", textColor: "text-error" },
                  { label: "Suspendu", count: suspendedOwners, color: "bg-gray-400", textColor: "text-gray-600" },
                ].filter((item) => item.count > 0 || totalOwners === 0).map(({ label, count, color, textColor }) => {
                  const pct = totalOwners > 0 ? Math.round((count / totalOwners) * 100) : 0;
                  return (
                    <div key={label}>
                      <div className="flex justify-between items-center mb-1.5">
                        <span className="text-label-md text-on-surface">{label}</span>
                        <span className={`text-label-xs font-bold ${textColor}`}>{count} ({pct}%)</span>
                      </div>
                      <div className="h-3 w-full bg-surface-container rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}

                <div className="mt-4 pt-4 border-t border-outline-variant grid grid-cols-2 gap-4">
                  <div className="bg-surface-container rounded-xl p-3">
                    <div className="text-label-xs text-on-surface-variant mb-1">Total propriétaires</div>
                    <div className="text-headline-sm font-black text-on-surface">{totalOwners}</div>
                  </div>
                  <div className="bg-surface-container rounded-xl p-3">
                    <div className="text-label-xs text-on-surface-variant mb-1">Revenu plateforme</div>
                    <div className="text-headline-sm font-black text-primary">
                      {loading ? "—" : `${mrr.toLocaleString("fr-DZ")} DZD`}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Info card */}
        <div className="bg-surface-container rounded-xl p-stack-lg border border-outline-variant flex items-start gap-3">
          <span className="material-symbols-outlined text-primary mt-0.5">info</span>
          <div>
            <div className="text-label-md text-on-surface font-semibold">Les analytiques sont calculées à partir des données Firestore en temps réel</div>
            <div className="text-label-xs text-on-surface-variant mt-0.5">
              Les métriques de revenus et d'abonnements seront disponibles dès que les propriétaires ajoutent des parkings et des clients.
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
