"use client";
import TopBar from "@/components/TopBar";
import Modal from "@/components/Modal";
import ConfirmModal from "@/components/ConfirmModal";
import { KpiRowSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import {
  collection, addDoc, updateDoc,
  doc, serverTimestamp, Timestamp, query, orderBy, onSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { addMonths, formatDate, daysLeft } from "@/lib/format";


// ─── Types ────────────────────────────────────────────────────────────────────

type SubStatus = "active" | "expired" | "cancelled";

interface Customer {
  id: string;
  name: string;
  email?: string;
  carPlate: string;
  parkingLotName?: string;
  paymentStatus: "paid" | "unpaid";
  subscriptionEnd?: { seconds: number };
}

interface Subscription {
  id: string;
  customerId: string;
  customerName: string;
  carPlate: string;
  parkingLotName?: string;
  durationMonths: number;
  monthlyRate: number;
  totalAmount: number;
  startDate: { seconds: number };
  endDate: { seconds: number };
  status: SubStatus;
  createdAt: { seconds: number };
}

// ─── Constants ────────────────────────────────────────────────────────────────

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
};

// ─── Helpers ─────────────────────────────────────────────────────────────────


// ─── Component ────────────────────────────────────────────────────────────────

export default function OwnerSubscriptionsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [subs, setSubs] = useState<Subscription[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "active" | "expired" | "cancelled">("all");
  const [search, setSearch] = useState("");

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [duration, setDuration] = useState(1);
  const [monthlyRate, setMonthlyRate] = useState(50);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split("T")[0]);

  // Cancel confirm
  const [cancelTarget, setCancelTarget] = useState<Subscription | null>(null);

  // ── Fetch ─────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!user) return;

    const subsUnsub = onSnapshot(
      query(collection(db, "owners", user.uid, "subscriptions"), orderBy("createdAt", "desc")),
      async (snap) => {
        const fetchedSubs: Subscription[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Subscription, "id">),
        }));
        // Auto-expire client-side
        const now = Date.now();
        for (const sub of fetchedSubs) {
          if (sub.status === "active" && sub.endDate.seconds * 1000 < now) {
            await updateDoc(doc(db, "owners", user.uid, "subscriptions", sub.id), { status: "expired" });
            await updateDoc(doc(db, "owners", user.uid, "customers", sub.customerId), { paymentStatus: "unpaid" });
            sub.status = "expired";
          }
        }
        setSubs(fetchedSubs);
        setLoading(false);
      }
    );

    const custUnsub = onSnapshot(
      query(collection(db, "owners", user.uid, "customers"), orderBy("name")),
      (snap) => setCustomers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, "id">) })))
    );

    return () => { subsUnsub(); custUnsub(); };
  }, [user]);


  // ── Assign Plan ───────────────────────────────────────────────────────────

  const openAssign = (customer?: Customer) => {
    setSelectedCustomer(customer || null);
    setDuration(1);
    setMonthlyRate(50);
    setStartDate(new Date().toISOString().split("T")[0]);
    setShowModal(true);
  };

  const handleAssign = async () => {
    if (!user || !selectedCustomer) return;
    setSaving(true);
    try {
      const start = new Date(startDate);
      const end = addMonths(start, duration);
      const total = monthlyRate * duration;

      // Create subscription record
      await addDoc(collection(db, "owners", user.uid, "subscriptions"), {
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.name,
        carPlate: selectedCustomer.carPlate,
        parkingLotName: selectedCustomer.parkingLotName || null,
        durationMonths: duration,
        monthlyRate,
        totalAmount: total,
        startDate: Timestamp.fromDate(start),
        endDate: Timestamp.fromDate(end),
        status: "active",
        createdAt: serverTimestamp(),
      });

      // Mark customer as PAID with end date
      await updateDoc(doc(db, "owners", user.uid, "customers", selectedCustomer.id), {
        paymentStatus: "paid",
        subscriptionEnd: Timestamp.fromDate(end),
      });

      setShowModal(false);
      setSelectedCustomer(null);
      toast.success(`Abonnement activé pour ${selectedCustomer.name}`);
    } catch {
      toast.error("Impossible d'activer l'abonnement");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (sub: Subscription) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, "owners", user.uid, "subscriptions", sub.id), { status: "cancelled" });
      await updateDoc(doc(db, "owners", user.uid, "customers", sub.customerId), { paymentStatus: "unpaid" });
      toast.success(`Abonnement de ${sub.customerName} annulé`);
    } catch {
      toast.error("Impossible d'annuler cet abonnement");
    } finally {
      setCancelTarget(null);
    }
  };

  // ── Derived stats ─────────────────────────────────────────────────────────

  const filtered = subs.filter((s) => {
    const matchFilter = filter === "all" || s.status === filter;
    const q = search.toLowerCase();
    const matchSearch = !q ||
      s.customerName.toLowerCase().includes(q) ||
      s.carPlate.toLowerCase().includes(q);
    return matchFilter && matchSearch;
  });

  const activeCount = subs.filter((s) => s.status === "active").length;
  const expiredCount = subs.filter((s) => s.status === "expired").length;
  const mrr = subs.filter((s) => s.status === "active").reduce((sum, s) => sum + (s.monthlyRate || 0), 0);

  // Customers without an active subscription
  const unpaidCustomers = customers.filter((c) => c.paymentStatus === "unpaid");

  const startPreview = new Date(startDate);
  const endPreview = addMonths(startPreview, duration);

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <TopBar title="Abonnements" />
      <main className="p-gutter space-y-stack-lg">

        {/* ── KPI Row ── */}
        {loading ? (
          <KpiRowSkeleton count={4} />
        ) : (() => {
          const totalRevenue = subs.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
          const avgPlan = subs.length > 0 ? Math.round(totalRevenue / subs.length) : 0;
          return (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              {[
                { label: "Actifs", value: String(activeCount), icon: "check_circle", color: "text-emerald-700 bg-emerald-50" },
                { label: "Expirés", value: String(expiredCount), icon: "timer_off", color: "text-error bg-error-container" },
                { label: "Revenu mensuel", value: `${mrr.toLocaleString("fr-DZ")} DZD`, icon: "payments", color: "text-primary bg-primary/10" },
                { label: "Total collecté", value: `${totalRevenue.toLocaleString("fr-DZ")} DZD`, icon: "account_balance_wallet", color: "text-purple-700 bg-purple-50" },
              ].map((k) => (
                <div key={k.label} className="bg-surface border border-outline-variant rounded-xl p-4 flex items-center gap-3 shadow-sm">
                  <div className={`p-2 rounded-lg flex-shrink-0 ${k.color}`}>
                    <span className="material-symbols-outlined text-[20px]">{k.icon}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-label-xs text-on-surface-variant uppercase font-semibold tracking-wider truncate">{k.label}</div>
                    <div className="text-headline-sm font-black text-on-surface truncate">{k.value}</div>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}

        {/* ── Unpaid alert ── */}
        {!loading && unpaidCustomers.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-amber-600 flex-shrink-0">warning</span>
              <div className="flex-1 min-w-0">
                <div className="text-label-md font-bold text-amber-900">
                  {unpaidCustomers.length} client{unpaidCustomers.length > 1 ? "s" : ""} sans abonnement actif
                </div>
                <p className="text-label-xs text-amber-700 mt-0.5">Attribuez un plan pour les marquer comme payés</p>
              </div>
              <button
                onClick={() => openAssign()}
                className="flex-shrink-0 px-3 py-1.5 bg-amber-600 text-white rounded-lg text-label-xs font-semibold hover:bg-amber-700 whitespace-nowrap"
              >
                + Attribuer
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {unpaidCustomers.map((c) => (
                <button
                  key={c.id}
                  onClick={() => openAssign(c)}
                  className="flex items-center gap-1.5 bg-white border border-amber-200 rounded-lg px-3 py-1.5 text-label-xs font-semibold text-amber-800 hover:bg-amber-100 transition-all"
                >
                  <span className="material-symbols-outlined text-[14px]">add_card</span>
                  {c.name} · {c.carPlate}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Subscriptions Panel ── */}
        <div className="bg-surface border border-outline-variant rounded-xl shadow-sm overflow-hidden">

          {/* Toolbar */}
          <div className="p-4 border-b border-outline-variant space-y-3">
            {/* Search */}
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
              <input
                type="search"
                placeholder="Nom ou immatriculation…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-surface-container border border-outline-variant rounded-xl text-body-sm focus:outline-none focus:border-primary"
              />
            </div>

            {/* Filter chips + CTA */}
            <div className="flex items-center gap-2">
              <div className="flex gap-2 overflow-x-auto scrollbar-none flex-1">
                {([["all", "Tous"], ["active", "Actifs"], ["expired", "Expirés"], ["cancelled", "Annulés"]] as const).map(([f, label]) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-3 py-1.5 rounded-full text-label-xs font-semibold whitespace-nowrap flex-shrink-0 transition-all ${
                      filter === f ? "bg-primary text-on-primary shadow-sm" : "bg-surface-container text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => openAssign()}
                className="flex items-center gap-1.5 bg-primary text-on-primary px-3 py-2 rounded-xl text-label-xs font-bold hover:opacity-90 flex-shrink-0"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
                <span className="hidden sm:inline">Attribuer</span>
              </button>
            </div>
          </div>

          {/* Content */}
          {loading ? (
            <div className="p-4 space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-surface-container rounded-xl p-4 space-y-3 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-outline-variant/40" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 bg-outline-variant/40 rounded w-1/2" />
                      <div className="h-2.5 bg-outline-variant/30 rounded w-1/3" />
                    </div>
                    <div className="w-14 h-6 bg-outline-variant/30 rounded-full" />
                  </div>
                  <div className="h-2 bg-outline-variant/20 rounded w-full" />
                  <div className="h-2 bg-outline-variant/20 rounded w-2/3" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl text-outline">card_membership</span>
              <p className="text-label-md text-center px-4">
                {search || filter !== "all" ? "Aucun abonnement ne correspond au filtre" : "Aucun abonnement pour l'instant"}
              </p>
              {!search && filter === "all" && (
                <button onClick={() => openAssign()} className="text-label-xs text-primary font-semibold hover:underline">
                  Attribuer un premier plan →
                </button>
              )}
            </div>
          ) : (
            <>
              {/* ── Mobile: Cards ── */}
              <div className="md:hidden divide-y divide-outline-variant">
                {filtered.map((s) => {
                  const days = daysLeft(s.endDate);
                  const isExpired = s.status === "expired" || (days !== null && days < 0);
                  const warnSoon = !isExpired && days !== null && days <= 7;
                  return (
                    <div key={s.id} className="p-4 space-y-3">

                      {/* Row 1: Avatar + name + status */}
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary/60 text-on-primary flex items-center justify-center font-black text-label-sm flex-shrink-0 shadow-sm">
                          {s.customerName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-label-md font-bold text-on-surface">{s.customerName}</div>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="font-mono text-[11px] bg-surface-container px-2 py-0.5 rounded border border-outline-variant text-on-surface">
                              {s.carPlate}
                            </span>
                            {s.parkingLotName && (
                              <span className="text-label-xs text-on-surface-variant flex items-center gap-1">
                                <span className="material-symbols-outlined text-[11px]">local_parking</span>
                                {s.parkingLotName}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className={`text-label-xs px-2.5 py-1 rounded-full font-bold border flex-shrink-0 ${STATUS_STYLES[s.status]}`}>
                          {s.status === "active" ? "Actif" : s.status === "expired" ? "Expiré" : "Annulé"}
                        </span>
                      </div>

                      {/* Row 2: Info pills */}
                      <div className="bg-surface-container rounded-xl px-3 py-2.5 space-y-2">
                        {/* Period */}
                        <div className="flex items-center gap-2.5">
                          <div className="w-5 h-5 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <span className="material-symbols-outlined text-[11px] text-primary">calendar_month</span>
                          </div>
                          <span className="text-label-xs text-on-surface">
                            {formatDate(s.startDate)} → {formatDate(s.endDate)}
                            <span className="text-on-surface-variant ml-1">({s.durationMonths} mois)</span>
                          </span>
                        </div>
                        {/* Days left */}
                        <div className="flex items-center gap-2.5">
                          <div className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 ${isExpired ? "bg-error/10" : warnSoon ? "bg-amber-500/10" : "bg-emerald-500/10"}`}>
                            <span className={`material-symbols-outlined text-[11px] ${isExpired ? "text-error" : warnSoon ? "text-amber-600" : "text-emerald-600"}`}>schedule</span>
                          </div>
                          {isExpired ? (
                            <span className="text-label-xs font-semibold text-error">Expiré</span>
                          ) : days !== null ? (
                            <span className={`text-label-xs font-semibold ${warnSoon ? "text-amber-600" : "text-emerald-600"}`}>
                              {days} jour{days > 1 ? "s" : ""} restant{days > 1 ? "s" : ""}
                              {warnSoon && <span className="ml-1.5 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full border border-amber-200">Bientôt</span>}
                            </span>
                          ) : <span className="text-label-xs text-on-surface-variant">—</span>}
                        </div>
                        {/* Price */}
                        <div className="flex items-center justify-between pt-2 border-t border-outline-variant/50">
                          <span className="text-label-xs text-on-surface-variant">{s.monthlyRate.toLocaleString("fr-DZ")} DZD/mois</span>
                          <span className="text-label-md font-black text-primary">{s.totalAmount.toLocaleString("fr-DZ")} DZD</span>
                        </div>
                      </div>

                      {/* Row 3: Actions */}
                      {s.status !== "cancelled" && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => openAssign(customers.find((c) => c.id === s.customerId))}
                            className="flex-1 py-2.5 text-label-xs font-bold text-primary border border-primary/30 rounded-xl hover:bg-primary/5 active:scale-95 transition-all"
                          >
                            Renouveler
                          </button>
                          {s.status === "active" && (
                            <button
                              onClick={() => setCancelTarget(s)}
                              className="flex-1 py-2.5 text-label-xs font-bold text-error border border-error/30 rounded-xl hover:bg-error/5 active:scale-95 transition-all"
                            >
                              Annuler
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
                      {["Client", "Parking / Plaque", "Période", "Jours restants", "Tarif", "Statut", "Actions"].map((h) => (
                        <th key={h} className="text-left px-4 py-3 text-label-xs text-on-surface-variant uppercase tracking-wider font-semibold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((s) => {
                      const days = daysLeft(s.endDate);
                      const isExpired = s.status === "expired" || (days !== null && days < 0);
                      const warnSoon = !isExpired && days !== null && days <= 7;
                      return (
                        <tr key={s.id} className="border-t border-outline-variant hover:bg-surface-container/50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-primary/60 text-on-primary flex items-center justify-center font-black text-[11px] flex-shrink-0">
                                {s.customerName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                              </div>
                              <span className="text-label-md font-semibold text-on-surface">{s.customerName}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="space-y-1">
                              <span className="font-mono text-label-xs bg-surface-container px-2 py-0.5 rounded border border-outline-variant">{s.carPlate}</span>
                              {s.parkingLotName && (
                                <div className="text-label-xs text-on-surface-variant flex items-center gap-1">
                                  <span className="material-symbols-outlined text-[11px]">local_parking</span>
                                  {s.parkingLotName}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-label-xs text-on-surface whitespace-nowrap">
                              {formatDate(s.startDate)} → {formatDate(s.endDate)}
                            </div>
                            <div className="text-label-xs text-on-surface-variant">{s.durationMonths} mois</div>
                          </td>
                          <td className="px-4 py-3">
                            {isExpired ? (
                              <span className="text-label-xs font-semibold text-error">Expiré</span>
                            ) : days !== null ? (
                              <span className={`text-label-xs font-semibold ${warnSoon ? "text-amber-600" : "text-emerald-600"}`}>
                                {days}j restants
                                {warnSoon && <span className="ml-1 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full border border-amber-200">Bientôt</span>}
                              </span>
                            ) : "—"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-label-xs text-on-surface-variant">{s.monthlyRate.toLocaleString("fr-DZ")} DZD/mois</div>
                            <div className="text-label-md font-black text-primary">{s.totalAmount.toLocaleString("fr-DZ")} DZD</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-label-xs px-2.5 py-1 rounded-full font-semibold border ${STATUS_STYLES[s.status]}`}>
                              {s.status === "active" ? "Actif" : s.status === "expired" ? "Expiré" : "Annulé"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex gap-2">
                              {(s.status === "active" || s.status === "expired" || s.status === "cancelled") && (
                                <button
                                  onClick={() => openAssign(customers.find((c) => c.id === s.customerId))}
                                  className="text-label-xs text-primary font-semibold hover:underline"
                                >
                                  Renouveler
                                </button>
                              )}
                              {s.status === "active" && (
                                <button
                                  onClick={() => setCancelTarget(s)}
                                  className="text-label-xs text-on-surface-variant hover:text-error font-semibold hover:underline"
                                >
                                  Annuler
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
                    {filtered.length} sur {subs.length} abonnement{subs.length !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {/* ── Assign Plan Modal ── */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Attribuer un plan d'abonnement">
        <div className="space-y-5">
          {/* Customer selector */}
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-2">Sélectionner un client *</label>
            <div className="max-h-44 overflow-y-auto border border-outline-variant rounded-xl divide-y divide-outline-variant">
              {customers.length === 0 ? (
                <p className="p-4 text-label-xs text-on-surface-variant text-center">Aucun client pour l&apos;instant — ajoutez des clients d&apos;abord</p>
              ) : customers.map((c) => {
                const hasPlan = subs.some((s) => s.customerId === c.id && s.status === "active");
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCustomer(c)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-surface-container transition-colors ${selectedCustomer?.id === c.id ? "bg-primary/5 border-l-4 border-primary" : ""}`}
                  >
                    <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-label-xs flex-shrink-0">
                      {c.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-label-md text-on-surface">{c.name}</div>
                      <div className="text-label-xs text-on-surface-variant">{c.carPlate} {c.parkingLotName ? `· ${c.parkingLotName}` : ""}</div>
                    </div>
                    <span className={`text-label-xs px-2 py-0.5 rounded-full font-semibold border flex-shrink-0 ${hasPlan ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-amber-700 bg-amber-50 border-amber-200"}`}>
                      {hasPlan ? "Payé" : "Non payé"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Duration */}
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-2">Durée *</label>
            <div className="grid grid-cols-4 gap-2">
              {DURATIONS.map((d) => (
                <button
                  key={d.months}
                  type="button"
                  onClick={() => setDuration(d.months)}
                  className={`py-2.5 rounded-xl border-2 transition-all text-center text-label-xs font-semibold ${duration === d.months ? "border-primary bg-primary/5 text-primary" : "border-outline-variant text-on-surface-variant hover:border-primary/40"}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Monthly rate */}
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-2">Tarif mensuel (DZD) *</label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={monthlyRate}
              onChange={(e) => setMonthlyRate(Number(e.target.value))}
              className="w-full px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-body-sm focus:outline-none focus:border-primary"
            />
          </div>

          {/* Start date */}
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-2">Date de début</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-body-sm focus:outline-none focus:border-primary"
            />
          </div>

          {/* Summary */}
          {selectedCustomer && (
            <div className="bg-surface-container rounded-xl p-4 border border-outline-variant space-y-2">
              <div className="text-label-xs text-on-surface-variant uppercase font-semibold tracking-wider mb-2">Récapitulatif</div>
              {[
                ["Client", selectedCustomer.name],
                ["Immatriculation", selectedCustomer.carPlate],
                ["Durée", `${duration} mois`],
                ["Période", `${formatDate({ seconds: startPreview.getTime() / 1000 })} → ${formatDate({ seconds: endPreview.getTime() / 1000 })}`],
              ].map(([label, val]) => (
                <div key={label} className="flex justify-between text-label-sm">
                  <span className="text-on-surface-variant">{label}</span>
                  <span className="text-on-surface font-semibold">{val}</span>
                </div>
              ))}
              <div className="flex justify-between text-label-sm border-t border-outline-variant pt-2 mt-1">
                <span className="text-on-surface font-semibold">Montant total</span>
                <span className="text-primary font-black text-[18px]">{(monthlyRate * duration).toLocaleString("fr-DZ")} DZD</span>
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
              disabled={saving || !selectedCustomer}
              className="flex-1 py-2.5 bg-primary text-on-primary rounded-xl text-label-md font-semibold hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving ? (
                <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Activation…</>
              ) : (
                <><span className="material-symbols-outlined text-[18px]">check_circle</span>Confirmer & Marquer payé</>
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Cancel Confirm Modal ── */}
      <ConfirmModal
        isOpen={!!cancelTarget}
        title="Annuler l'abonnement"
        message={`Voulez-vous vraiment annuler l'abonnement de ${cancelTarget?.customerName} ? Il sera marqué comme non payé.`}
        confirmLabel="Annuler l'abonnement"
        variant="warning"
        onConfirm={() => cancelTarget && handleCancel(cancelTarget)}
        onCancel={() => setCancelTarget(null)}
      />
    </>
  );
}
