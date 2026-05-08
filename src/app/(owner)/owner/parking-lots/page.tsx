"use client";
import TopBar from "@/components/TopBar";
import Modal from "@/components/Modal";
import { CardListSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import {
  collection, getDocs, addDoc, updateDoc, doc, serverTimestamp, query, orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Lot {
  id: string;
  name: string;
  address: string;
  totalSpots: number;
  evSpots?: { total: number };
  accessibleSpots?: { total: number };
  status: "active" | "inactive";
}

interface Customer {
  parkingLotId?: string;
  paymentStatus: "paid" | "unpaid";
}

const EMPTY_FORM = {
  name: "",
  address: "",
  totalSpots: "",
  evTotal: "",
  adaTotal: "",
  status: "active" as "active" | "inactive",
};

function barColor(pct: number) {
  return pct >= 85 ? "bg-error" : pct >= 70 ? "bg-amber-500" : "bg-primary";
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ParkingLotsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [lots, setLots] = useState<Lot[]>([]);
  // Map: lotId → number of paid customers assigned
  const [occupancyMap, setOccupancyMap] = useState<Record<string, number>>({});

  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  // ── Fetch lots + customers in parallel ───────────────────────────────────

  const fetchAll = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [lotsSnap, customersSnap] = await Promise.all([
        getDocs(query(collection(db, "owners", user.uid, "parkingLots"), orderBy("name"))),
        getDocs(collection(db, "owners", user.uid, "customers")),
      ]);

      const fetchedLots: Lot[] = lotsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Lot, "id">),
      }));

      // Build occupancy map: count paid customers per lotId
      const map: Record<string, number> = {};
      fetchedLots.forEach((l) => (map[l.id] = 0));

      customersSnap.docs.forEach((d) => {
        const c = d.data() as Customer;
        if (c.paymentStatus === "paid" && c.parkingLotId && map[c.parkingLotId] !== undefined) {
          map[c.parkingLotId]++;
        }
      });

      setLots(fetchedLots);
      setOccupancyMap(map);
    } catch {
      setLots([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, [user]);

  // ── CRUD ──────────────────────────────────────────────────────────────────

  const openAdd = () => { setForm(EMPTY_FORM); setEditId(null); setShowModal(true); };

  const openEdit = (lot: Lot) => {
    setForm({
      name: lot.name,
      address: lot.address,
      totalSpots: String(lot.totalSpots),
      evTotal: String(lot.evSpots?.total || ""),
      adaTotal: String(lot.accessibleSpots?.total || ""),
      status: lot.status,
    });
    setEditId(lot.id);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!user || !form.name || !form.address || !form.totalSpots) return;
    setSaving(true);
    try {
      const data = {
        name: form.name,
        address: form.address,
        totalSpots: Number(form.totalSpots),
        evSpots: form.evTotal ? { total: Number(form.evTotal) } : null,
        accessibleSpots: form.adaTotal ? { total: Number(form.adaTotal) } : null,
        status: form.status,
        updatedAt: serverTimestamp(),
      };
      if (editId) {
        await updateDoc(doc(db, "owners", user.uid, "parkingLots", editId), data);
        toast.success("Parking mis à jour");
      } else {
        await addDoc(collection(db, "owners", user.uid, "parkingLots"), {
          ...data,
          createdAt: serverTimestamp(),
        });
        toast.success("Parking ajouté avec succès");
      }
      setShowModal(false);
      fetchAll();
    } catch {
      toast.error("Une erreur est survenue");
    } finally {
      setSaving(false);
    }
  };

  // ── Derived totals ────────────────────────────────────────────────────────

  const totalCapacity = lots.reduce((s, l) => s + l.totalSpots, 0);
  const totalOccupied = Object.values(occupancyMap).reduce((s, v) => s + v, 0);
  const occupancyPct = totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <TopBar title="Mes Parkings" />
      <main className="p-gutter space-y-stack-lg">

        {/* KPI row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Capacité totale", value: loading ? "—" : String(totalCapacity), icon: "garage", color: "text-primary bg-primary/10" },
            { label: "Parkings actifs", value: loading ? "—" : String(lots.filter((l) => l.status === "active").length), icon: "check_circle", color: "text-emerald-700 bg-emerald-50" },
            { label: "Taux d'occupation", value: loading ? "—" : `${occupancyPct}%`, icon: "donut_large", color: "text-amber-700 bg-amber-50" },
            { label: "Places occupées", value: loading ? "—" : String(totalOccupied), icon: "directions_car", color: "text-blue-700 bg-blue-50" },
          ].map((s) => (
            <div key={s.label} className="bg-surface border border-outline-variant rounded-xl p-4 shadow-sm flex items-center gap-3">
              <div className={`p-2 rounded-lg flex-shrink-0 ${s.color}`}>
                <span className="material-symbols-outlined text-[20px]">{s.icon}</span>
              </div>
              <div className="min-w-0">
                <div className="text-label-xs text-on-surface-variant uppercase font-semibold tracking-wider truncate">{s.label}</div>
                <div className="text-headline-sm font-black text-on-surface">{s.value}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Lots grid */}
        {loading ? (
          <CardListSkeleton count={3} />
        ) : lots.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4 bg-surface border border-outline-variant rounded-xl text-on-surface-variant">
            <div className="w-16 h-16 bg-surface-container rounded-full flex items-center justify-center">
              <span className="material-symbols-outlined text-[32px] text-outline">local_parking</span>
            </div>
            <div className="text-center">
              <p className="text-label-md font-semibold text-on-surface">Aucun parking enregistré</p>
              <p className="text-label-xs text-on-surface-variant mt-1">Ajoutez votre premier parking pour commencer</p>
            </div>
            <button
              onClick={openAdd}
              className="flex items-center gap-2 bg-primary text-on-primary px-5 py-2.5 rounded-xl text-label-sm font-semibold shadow-sm hover:opacity-90 transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              Ajouter un parking
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {lots.map((lot) => {
              const occupied = occupancyMap[lot.id] ?? 0;
              const pct = lot.totalSpots > 0 ? Math.round((occupied / lot.totalSpots) * 100) : 0;
              const available = Math.max(0, lot.totalSpots - occupied);
              const isFull = pct >= 100;

              return (
                <div key={lot.id} className="bg-surface border border-outline-variant rounded-2xl shadow-sm overflow-hidden hover:shadow-md transition-all flex flex-col">

                  {/* Card header */}
                  <div className="h-24 bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center relative flex-shrink-0">
                    <span className="text-7xl font-black text-primary/10 select-none leading-none">P</span>

                    {/* Status badge */}
                    <div className="absolute top-3 left-3">
                      <span className={`text-label-xs px-2.5 py-1 rounded-full font-semibold border flex items-center gap-1.5 ${
                        lot.status === "active"
                          ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                          : "text-gray-500 bg-gray-50 border-gray-200"
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${lot.status === "active" ? "bg-emerald-500" : "bg-gray-400"}`} />
                        {lot.status === "active" ? "Actif" : "Inactif"}
                      </span>
                    </div>

                    {/* Full badge */}
                    {isFull && (
                      <div className="absolute top-3 right-3 text-label-xs px-2.5 py-1 rounded-full font-semibold bg-error/10 text-error border border-error/20">
                        Complet
                      </div>
                    )}
                  </div>

                  {/* Card body */}
                  <div className="p-4 space-y-3 flex-1 flex flex-col">

                    {/* Name + address */}
                    <div>
                      <h3 className="text-label-md font-bold text-on-surface">{lot.name}</h3>
                      <div className="flex items-center gap-1 text-label-xs text-on-surface-variant mt-0.5">
                        <span className="material-symbols-outlined text-[14px]">location_on</span>
                        {lot.address}
                      </div>
                    </div>

                    {/* Occupation bar */}
                    <div>
                      <div className="flex justify-between items-center mb-1.5">
                        <span className="text-label-xs text-on-surface-variant font-medium">Occupation</span>
                        <div className="flex items-center gap-2">
                          <span className={`text-label-xs font-bold ${
                            pct >= 100 ? "text-error" : pct >= 85 ? "text-error" : pct >= 70 ? "text-amber-600" : "text-primary"
                          }`}>
                            {occupied} / {lot.totalSpots} places
                          </span>
                          <span className="text-label-xs text-on-surface-variant">({pct}%)</span>
                        </div>
                      </div>
                      <div className="h-2.5 w-full bg-surface-container rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barColor(pct)}`}
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                      {/* Available spots indicator */}
                      <div className="flex items-center gap-1 mt-1.5">
                        <span className={`text-label-xs font-medium ${available === 0 ? "text-error" : "text-emerald-600"}`}>
                          {available === 0 ? "Aucune place libre" : `${available} place${available > 1 ? "s" : ""} libre${available > 1 ? "s" : ""}`}
                        </span>
                        <span className="text-label-xs text-on-surface-variant">· mis à jour automatiquement</span>
                      </div>
                    </div>

                    {/* EV / ADA badges */}
                    {(lot.evSpots || lot.accessibleSpots) && (
                      <div className="flex gap-3">
                        {lot.evSpots && (
                          <div className="flex items-center gap-1.5 text-label-xs text-on-surface-variant bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                            <span className="material-symbols-outlined text-emerald-600 text-[14px]">ev_station</span>
                            {lot.evSpots.total} EV
                          </div>
                        )}
                        {lot.accessibleSpots && (
                          <div className="flex items-center gap-1.5 text-label-xs text-on-surface-variant bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full">
                            <span className="material-symbols-outlined text-blue-500 text-[14px]">accessible</span>
                            {lot.accessibleSpots.total} PMR
                          </div>
                        )}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 pt-1 mt-auto">
                      <button
                        onClick={() => openEdit(lot)}
                        className="flex-1 py-2 text-label-xs font-semibold text-primary border border-primary/30 rounded-lg hover:bg-primary/5 transition-all"
                      >
                        Modifier
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Add new lot card */}
            <button
              onClick={openAdd}
              className="border-2 border-dashed border-outline-variant rounded-2xl p-8 flex flex-col items-center justify-center gap-3 text-on-surface-variant hover:border-primary hover:text-primary hover:bg-primary/5 transition-all min-h-[240px]"
            >
              <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center">
                <span className="material-symbols-outlined text-2xl">add</span>
              </div>
              <div className="text-label-md font-semibold">Ajouter un parking</div>
              <div className="text-label-xs text-center opacity-70">Enregistrer un nouvel emplacement</div>
            </button>
          </div>
        )}

        {/* Auto-update info banner */}
        {!loading && lots.length > 0 && (
          <div className="flex items-center gap-2 text-label-xs text-on-surface-variant bg-surface border border-outline-variant rounded-xl px-4 py-3">
            <span className="material-symbols-outlined text-[16px] text-primary">info</span>
            <span>
              Le taux d'occupation est calculé <strong>automatiquement</strong> à partir des clients payants associés à chaque parking.
            </span>
          </div>
        )}
      </main>

      {/* ── Add / Edit Modal ── */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editId ? "Modifier le parking" : "Ajouter un parking"}>
        <div className="space-y-4">
          {[
            { label: "Nom du parking *", key: "name", placeholder: "ex. Centre-Ville Niveau A", type: "text" },
            { label: "Adresse *", key: "address", placeholder: "ex. 42 rue du Marché", type: "text" },
            { label: "Capacité totale (places) *", key: "totalSpots", placeholder: "100", type: "number" },
            { label: "Places recharge électrique (EV)", key: "evTotal", placeholder: "0 — optionnel", type: "number" },
            { label: "Places accessibles PMR", key: "adaTotal", placeholder: "0 — optionnel", type: "number" },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-label-sm font-semibold text-on-surface mb-1.5">{f.label}</label>
              <input
                type={f.type}
                inputMode={f.type === "number" ? "numeric" : undefined}
                placeholder={f.placeholder}
                value={form[f.key as keyof typeof form]}
                onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                className="w-full px-3 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-body-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          ))}

          {/* Occupied spots note */}
          <div className="flex items-start gap-2 bg-primary/5 border border-primary/20 rounded-xl px-3 py-2.5">
            <span className="material-symbols-outlined text-[16px] text-primary mt-0.5 flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>info</span>
            <p className="text-label-xs text-primary/80 leading-relaxed">
              Les <strong>places occupées</strong> sont calculées automatiquement selon les clients payants associés à ce parking. Aucune saisie manuelle requise.
            </p>
          </div>

          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Statut</label>
            <select
              value={form.status}
              onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as "active" | "inactive" }))}
              className="w-full px-3 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-body-sm focus:outline-none focus:border-primary"
            >
              <option value="active">Actif</option>
              <option value="inactive">Inactif</option>
            </select>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => setShowModal(false)}
              className="flex-1 py-3 border border-outline-variant rounded-xl text-label-md font-semibold text-on-surface hover:bg-surface-container transition-all"
            >
              Annuler
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !form.name || !form.address || !form.totalSpots}
              className="flex-1 py-3 bg-primary text-on-primary rounded-xl text-label-md font-semibold hover:opacity-90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving
                ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Enregistrement…</>
                : editId ? "Mettre à jour" : "Ajouter"
              }
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
