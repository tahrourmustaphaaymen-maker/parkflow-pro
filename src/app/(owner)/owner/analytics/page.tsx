"use client";
import TopBar from "@/components/TopBar";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import {
  collection, query, orderBy, onSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { formatDate } from "@/lib/format";


interface Sub {
  id: string;
  customerName: string;
  carPlate: string;
  parkingLotName?: string;
  durationMonths: number;
  monthlyRate: number;
  totalAmount: number;
  startDate: { seconds: number };
  endDate: { seconds: number };
  status: "active" | "expired" | "cancelled";
  createdAt: { seconds: number };
}

interface Customer {
  id: string;
  paymentStatus: "paid" | "unpaid";
}


function getMonthLabel(ts: { seconds: number }) {
  return new Date(ts.seconds * 1000).toLocaleDateString("fr-DZ", { month: "short", year: "2-digit" });
}

export default function OwnerAnalyticsPage() {
  const { user } = useAuth();
  const [subs, setSubs] = useState<Sub[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const subsUnsub = onSnapshot(
      query(collection(db, "owners", user.uid, "subscriptions"), orderBy("createdAt", "desc")),
      (snap) => setSubs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Sub, "id">) })))
    );
    const custUnsub = onSnapshot(
      collection(db, "owners", user.uid, "customers"),
      (snap) => {
        setCustomers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, "id">) })));
        setLoading(false);
      }
    );
    return () => { subsUnsub(); custUnsub(); };
  }, [user]);


  // ── Derived metrics ────────────────────────────────────────────────────────
  const activeSubs = subs.filter((s) => s.status === "active");
  const paidCustomers = customers.filter((c) => c.paymentStatus === "paid").length;
  const unpaidCustomers = customers.filter((c) => c.paymentStatus === "unpaid").length;
  const mrr = activeSubs.reduce((sum, s) => sum + (s.monthlyRate || 0), 0);
  const totalCollected = subs.reduce((sum, s) => sum + (s.totalAmount || 0), 0);

  // ── Monthly revenue bar chart (last 6 months) ─────────────────────────────
  const now = new Date();
  const months: { label: string; revenue: number }[] = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { label: d.toLocaleDateString("fr-DZ", { month: "short" }), revenue: 0 };
  });

  subs.forEach((s) => {
    if (!s.createdAt) return;
    const d = new Date(s.createdAt.seconds * 1000);
    const idx = months.findIndex((m) => m.label === d.toLocaleDateString("fr-DZ", { month: "short" }));
    if (idx !== -1) months[idx].revenue += s.totalAmount || 0;
  });

  const maxRevenue = Math.max(...months.map((m) => m.revenue), 1);

  // ── Top customers by payment ───────────────────────────────────────────────
  const customerRevenue: Record<string, { name: string; plate: string; total: number }> = {};
  subs.forEach((s) => {
    if (!customerRevenue[s.customerName]) {
      customerRevenue[s.customerName] = { name: s.customerName, plate: s.carPlate, total: 0 };
    }
    customerRevenue[s.customerName].total += s.totalAmount || 0;
  });
  const topCustomers = Object.values(customerRevenue)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  // ── Payment rate donut ─────────────────────────────────────────────────────
  const total = customers.length || 1;
  const paidPct = Math.round((paidCustomers / total) * 100);
  const circumference = 2 * Math.PI * 40;
  const paidArc = (paidPct / 100) * circumference;

  return (
    <>
      <TopBar title="Analytiques" />
      <main className="p-gutter space-y-stack-lg">

        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Revenu mensuel", value: loading ? "—" : `${mrr.toLocaleString("fr-DZ")} DZD`, icon: "payments", color: "text-primary bg-primary/10", sub: "des plans actifs" },
            { label: "Total collecté", value: loading ? "—" : `${totalCollected.toLocaleString("fr-DZ")} DZD`, icon: "account_balance_wallet", color: "text-emerald-700 bg-emerald-50", sub: "depuis le début" },
            { label: "Plans actifs", value: loading ? "—" : String(activeSubs.length), icon: "card_membership", color: "text-blue-700 bg-blue-50", sub: `sur ${subs.length} au total` },
            { label: "Taux de paiement", value: loading ? "—" : `${paidPct}%`, icon: "percent", color: "text-purple-700 bg-purple-50", sub: `${paidCustomers}/${total} clients` },
          ].map((k) => (
            <div key={k.label} className="bg-surface border border-outline-variant rounded-xl p-4 flex items-center gap-3 shadow-sm">
              <div className={`p-2 rounded-lg ${k.color}`}>
                <span className="material-symbols-outlined">{k.icon}</span>
              </div>
              <div>
                <div className="text-label-xs text-on-surface-variant uppercase font-semibold tracking-wider">{k.label}</div>
                <div className="text-headline-sm font-black text-on-surface">{k.value}</div>
                <div className="text-label-xs text-on-surface-variant">{k.sub}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Revenue bar chart */}
          <div className="xl:col-span-2 bg-surface border border-outline-variant rounded-xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-headline-sm text-on-surface">Aperçu des revenus</h3>
                <p className="text-label-xs text-on-surface-variant mt-0.5">Revenus mensuels des 6 derniers mois</p>
              </div>
              <span className="text-label-xs px-3 py-1 bg-primary/10 text-primary rounded-full font-semibold">
                {mrr.toLocaleString("fr-DZ")} DZD/mois actif
              </span>
            </div>
            {loading ? (
              <div className="flex items-center justify-center h-40 gap-3 text-on-surface-variant">
                <span className="w-5 h-5 border-2 border-outline-variant border-t-primary rounded-full animate-spin" />
              </div>
            ) : (
              <div className="flex items-end gap-3 h-44">
                {months.map((m) => {
                  const pct = maxRevenue > 0 ? (m.revenue / maxRevenue) * 100 : 0;
                  return (
                    <div key={m.label} className="flex-1 flex flex-col items-center gap-1.5 group">
                      <div className="text-label-xs text-primary font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                        {m.revenue > 0 ? `${m.revenue.toLocaleString("fr-DZ")} DZD` : ""}
                      </div>
                      <div className="w-full flex items-end" style={{ height: "120px" }}>
                        <div
                          className="w-full rounded-t-lg bg-primary/80 group-hover:bg-primary transition-all duration-300 min-h-[4px]"
                          style={{ height: `${Math.max(pct, 3)}%` }}
                        />
                      </div>
                      <div className="text-label-xs text-on-surface-variant font-semibold">{m.label}</div>
                      <div className="text-label-xs text-on-surface-variant">{m.revenue > 0 ? `${m.revenue.toLocaleString("fr-DZ")} DZD` : "—"}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Payment Rate Donut */}
          <div className="bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col">
            <h3 className="text-headline-sm text-on-surface mb-1">Taux de paiement</h3>
            <p className="text-label-xs text-on-surface-variant mb-6">Clients payés vs non payés</p>
            {loading ? (
              <div className="flex-1 flex items-center justify-center">
                <span className="w-5 h-5 border-2 border-outline-variant border-t-primary rounded-full animate-spin" />
              </div>
            ) : (
              <div className="flex flex-col items-center gap-6 flex-1 justify-center">
                {/* SVG donut */}
                <div className="relative">
                  <svg width="100" height="100" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" fill="none" stroke="var(--color-surface-container)" strokeWidth="12" />
                    <circle
                      cx="50" cy="50" r="40" fill="none"
                      stroke="var(--color-primary)" strokeWidth="12"
                      strokeDasharray={`${paidArc} ${circumference}`}
                      strokeLinecap="round"
                      transform="rotate(-90 50 50)"
                      className="transition-all duration-700"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className="text-[22px] font-black text-on-surface">{paidPct}%</div>
                    <div className="text-[10px] text-on-surface-variant">payés</div>
                  </div>
                </div>
                <div className="w-full space-y-2">
                  {[
                    { label: "Payés", count: paidCustomers, color: "bg-primary" },
                    { label: "Non payés", count: unpaidCustomers, color: "bg-surface-container-highest" },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                        <span className="text-label-sm text-on-surface">{item.label}</span>
                      </div>
                      <span className="text-label-sm font-semibold text-on-surface">{item.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Top Customers */}
        <div className="bg-surface border border-outline-variant rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant">
            <h3 className="text-headline-sm text-on-surface">Meilleurs clients par revenu</h3>
            <p className="text-label-xs text-on-surface-variant mt-0.5">Clients ayant généré le plus de revenus</p>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-12 gap-3 text-on-surface-variant">
              <span className="w-5 h-5 border-2 border-outline-variant border-t-primary rounded-full animate-spin" />
            </div>
          ) : topCustomers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl text-outline">people</span>
              <p className="text-label-md">Aucune donnée d'abonnement</p>
            </div>
          ) : (
            <div className="divide-y divide-outline-variant">
              {topCustomers.map((c, i) => {
                const maxTotal = topCustomers[0]?.total || 1;
                const pct = (c.total / maxTotal) * 100;
                return (
                  <div key={c.name} className="flex items-center gap-4 px-6 py-3">
                    <div className="w-6 text-label-xs text-on-surface-variant font-semibold text-center">#{i + 1}</div>
                    <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-label-xs flex-shrink-0">
                      {c.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <div>
                          <span className="text-label-md text-on-surface">{c.name}</span>
                          <span className="ml-2 font-mono text-label-xs text-on-surface-variant">{c.plate}</span>
                        </div>
                        <span className="text-label-md font-bold text-primary">{c.total.toLocaleString("fr-DZ")} DZD</span>
                      </div>
                      <div className="h-1.5 w-full bg-surface-container rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Subscription Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: "Actifs", count: activeSubs.length, icon: "check_circle", color: "text-emerald-700 bg-emerald-50 border-emerald-200" },
            { label: "Expirés", count: subs.filter((s) => s.status === "expired").length, icon: "timer_off", color: "text-error bg-error-container border-error/20" },
            { label: "Annulés", count: subs.filter((s) => s.status === "cancelled").length, icon: "cancel", color: "text-gray-600 bg-gray-50 border-gray-200" },
          ].map((item) => (
            <div key={item.label} className={`rounded-xl border p-5 flex items-center gap-4 ${item.color}`}>
              <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>{item.icon}</span>
              <div>
                <div className="text-label-xs font-semibold uppercase tracking-wider opacity-70">{item.label} Plans</div>
                <div className="text-display-md font-black">{loading ? "—" : String(item.count)}</div>
              </div>
            </div>
          ))}
        </div>

      </main>
    </>
  );
}
