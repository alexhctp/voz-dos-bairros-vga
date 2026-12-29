export default function PublicLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6 space-y-3"
    >
      <p className="font-medium m-0">Carregando dados públicos de Varginha…</p>
      <progress aria-label="Carregando página" className="w-full h-2" />
    </div>
  );
}
