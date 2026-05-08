"use client";
import { useAuth } from "@/contexts/AuthContext";

interface TopBarProps {
  title?: string;
  showSearch?: boolean;
  searchPlaceholder?: string;
  onSearch?: (value: string) => void;
  children?: React.ReactNode;
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrateur",
  owner: "Gérant",
};

export default function TopBar({
  title,
  showSearch = false,
  searchPlaceholder = "Rechercher…",
  onSearch,
  children,
}: TopBarProps) {
  const { user } = useAuth();

  return (
    <header className="bg-surface/80 backdrop-blur-md sticky top-0 z-40 border-b border-outline-variant shadow-sm h-14 md:h-16 w-full">
      <div className="flex justify-between items-center h-full px-4 md:px-gutter max-w-container_max_width mx-auto">
        {/* Left side */}
        <div className="flex items-center gap-stack-lg flex-1 min-w-0">
          {title && !showSearch && (
            <h2 className="text-headline-sm font-black text-on-surface truncate">{title}</h2>
          )}
          {showSearch && (
            <div className="relative w-full max-w-md">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                search
              </span>
              <input
                type="text"
                placeholder={searchPlaceholder}
                onChange={(e) => onSearch?.(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-surface-container-lowest border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-body-sm transition-all"
              />
            </div>
          )}
          {children}
        </div>

        {/* Right side — user avatar only */}
        <div className="flex items-center gap-3 pl-3 flex-shrink-0">
          <div className="text-right hidden sm:block">
            <p className="text-label-md font-bold text-on-surface leading-none">
              {user?.displayName || "Utilisateur"}
            </p>
            <p className="text-label-xs text-on-surface-variant capitalize">
              {ROLE_LABELS[user?.role ?? ""] || user?.role || ""}
            </p>
          </div>
          <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center font-bold text-on-primary text-label-md flex-shrink-0 border-2 border-primary/20">
            {user?.displayName?.charAt(0).toUpperCase() || "U"}
          </div>
        </div>
      </div>
    </header>
  );
}
