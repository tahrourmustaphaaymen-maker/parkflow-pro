"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavItem {
  label: string;
  href: string;
  icon: string;
}

interface BottomNavProps {
  items: NavItem[];
}

export default function BottomNav({ items }: BottomNavProps) {
  const pathname = usePathname();
  // Limit to 4 items for mobile ergonomics
  const displayItems = items.slice(0, 4);

  return (
    <nav className="md:hidden fixed bottom-0 w-full z-50 bg-surface/95 backdrop-blur-md border-t border-outline-variant shadow-lg flex justify-around items-center h-16 safe-area-inset-bottom">
      {displayItems.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-all active:scale-90 ${
              isActive ? "text-primary" : "text-on-surface-variant"
            }`}
          >
            <div className={`p-1.5 rounded-full transition-all ${isActive ? "bg-primary/10" : ""}`}>
              <span
                className="material-symbols-outlined text-[22px]"
                style={
                  isActive
                    ? { fontVariationSettings: "'FILL' 1" }
                    : undefined
                }
              >
                {item.icon}
              </span>
            </div>
            <span className={`text-[10px] font-semibold tracking-wide ${isActive ? "font-bold" : ""}`}>
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
