interface KpiCardProps {
  label: string;
  value: string;
  icon: string;
  iconBg?: string;
  iconColor?: string;
  badge?: string;
  badgeColor?: string;
  trend?: string;
  trendUp?: boolean;
}

export default function KpiCard({
  label,
  value,
  icon,
  iconBg = "bg-primary/10",
  iconColor = "text-primary",
  badge,
  badgeColor = "text-emerald-600 bg-emerald-50",
  trend,
  trendUp,
}: KpiCardProps) {
  return (
    <div className="bg-surface p-stack-lg rounded-xl border border-outline-variant shadow-sm hover:shadow-md transition-all">
      <div className="flex justify-between items-start mb-4">
        <div className={`p-2 ${iconBg} ${iconColor} rounded-lg`}>
          <span className="material-symbols-outlined">{icon}</span>
        </div>
        {badge && (
          <span className={`text-label-xs px-2 py-0.5 rounded-full font-medium ${badgeColor}`}>
            {badge}
          </span>
        )}
      </div>
      <div className="text-label-xs text-on-surface-variant uppercase tracking-wider mb-1 font-semibold">
        {label}
      </div>
      <div className="text-display-md text-on-surface">{value}</div>
      {trend && (
        <div className={`flex items-center gap-1 mt-2 text-label-xs font-semibold ${trendUp ? "text-primary" : "text-on-surface-variant"}`}>
          <span className="material-symbols-outlined text-[14px]">
            {trendUp ? "trending_up" : "trending_flat"}
          </span>
          {trend}
        </div>
      )}
    </div>
  );
}
