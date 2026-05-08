"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import BottomNav from "@/components/BottomNav";
import { useAuth } from "@/contexts/AuthContext";

const NAV_ITEMS = [
  { label: "Vue d'ensemble", href: "/admin/dashboard", icon: "dashboard" },
  { label: "Gérants", href: "/admin/owners", icon: "business" },
  { label: "Analytiques", href: "/admin/analytics", icon: "bar_chart" },
  { label: "Abonnements", href: "/admin/subscriptions", icon: "card_membership" },
  { label: "Paramètres", href: "/admin/settings", icon: "settings" },
];

const BOTTOM_NAV = [
  { label: "Tableau de bord", href: "/admin/dashboard", icon: "dashboard" },
  { label: "Gérants", href: "/admin/owners", icon: "business" },
  { label: "Analytiques", href: "/admin/analytics", icon: "bar_chart" },
  { label: "Paramètres", href: "/admin/settings", icon: "settings" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
    } else if (user.role !== "admin") {
      // Owner or any other role → send them to their own dashboard
      router.replace("/owner/dashboard");
    }
  }, [user, loading, router]);

  // Show spinner while auth resolves or while redirecting
  if (loading || !user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <span className="w-8 h-8 border-2 border-outline-variant border-t-primary rounded-full animate-spin" />
        {!loading && user && user.role !== "admin" && (
          <p className="text-label-sm text-on-surface-variant">Accès réservé aux administrateurs.</p>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar navItems={NAV_ITEMS} role="admin" />
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto pb-20 md:pb-0">
        {children}
      </div>
      <BottomNav items={BOTTOM_NAV} />
    </div>
  );
}
