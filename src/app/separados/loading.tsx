export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando separados"
      className="animate-pulse motion-reduce:animate-none"
    >
      <div className="h-8 w-44 rounded-lg bg-borde/70" />
      <div className="mt-2 h-4 w-80 max-w-full rounded bg-borde/50" />
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <div className="h-10 rounded-xl border border-borde bg-superficie" />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, indice) => (
              <div
                key={indice}
                className="h-48 rounded-2xl border border-borde bg-superficie"
              />
            ))}
          </div>
        </div>
        <div className="h-[520px] rounded-2xl border border-borde bg-superficie" />
      </div>
    </div>
  );
}
