export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando proveedores"
      className="animate-pulse motion-reduce:animate-none"
    >
      <div className="mb-5 flex items-start justify-between gap-4 sm:mb-6">
        <div>
          <div className="h-8 w-40 rounded-lg bg-borde/70" />
          <div className="mt-2 h-4 w-56 rounded bg-borde/50" />
        </div>
        <div className="h-10 w-44 rounded-xl bg-borde/60" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="h-10 flex-1 rounded-xl border border-borde bg-superficie" />
        <div className="h-10 w-full rounded-xl border border-borde bg-superficie sm:w-[150px]" />
      </div>

      <div className="mt-4 h-[420px] rounded-2xl border border-borde bg-superficie" />
    </div>
  );
}
