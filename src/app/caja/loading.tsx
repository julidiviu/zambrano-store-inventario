export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando caja"
      className="animate-pulse motion-reduce:animate-none"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="h-8 w-24 rounded-lg bg-borde/70" />
          <div className="mt-2 h-4 w-48 rounded bg-borde/50" />
        </div>
        <div className="h-10 w-52 rounded-xl border border-borde bg-barra" />
      </div>

      <div className="mt-6 h-14 rounded-2xl border border-borde bg-superficie" />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="h-64 rounded-2xl border border-borde bg-superficie" />
        <div className="h-64 rounded-2xl border border-borde bg-superficie" />
      </div>
    </div>
  );
}
