type Status =
  | "active"
  | "expired"
  | "suspended"
  | "pending"
  | "approved"
  | "cancelled"
  | string;

const STATUS_STYLES: Record<string, string> = {
  active: "bg-green-100 text-green-800 border-green-200",
  approved: "bg-green-100 text-green-800 border-green-200",
  paid: "bg-emerald-100 text-emerald-800 border-emerald-200",
  expired: "bg-red-100 text-red-700 border-red-200",
  suspended: "bg-red-100 text-red-700 border-red-200",
  cancelled: "bg-red-100 text-red-700 border-red-200",
  unpaid: "bg-amber-100 text-amber-800 border-amber-200",
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  inactive: "bg-gray-100 text-gray-600 border-gray-200",
};

interface StatusBadgeProps {
  status: Status;
  className?: string;
}

export default function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const styles = STATUS_STYLES[status.toLowerCase()] || "bg-gray-100 text-gray-600 border-gray-200";
  const STATUS_LABELS: Record<string, string> = {
    active: "Actif",
    approved: "Approuvé",
    paid: "Payé",
    expired: "Expiré",
    suspended: "Suspendu",
    cancelled: "Annulé",
    unpaid: "Non payé",
    pending: "En attente",
    inactive: "Inactif",
  };
  const label = STATUS_LABELS[status.toLowerCase()] ?? (status.charAt(0).toUpperCase() + status.slice(1));

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-xs font-medium border ${styles} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      {label}
    </span>
  );
}
