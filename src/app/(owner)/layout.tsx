"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import BottomNav from "@/components/BottomNav";
import OwnerGatedLayout from "@/components/OwnerGatedLayout";
import { useAuth } from "@/contexts/AuthContext";

const NAV_ITEMS = [
  { label: "Tableau de bord", href: "/owner/dashboard", icon: "dashboard" },
  { label: "Parkings", href: "/owner/parking-lots", icon: "local_parking" },
  { label: "Clients", href: "/owner/customers", icon: "group" },
  { label: "Abonnements", href: "/owner/subscriptions", icon: "card_membership" },
  { label: "Analytiques", href: "/owner/analytics", icon: "bar_chart" },
  { label: "Paramètres", href: "/owner/settings", icon: "settings" },
];

const BOTTOM_NAV = [
  { label: "Accueil", href: "/owner/dashboard", icon: "dashboard" },
  { label: "Parkings", href: "/owner/parking-lots", icon: "local_parking" },
  { label: "Clients", href: "/owner/customers", icon: "group" },
  { label: "Abonnements", href: "/owner/subscriptions", icon: "card_membership" },
  { label: "Plus", href: "/owner/analytics", icon: "more_horiz" },
];

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
    } else if (user.role === "admin") {
      // Admin tried to access owner area → send them back
      router.replace("/admin/dashboard");
    }
  }, [user, loading, router]);

  // Spinner while auth resolves or while redirecting
  if (loading || !user || user.role === "admin") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <span className="w-8 h-8 border-2 border-outline-variant border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  // Owner pending/suspended gate
  const ownerStatus = user.ownerStatus;
  if (user.role === "owner" && ownerStatus !== "active") {
    return <OwnerGatedLayout ownerStatus={ownerStatus}>{children}</OwnerGatedLayout>;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar navItems={NAV_ITEMS} role="owner" />
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto pb-20 md:pb-0">
        {children}
      </div>
      <BottomNav items={BOTTOM_NAV} />
    </div>
  );
}
