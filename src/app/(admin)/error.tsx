"use client";
import { useEffect } from "react";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-6 p-8">
      <div className="w-16 h-16 bg-error-container rounded-full flex items-center justify-center">
        <span className="material-symbols-outlined text-error text-3xl">error</span>
      </div>
      <div className="text-center">
        <h1 className="text-headline-md text-on-surface font-bold mb-2">Erreur de chargement</h1>
        <p className="text-body-md text-on-surface-variant max-w-md">
          {error.message || "Impossible de charger cette page. Veuillez réessayer."}
        </p>
      </div>
      <button
        onClick={reset}
        className="px-6 py-2.5 bg-primary text-on-primary rounded-xl text-label-md font-semibold hover:opacity-90 transition-all"
      >
        Réessayer
      </button>
    </div>
  );
}
