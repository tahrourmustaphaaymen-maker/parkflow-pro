"use client";
import TopBar from "@/components/TopBar";
import Modal from "@/components/Modal";
import ConfirmModal from "@/components/ConfirmModal";
import { CardListSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import {
  collection, addDoc, updateDoc, deleteDoc,
  doc, serverTimestamp, query, orderBy, onSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { formatDate, daysLeft } from "@/lib/format";


// ─── Types ───────────────────────────────────────────────────────────────────

type PayStatus = "paid" | "unpaid";

interface ParkingLot {
  id: string;
  name: string;
}

interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  carPlate: string;
  parkingLotId?: string;
  parkingLotName?: string;
  paymentStatus: PayStatus;
  subscriptionEnd?: { seconds: number };
  createdAt?: { seconds: number };
}

const EMPTY_FORM = {
  name: "",
  email: "",
  phone: "",
  carPlate: "",
  parkingLotId: "",
  parkingLotName: "",
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function CustomersPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [lots, setLots] = useState<ParkingLot[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "paid" | "unpaid">("all");

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  // Confirm delete
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);

  // ── Fetch ─────────────────────────────────────────────────────────────────


  useEffect(() => {
    if (!user) return;

    const custUnsub = onSnapshot(
      query(collection(db, "owners", user.uid, "customers"), orderBy("name")),
      (snap) => setCustomers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, "id">) })))
    );
    const lotsUnsub = onSnapshot(
      collection(db, "owners", user.uid, "parkingLots"),
      (snap) => setLots(snap.docs.map((d) => ({ id: d.id, name: d.data().name as string })))
    );
    setLoading(false);
    return () => { custUnsub(); lotsUnsub(); };
  }, [user]);


  // ── CRUD ─────────────────────────────────────────────────────────────────

  const openAdd = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (c: Customer) => {
    setEditId(c.id);
    setForm({
      name: c.name,
      email: c.email,
      phone: c.phone,
      carPlate: c.carPlate,
      parkingLotId: c.parkingLotId || "",
      parkingLotName: c.parkingLotName || "",
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!user || !form.name || !form.carPlate) return;
    setSaving(true);
    try {
      const lot = lots.find((l) => l.id === form.parkingLotId);
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        carPlate: form.carPlate.toUpperCase(),
        parkingLotId: form.parkingLotId || null,
        parkingLotName: lot?.name || form.parkingLotName || null,
      };

      if (editId) {
        await updateDoc(doc(db, "owners", user.uid, "customers", editId), payload);
        toast.success("Client mis à jour avec succès");
      } else {
        await addDoc(collection(db, "owners", user.uid, "customers"), {
          ...payload,
          paymentStatus: "unpaid",
          createdAt: serverTimestamp(),
        });
        toast.success("Client ajouté avec succès");
      }
      setShowModal(false);
      setForm(EMPTY_FORM);
      setEditId(null);
    } catch {
      toast.error("Une erreur est survenue. Veuillez réessayer.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (c: Customer) => setDeleteTarget(c);

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteDoc(doc(db, "owners", user.uid, "customers", deleteTarget.id));
      toast.success(`${deleteTarget.name} supprimé`);
    } catch {
      toast.error("Impossible de supprimer ce client");
    } finally {
      setDeleteTarget(null);
    }
  };

  // ── Filter ─────────────────────────────────────────────────────────────────

  const filtered = customers.filter((c) => {
    const matchFilter = filter === "all" || c.paymentStatus === filter;
    const q = search.toLowerCase();
    const matchSearch = !q ||
      c.name.toLowerCase().includes(q) ||
      c.carPlate.toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q) ||
      (c.phone || "").includes(q);
    return matchFilter && matchSearch;
  });

  const paidCount = customers.filter((c) => c.paymentStatus === "paid").length;
  const unpaidCount = customers.filter((c) => c.paymentStatus === "unpaid").length;

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <>
      <TopBar title="Clients" />
      <main className="p-gutter space-y-stack-lg">

        {/* KPI row */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Total", value: loading ? "—" : String(customers.length), icon: "people", color: "text-primary bg-primary/10" },
            { label: "Payés", value: loading ? "—" : String(paidCount), icon: "check_circle", color: "text-emerald-700 bg-emerald-50" },
            { label: "Non payés", value: loading ? "—" : String(unpaidCount), icon: "warning", color: "text-amber-700 bg-amber-50" },
          ].map((s) => (
            <div key={s.label} className="bg-surface border border-outline-variant rounded-xl p-3 flex items-center gap-3 shadow-sm">
              <div className={`p-1.5 rounded-lg flex-shrink-0 ${s.color}`}>
                <span className="material-symbols-outlined text-[20px]">{s.icon}</span>
              </div>
              <div className="min-w-0">
                <div className="text-label-xs text-on-surface-variant truncate">{s.label}</div>
                <div className="text-headline-sm font-black text-on-surface">{s.value}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Search + filter + add button */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">search</span>
            <input
              type="search"
              placeholder="Rechercher par nom, immatriculation…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-surface border border-outline-variant rounded-xl text-body-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="flex gap-2">
            {(["all", "paid", "unpaid"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-2 rounded-full text-label-xs font-semibold transition-all ${filter === f ? "bg-primary text-on-primary" : "bg-surface border border-outline-variant text-on-surface-variant"}`}
              >
                {f === "all" ? "Tous" : f === "paid" ? "Payé" : "Non payé"}
              </button>
            ))}
            <button
              onClick={openAdd}
              className="ml-auto flex items-center gap-1.5 bg-primary text-on-primary px-4 py-2 rounded-xl text-label-xs font-semibold shadow-sm hover:opacity-90 transition-all flex-shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">person_add</span>
              Ajouter
            </button>
          </div>
        </div>

        {/* ── Content ── */}
        {loading ? (
          <CardListSkeleton count={5} />
        ) : filtered.length === 0 ? (
          /* Empty state with CTA */
          <div className="flex flex-col items-center justify-center py-20 gap-4 text-on-surface-variant bg-surface border border-outline-variant rounded-xl">
            <div className="w-16 h-16 bg-surface-container rounded-full flex items-center justify-center">
              <span className="material-symbols-outlined text-[32px] text-outline">people</span>
            </div>
            <div className="text-center">
              <p className="text-label-md font-semibold text-on-surface">
                {search || filter !== "all" ? "Aucun résultat trouvé" : "Aucun client pour l'instant"}
              </p>
              <p className="text-label-xs text-on-surface-variant mt-1">
                {search || filter !== "all" ? "Essayez de modifier vos filtres" : "Commencez par ajouter votre premier client"}
              </p>
            </div>
            {!search && filter === "all" && (
              <button
                onClick={openAdd}
                className="flex items-center gap-2 bg-primary text-on-primary px-5 py-2.5 rounded-xl text-label-sm font-semibold shadow-sm hover:opacity-90 transition-all"
              >
                <span className="material-symbols-outlined text-[18px]">person_add</span>
                Ajouter un client
              </button>
            )}
          </div>
        ) : (
          <>
            {/* ── Mobile: Cards ── */}
            <div className="md:hidden space-y-3">
              {filtered.map((c) => {
                const days = daysLeft(c.subscriptionEnd);
                const expiringSoon = c.paymentStatus === "paid" && days !== null && days <= 7 && days >= 0;
                return (
                  <div key={c.id} className="bg-surface border border-outline-variant rounded-xl p-4 shadow-sm">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center font-bold text-on-primary text-label-sm flex-shrink-0">
                        {c.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-label-md font-bold text-on-surface">{c.name}</span>
                          {c.paymentStatus === "paid" ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Payé</span>
                          ) : (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-50 text-amber-700 border border-amber-200">Non payé</span>
                          )}
                          {expiringSoon && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-700 border border-amber-200">{days}j restants</span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1.5">
                          {c.phone && (
                            <span className="text-label-xs text-on-surface-variant flex items-center gap-1">
                              <span className="material-symbols-outlined text-[13px]">phone</span>{c.phone}
                            </span>
                          )}
                          <span className="font-mono text-label-xs bg-surface-container px-2 py-0.5 rounded border border-outline-variant">{c.carPlate}</span>
                          {c.parkingLotName && (
                            <span className="text-label-xs text-on-surface-variant flex items-center gap-1">
                              <span className="material-symbols-outlined text-[13px]">local_parking</span>{c.parkingLotName}
                            </span>
                          )}
                        </div>
                        {c.paymentStatus === "paid" && c.subscriptionEnd && (
                          <p className="text-label-xs text-on-surface-variant mt-1">
                            Abonnement jusqu'au {formatDate(c.subscriptionEnd)}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col gap-1 flex-shrink-0">
                        <button
                          onClick={() => openEdit(c)}
                          className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-primary/10 transition-all"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button
                          onClick={() => confirmDelete(c)}
                          className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container transition-all"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── Desktop: Table ── */}
            <div className="hidden md:block bg-surface border border-outline-variant rounded-xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-surface-container">
                      {["Client", "Téléphone", "Immatriculation", "Parking", "Abonnement", "Statut", "Actions"].map((h) => (
                        <th key={h} className="text-left px-4 py-3 text-label-xs text-on-surface-variant uppercase tracking-wider font-semibold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((c) => {
                      const days = daysLeft(c.subscriptionEnd);
                      const expiringSoon = c.paymentStatus === "paid" && days !== null && days <= 7 && days >= 0;
                      return (
                        <tr key={c.id} className="border-t border-outline-variant hover:bg-surface-container/50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-label-xs flex-shrink-0">
                                {c.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <div className="text-label-md text-on-surface font-semibold">{c.name}</div>
                                <div className="text-label-xs text-on-surface-variant">{c.email || "—"}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-body-sm text-on-surface-variant">{c.phone || "—"}</td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-label-xs bg-surface-container px-2 py-1 rounded border border-outline-variant">{c.carPlate}</span>
                          </td>
                          <td className="px-4 py-3 text-body-sm text-on-surface-variant">{c.parkingLotName || "—"}</td>
                          <td className="px-4 py-3">
                            {c.paymentStatus === "paid" && c.subscriptionEnd ? (
                              <div>
                                <div className="text-label-xs text-on-surface">Jusqu'au {formatDate(c.subscriptionEnd)}</div>
                                {expiringSoon && (
                                  <div className="text-label-xs text-amber-600 font-semibold">{days}j restants</div>
                                )}
                              </div>
                            ) : (
                              <span className="text-label-xs text-on-surface-variant">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {c.paymentStatus === "paid" ? (
                              <span className="inline-flex items-center gap-1 text-label-xs px-2.5 py-1 rounded-full font-semibold border text-emerald-700 bg-emerald-50 border-emerald-200">
                                <span className="material-symbols-outlined text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>Payé
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-label-xs px-2.5 py-1 rounded-full font-semibold border text-amber-700 bg-amber-50 border-amber-200">
                                <span className="material-symbols-outlined text-[13px]">warning</span>Non payé
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <button onClick={() => openEdit(c)} className="text-label-xs text-primary font-semibold hover:underline">Modifier</button>
                              <button onClick={() => confirmDelete(c)} className="text-label-xs text-on-surface-variant hover:text-error font-semibold hover:underline">Supprimer</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="px-4 py-3 border-t border-outline-variant">
                  <span className="text-label-xs text-on-surface-variant">
                    {filtered.length} sur {customers.length} client{customers.length !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* ── Add / Edit Modal ── */}
      <Modal
        isOpen={showModal}
        onClose={() => { setShowModal(false); setEditId(null); }}
        title={editId ? "Modifier le client" : "Ajouter un client"}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Nom complet *</label>
            <input
              type="text"
              placeholder="ex. Mohammed Amine"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full px-3 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-body-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Email</label>
              <input
                type="email"
                inputMode="email"
                placeholder="email@exemple.com"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-body-sm focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Téléphone</label>
              <input
                type="tel"
                inputMode="tel"
                placeholder="+213 07…"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-body-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Immatriculation *</label>
            <input
              type="text"
              placeholder="ABC-1234"
              value={form.carPlate}
              onChange={(e) => setForm((p) => ({ ...p, carPlate: e.target.value.toUpperCase() }))}
              className="w-full px-3 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-body-sm font-mono uppercase focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Parking attribué</label>
            {lots.length > 0 ? (
              <select
                value={form.parkingLotId}
                onChange={(e) => {
                  const lot = lots.find((l) => l.id === e.target.value);
                  setForm((p) => ({ ...p, parkingLotId: e.target.value, parkingLotName: lot?.name || "" }));
                }}
                className="w-full px-3 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-body-sm focus:outline-none focus:border-primary"
              >
                <option value="">— Aucun parking attribué —</option>
                {lots.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            ) : (
              <div className="px-3 py-3 bg-surface-container rounded-xl border border-outline-variant text-label-xs text-on-surface-variant">
                Aucun parking disponible — ajoutez un parking d'abord
              </div>
            )}
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={() => { setShowModal(false); setEditId(null); }}
              className="flex-1 py-3 border border-outline-variant rounded-xl text-label-md text-on-surface hover:bg-surface-container transition-all font-semibold"
            >
              Annuler
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !form.name || !form.carPlate}
              className="flex-1 py-3 bg-primary text-on-primary rounded-xl text-label-md font-semibold hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving
                ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Enregistrement…</>
                : editId ? "Sauvegarder" : "Ajouter le client"
              }
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Confirm Delete Modal ── */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Supprimer le client"
        message={`Voulez-vous vraiment supprimer "${deleteTarget?.name}" ? Cette action est irréversible.`}
        confirmLabel="Supprimer"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
