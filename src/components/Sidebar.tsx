"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";

interface NavItem {
  label: string;
  href: string;
  icon: string;
}

interface SidebarProps {
  navItems: NavItem[];
  role: "admin" | "owner";
}

export default function Sidebar({ navItems, role }: SidebarProps) {
  const pathname = usePathname();
  const { logOut, user } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logOut();
    router.replace("/login");
  };

  const roleLabel =
    role === "admin"
      ? "Portail Administrateur"
      : "Portail de Gestion";

  return (
    <aside className="w-[260px] h-screen sticky left-0 top-0 bg-surface border-r border-outline-variant flex flex-col gap-base p-gutter z-50 hidden md:flex">
      {/* Brand */}
      <div className="mb-stack-lg">
        <div className="flex items-center gap-base">
          <div className="w-10 h-10 bg-primary-container rounded-xl flex items-center justify-center flex-shrink-0">
            <span
              className="material-symbols-outlined text-on-primary-container"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              local_parking
            </span>
          </div>
          <div>
            <div className="text-[18px] font-bold text-primary leading-none">
              ParkFlow Pro
            </div>
            <div className="text-label-xs text-on-surface-variant mt-0.5">
              {roleLabel}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 flex flex-col gap-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors duration-200 group ${isActive
                  ? "text-primary font-bold border-r-2 border-primary bg-surface-container-low"
                  : "text-on-surface-variant hover:bg-surface-container"
                }`}
            >
              <span
                className="material-symbols-outlined"
                style={
                  isActive
                    ? { fontVariationSettings: "'FILL' 1" }
                    : undefined
                }
              >
                {item.icon}
              </span>
              <span className="text-label-md font-[inherit]">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="mt-auto pt-stack-lg border-t border-outline-variant flex flex-col gap-1">
        {role === "owner" && (
          <Link
            href="/owner/subscriptions"
            className="mb-3 w-full bg-primary text-on-primary py-2.5 rounded-lg text-label-md font-semibold shadow-sm hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            Nouvel Abonnement
          </Link>
        )}
        {user && (
          <div className="px-3 py-2 flex items-center gap-3 mb-1">
            <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center font-bold text-on-primary-container text-label-xs flex-shrink-0">
              {user.displayName?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-label-md text-on-surface truncate">{user.displayName}</div>
              <div className="text-label-xs text-on-surface-variant truncate">{user.email}</div>
            </div>
          </div>
        )}
        <Link
          href="#"
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-on-surface-variant hover:bg-surface-container"
        >
          <span className="material-symbols-outlined">settings</span>
          <span className="text-label-md">Paramètres</span>
        </Link>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-on-surface-variant hover:bg-error-container hover:text-error transition-colors text-left w-full"
        >
          <span className="material-symbols-outlined">logout</span>
          <span className="text-label-md">Déconnexion</span>
        </button>
      </div>
    </aside>
  );
}
