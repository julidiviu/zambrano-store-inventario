export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Cargando resumen" className="animate-pulse motion-reduce:animate-none">
      <div className="h-8 w-32 rounded-lg bg-borde/70" />
      <div className="mt-2 h-4 w-72 rounded bg-borde/50" />
      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1.8fr]">
        <div className="h-44 rounded-2xl border border-borde bg-superficie" />
        <div className="h-44 rounded-2xl border border-borde bg-superficie" />
      </div>
      <div className="mt-5 h-80 rounded-2xl border border-borde bg-superficie" />
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="h-64 rounded-2xl border border-borde bg-superficie" />
        <div className="h-64 rounded-2xl border border-borde bg-superficie" />
      </div>
      <div className="mt-5 h-64 rounded-2xl border border-borde bg-superficie" />
    </div>
  );
}
