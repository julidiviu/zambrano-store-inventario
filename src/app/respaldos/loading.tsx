export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando respaldos"
      className="animate-pulse motion-reduce:animate-none"
    >
      <div className="mb-5 sm:mb-6">
        <div className="h-8 w-36 rounded-lg bg-borde/70" />
        <div className="mt-2 h-4 w-80 rounded bg-borde/50" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="h-72 rounded-2xl border border-borde bg-superficie" />
        <div className="h-72 rounded-2xl border border-borde bg-superficie" />
        <div className="h-32 rounded-2xl border border-borde bg-superficie lg:col-span-2" />
      </div>
    </div>
  );
}
