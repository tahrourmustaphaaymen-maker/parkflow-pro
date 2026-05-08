export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex">
      {/* Left panel - branding (desktop only) */}
      <div className="hidden lg:flex w-[480px] flex-col bg-primary p-12 relative overflow-hidden">
        {/* Decorative blobs */}
        <div className="absolute top-[-100px] left-[-100px] w-[400px] h-[400px] bg-white/5 rounded-full blur-3xl" />
        <div className="absolute bottom-[-80px] right-[-80px] w-[300px] h-[300px] bg-white/10 rounded-full blur-2xl" />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-16">
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
              <span className="material-symbols-outlined text-white text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                local_parking
              </span>
            </div>
            <div>
              <div className="text-white text-xl font-bold leading-none">ParkFlow Pro</div>
              <div className="text-white/60 text-xs">Plateforme de Gestion</div>
            </div>
          </div>

          <h1 className="text-white text-[40px] font-bold leading-tight mb-6">
            La gestion de parking professionnelle
          </h1>
          <p className="text-white/80 text-[17px] leading-relaxed mb-12">
            Gérez vos parkings, clients et abonnements depuis une seule plateforme. Analytiques en temps réel pour chaque site.
          </p>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-4">
            {[
              { value: "1 284+", label: "Gérants actifs" },
              { value: "42 590", label: "Clients" },
              { value: "124K DZD", label: "Revenu mensuel moy." },
              { value: "99,9%", label: "Disponibilité" },
            ].map((stat) => (
              <div key={stat.label} className="bg-white/10 rounded-xl p-4 backdrop-blur-sm border border-white/10">
                <div className="text-white text-2xl font-bold">{stat.value}</div>
                <div className="text-white/60 text-xs font-medium mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel - form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-8">
        <div className="w-full max-w-[420px]">
          {/* Mobile logo */}
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-md">
              <span className="material-symbols-outlined text-white text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                local_parking
              </span>
            </div>
            <div>
              <div className="text-primary text-lg font-bold leading-none">ParkFlow Pro</div>
              <div className="text-on-surface-variant text-xs">Plateforme de Gestion</div>
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
