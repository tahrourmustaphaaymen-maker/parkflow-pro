"use client";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import type { OwnerStatus } from "@/lib/types";

const CONTENT: Record<string, { icon: string; title: string; body: string; color: string; bg: string }> = {
  pending: {
    icon: "pending_actions",
    title: "Compte en attente d'approbation",
    body: "Votre compte a été créé et attend qu'un administrateur lui attribue un plan d'abonnement. Vous pourrez accéder à votre tableau de bord une fois approuvé.",
    color: "text-amber-700",
    bg: "bg-amber-50 border-amber-200",
  },
  expired: {
    icon: "timer_off",
    title: "Abonnement expiré",
    body: "Votre plan d'abonnement a expiré. Veuillez contacter l'administrateur de la plateforme pour renouveler votre plan et retrouver l'accès à votre tableau de bord.",
    color: "text-error",
    bg: "bg-error-container border-error/20",
  },
  suspended: {
    icon: "block",
    title: "Compte suspendu",
    body: "Votre compte a été suspendu par l'administrateur. Veuillez contacter le support pour résoudre ce problème.",
    color: "text-error",
    bg: "bg-error-container border-error/20",
  },
};

export default function OwnerGatedLayout({
  children,
  ownerStatus,
}: {
  children: React.ReactNode;
  ownerStatus?: OwnerStatus;
}) {
  const { logOut, user } = useAuth();
  const router = useRouter();

  const isBlocked = ownerStatus && ownerStatus !== "active";

  if (!isBlocked) return <>{children}</>;

  const content = CONTENT[ownerStatus!] || CONTENT.pending;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full space-y-6">
        {/* Logo */}
        <div className="text-center">
          <div className="inline-flex w-14 h-14 bg-primary-container rounded-2xl items-center justify-center mb-3">
            <span className="material-symbols-outlined text-on-primary-container text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
              local_parking
            </span>
          </div>
          <div className="text-xl font-bold text-primary">ParkFlow Pro</div>
          <div className="text-label-xs text-on-surface-variant">Portail de Gestion</div>
        </div>

        {/* Status card */}
        <div className={`rounded-2xl border p-6 text-center space-y-4 ${content.bg}`}>
          <div className={`flex justify-center`}>
            <span
              className={`material-symbols-outlined text-6xl ${content.color}`}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              {content.icon}
            </span>
          </div>
          <div>
            <h2 className={`text-[20px] font-black ${content.color} mb-2`}>{content.title}</h2>
            <p className="text-body-sm text-on-surface-variant leading-relaxed">{content.body}</p>
          </div>

          {ownerStatus === "pending" && (
            <div className="bg-white/60 rounded-xl p-4 border border-amber-100 text-left space-y-2">
              <div className="text-label-xs font-semibold text-amber-800 uppercase tracking-wider">Que se passe-t-il ensuite ?</div>
              {[
                "L'administrateur examine votre demande d'inscription",
                "Un plan d'abonnement est attribué à votre compte",
                "Votre compte est activé — vous obtenez l'accès immédiatement",
              ].map((step, i) => (
                <div key={i} className="flex items-start gap-2">
                  <div className="w-5 h-5 rounded-full bg-amber-600 text-white flex items-center justify-center flex-shrink-0 text-[10px] font-bold mt-0.5">
                    {i + 1}
                  </div>
                  <span className="text-label-xs text-amber-800">{step}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Account info */}
        {user && (
          <div className="bg-surface border border-outline-variant rounded-xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center font-bold text-on-primary-container flex-shrink-0">
              {user.displayName?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-label-md text-on-surface font-semibold">{user.displayName}</div>
              <div className="text-label-xs text-on-surface-variant truncate">{user.email}</div>
            </div>
            <button
              onClick={async () => { await logOut(); router.replace("/login"); }}
              className="text-label-xs text-on-surface-variant hover:text-error flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[16px]">logout</span>
              Déconnexion
            </button>
          </div>
        )}

        <p className="text-center text-label-xs text-on-surface-variant">
          Besoin d&apos;aide ?{" "}
          <a href="mailto:support@parkflow.pro" className="text-primary hover:underline">
            Contacter le support
          </a>
        </p>
      </div>
    </div>
  );
}
