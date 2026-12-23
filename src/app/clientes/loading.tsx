export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando clientes"
      className="animate-pulse motion-reduce:animate-none"
    >
      <div className="mb-5 sm:mb-6">
        <div className="h-8 w-40 rounded-lg bg-borde/70" />
        <div className="mt-2 h-4 w-64 rounded bg-borde/50" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="h-10 flex-1 rounded-xl border border-borde bg-superficie" />
        <div className="flex items-center gap-2">
          <div className="h-4 w-12 rounded bg-borde/50" />
          <div className="h-10 flex-1 rounded-xl border border-borde bg-superficie sm:w-[170px] sm:flex-none" />
        </div>
      </div>

      <div className="mt-4 h-[420px] rounded-2xl border border-borde bg-superficie" />
    </div>
  );
}
