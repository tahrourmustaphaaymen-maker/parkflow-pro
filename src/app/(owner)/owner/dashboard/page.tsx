"use client";
import TopBar from "@/components/TopBar";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import {
  collection, query, orderBy, onSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { formatDate, daysLeft } from "@/lib/format";

import { barColor, barTextColor } from "@/lib/utils";
import Link from "next/link";


interface ParkingLot {
  id: string;
  name: string;
  totalSpots: number;
  status: "active" | "inactive";
}

interface Customer {
  id: string;
  name: string;
  paymentStatus: "paid" | "unpaid";
  parkingLotId?: string;
  subscriptionEnd?: { seconds: number };
}

interface Sub {
  id: string;
  customerName: string;
  carPlate: string;
  endDate: { seconds: number };
  status: "active" | "expired" | "cancelled";
  monthlyRate: number;
}



export default function OwnerDashboardPage() {
  const { user } = useAuth();
  const [lots, setLots] = useState<ParkingLot[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [occupancyMap, setOccupancyMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) return;

    const lotsUnsub = onSnapshot(
      query(collection(db, "owners", user.uid, "parkingLots"), orderBy("name")),
      (snap) => {
        const newLots = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ParkingLot, "id">) }));
        setLots(newLots);
      }
    );

    const custUnsub = onSnapshot(
      collection(db, "owners", user.uid, "customers"),
      (snap) => {
        const list: Customer[] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, "id">) }));
        setCustomers(list);
        // Rebuild occupancy map from scratch using the live customer list
        const map: Record<string, number> = {};
        list.forEach((c) => {
          if (c.paymentStatus === "paid" && c.parkingLotId) {
            map[c.parkingLotId] = (map[c.parkingLotId] || 0) + 1;
          }
        });
        setOccupancyMap(map);
      }
    );

    const subsUnsub = onSnapshot(
      query(collection(db, "owners", user.uid, "subscriptions"), orderBy("endDate", "asc")),
      (snap) => setSubs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Sub, "id">) })))
    );

    setLoading(false);
    return () => { lotsUnsub(); custUnsub(); subsUnsub(); };
  }, [user]);


  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bonjour" : hour < 18 ? "Bon après-midi" : "Bonsoir";
  const firstName = user?.displayName?.split(" ")[0] || "là";

  // Derived
  const paidCount = customers.filter((c) => c.paymentStatus === "paid").length;
  const unpaidCount = customers.filter((c) => c.paymentStatus === "unpaid").length;
  const mrr = subs.filter((s) => s.status === "active").reduce((sum, s) => sum + (s.monthlyRate || 0), 0);
  const totalCapacity = lots.reduce((s, l) => s + l.totalSpots, 0);
  const totalOccupied = lots.reduce((s, l) => s + (occupancyMap[l.id] ?? 0), 0);

  // Expiring within 7 days
  const expiringSoon = subs.filter((s) => {
    if (s.status !== "active") return false;
    const d = daysLeft(s.endDate);
    return d !== null && d >= 0 && d <= 7;
  });

  const topLots = [...lots]
    .sort((a, b) => {
      const occA = occupancyMap[a.id] ?? 0;
      const occB = occupancyMap[b.id] ?? 0;
      return (occB / b.totalSpots) - (occA / a.totalSpots);
    })
    .slice(0, 4);

  return (
    <>
      <TopBar />
      <main className="p-gutter space-y-stack-lg">

        {/* Greeting */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-display-md text-on-surface">
              {greeting}, {firstName} 👋
            </h1>
            <p className="text-body-md text-on-surface-variant mt-1">
              {lots.length === 0 && !loading
                ? "Commencez par ajouter votre premier parking."
                : "Voici ce qui se passe sur votre réseau de parkings aujourd'hui."}
            </p>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Link href="/owner/parking-lots" className="flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-xl text-label-xs font-semibold hover:opacity-90 transition-all shadow-sm">
              <span className="material-symbols-outlined text-[16px]">add</span>
              Ajouter un parking
            </Link>
            <Link href="/owner/customers" className="flex items-center gap-2 px-4 py-2 bg-surface border border-outline-variant text-on-surface rounded-xl text-label-xs font-semibold hover:bg-surface-container transition-all">
              <span className="material-symbols-outlined text-[16px]">person_add</span>
              Ajouter un client
            </Link>
          </div>
        </div>

        {/* Expiring soon alert */}
        {!loading && expiringSoon.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
            <span className="material-symbols-outlined text-amber-600 mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
            <div className="flex-1">
              <div className="text-label-md font-bold text-amber-900">
                {expiringSoon.length} abonnement{expiringSoon.length > 1 ? "s" : ""} expirant dans moins de 7 jours
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {expiringSoon.map((s) => (
                  <span key={s.id} className="text-label-xs bg-white border border-amber-200 rounded-lg px-2.5 py-1 text-amber-800">
                    {s.customerName} · {daysLeft(s.endDate)}j restants
                  </span>
                ))}
              </div>
            </div>
            <Link href="/owner/subscriptions" className="text-label-xs text-amber-700 font-semibold hover:underline flex-shrink-0">
              Renouveler →
            </Link>
          </div>
        )}

        {/* KPI Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-surface border border-outline-variant rounded-xl p-4 shadow-sm animate-pulse">
                <div className="w-9 h-9 rounded-lg bg-surface-container mb-3" />
                <div className="h-2.5 w-16 rounded bg-surface-container mb-2" />
                <div className="h-7 w-12 rounded bg-surface-container mb-1" />
                <div className="h-2 w-20 rounded bg-surface-container" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {
                label: "Clients payés",
                value: String(paidCount),
                sub: `${unpaidCount} non payé${unpaidCount > 1 ? "s" : ""}`,
                icon: "group",
                iconBg: "bg-primary/10",
                iconColor: "text-primary",
                href: "/owner/customers",
              },
              {
                label: "Parkings actifs",
                value: String(lots.filter((l) => l.status === "active").length),
                sub: `${totalCapacity} places au total`,
                icon: "local_parking",
                iconBg: "bg-emerald-50",
                iconColor: "text-emerald-600",
                href: "/owner/parking-lots",
              },
              {
                label: "Revenu mensuel",
                value: `${mrr.toLocaleString("fr-DZ")} DZD`,
                sub: "depuis les plans actifs",
                icon: "payments",
                iconBg: "bg-purple-50",
                iconColor: "text-purple-600",
                href: "/owner/subscriptions",
              },
              {
                label: "Taux d'occupation",
                value: totalCapacity > 0 ? `${Math.round((totalOccupied / totalCapacity) * 100)}%` : "—",
                sub: `${totalOccupied} sur ${totalCapacity} places`,
                icon: "directions_car",
                iconBg: "bg-amber-50",
                iconColor: "text-amber-600",
                href: "/owner/parking-lots",
              },
            ].map((k) => (
              <Link key={k.label} href={k.href} className="bg-surface border border-outline-variant rounded-xl p-4 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all block">
                <div className={`p-2 ${k.iconBg} ${k.iconColor} rounded-lg w-fit mb-3`}>
                  <span className="material-symbols-outlined">{k.icon}</span>
                </div>
                <div className="text-label-xs text-on-surface-variant uppercase tracking-wider font-semibold mb-1">{k.label}</div>
                <div className="text-display-md text-on-surface">{k.value}</div>
                <div className="text-label-xs text-on-surface-variant mt-0.5">{k.sub}</div>
              </Link>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Lot Occupancy */}
          <div className="bg-surface border border-outline-variant rounded-xl p-5 shadow-sm">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-headline-sm text-on-surface">Occupation des parkings</h3>
              <Link href="/owner/parking-lots" className="text-label-xs text-primary font-semibold hover:underline">
                Gérer les parkings →
              </Link>
            </div>
            {loading ? (
              <div className="flex items-center justify-center py-10 gap-3 text-on-surface-variant">
                <span className="w-5 h-5 border-2 border-outline-variant border-t-primary rounded-full animate-spin" />
              </div>
            ) : topLots.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-3 text-on-surface-variant">
                <span className="material-symbols-outlined text-4xl text-outline">local_parking</span>
                <p className="text-label-md">Aucun parking pour l'instant</p>
                <Link href="/owner/parking-lots" className="text-label-xs text-primary font-semibold hover:underline">
                  Ajouter votre premier parking
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {topLots.map((lot) => {
                  const occupied = occupancyMap[lot.id] ?? 0;
                  const pct = lot.totalSpots > 0 ? Math.round((occupied / lot.totalSpots) * 100) : 0;
                  return (
                    <div key={lot.id}>
                      <div className="flex justify-between items-center mb-1.5">
                        <div>
                          <span className="text-label-md text-on-surface">{lot.name}</span>
                          <span className="ml-2 text-label-xs text-on-surface-variant">
                            {occupied}/{lot.totalSpots} places
                          </span>
                        </div>
                        <span className={`text-label-md font-bold ${barTextColor(pct)}`}>
                          {pct}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-surface-container rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all duration-500 ${barColor(pct)}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Unpaid Customers */}
          <div className="bg-surface border border-outline-variant rounded-xl p-5 shadow-sm">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-headline-sm text-on-surface">Clients non payés</h3>
              <Link href="/owner/subscriptions" className="text-label-xs text-primary font-semibold hover:underline">
                Attribuer des plans →
              </Link>
            </div>
            {loading ? (
              <div className="flex items-center justify-center py-10 gap-3 text-on-surface-variant">
                <span className="w-5 h-5 border-2 border-outline-variant border-t-primary rounded-full animate-spin" />
              </div>
            ) : customers.filter((c) => c.paymentStatus === "unpaid").length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-3 text-on-surface-variant">
                <span className="material-symbols-outlined text-4xl text-outline" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                <p className="text-label-md text-emerald-600 font-semibold">Tous les clients sont à jour !</p>
                <p className="text-label-xs">Excellent travail pour le suivi des abonnements</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {customers
                  .filter((c) => c.paymentStatus === "unpaid")
                  .slice(0, 8)
                  .map((c) => (
                    <div key={c.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-surface-container transition-colors">
                      <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-label-xs flex-shrink-0">
                        {c.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-label-md text-on-surface truncate">{c.name}</div>
                      </div>
                      <span className="text-label-xs px-2.5 py-1 rounded-full font-semibold border text-amber-700 bg-amber-50 border-amber-200 flex-shrink-0">
                        Non payé
                      </span>
                    </div>
                  ))}
                {customers.filter((c) => c.paymentStatus === "unpaid").length > 8 && (
                  <Link href="/owner/customers" className="block text-center text-label-xs text-primary font-semibold py-2 hover:underline">
                    +{customers.filter((c) => c.paymentStatus === "unpaid").length - 8} de plus
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

      </main>
    </>
  );
}
