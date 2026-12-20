export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando gastos"
      className="animate-pulse motion-reduce:animate-none"
    >
      <div className="mb-5 sm:mb-6">
        <div className="h-8 w-28 rounded-lg bg-borde/70" />
        <div className="mt-2 h-4 w-64 rounded bg-borde/50" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="h-[560px] rounded-2xl border border-borde bg-superficie" />
        <div>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex gap-3">
              <div className="h-10 w-[150px] rounded-xl border border-borde bg-superficie" />
              <div className="h-10 w-[150px] rounded-xl border border-borde bg-superficie" />
              <div className="h-10 w-[170px] rounded-xl border border-borde bg-superficie" />
              <div className="h-10 w-20 rounded-xl border border-borde bg-superficie" />
            </div>
            <div className="h-10 w-36 rounded-lg bg-borde/50" />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, indice) => (
              <div
                key={indice}
                className="h-24 rounded-2xl border border-borde bg-superficie"
              />
            ))}
          </div>
          <div className="mt-4 h-72 rounded-2xl border border-borde bg-superficie" />
        </div>
      </div>
    </div>
  );
}
