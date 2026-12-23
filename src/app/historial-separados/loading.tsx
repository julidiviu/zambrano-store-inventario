export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando historial de separados"
      className="animate-pulse motion-reduce:animate-none"
    >
      <div className="mb-5 sm:mb-6">
        <div className="h-8 w-64 rounded-lg bg-borde/70" />
        <div className="mt-2 h-4 w-56 rounded bg-borde/50" />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="h-10 w-56 rounded-xl border border-borde bg-superficie" />
        <div className="h-10 w-[300px] rounded-xl border border-borde bg-superficie" />
      </div>

      <div className="mt-3 flex flex-wrap gap-3">
        <div className="h-10 min-w-[240px] flex-1 rounded-xl border border-borde bg-superficie" />
        <div className="h-10 w-[330px] rounded-xl border border-borde bg-superficie" />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, indice) => (
          <div key={indice} className="h-[86px] rounded-2xl border border-borde bg-superficie" />
        ))}
      </div>

      <div className="mt-4 h-96 rounded-2xl border border-borde bg-superficie" />
    </div>
  );
}
