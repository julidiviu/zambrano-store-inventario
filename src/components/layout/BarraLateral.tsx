import { ListaNavegacion } from './navegacion';
import { BotonTema } from './BotonTema';

export function BarraLateral() {
  return (
    <aside className="hidden w-64 shrink-0 flex-col gap-6 border-r border-borde bg-barra px-4 py-5 md:sticky md:top-0 md:flex md:h-screen md:overflow-y-auto">
      <div className="flex items-center gap-3 px-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-marca-solida text-lg font-semibold text-white">
          I
        </div>
        <div className="leading-tight">
          <p className="text-[15px] font-semibold text-tinta">Inventario</p>
          <p className="text-xs text-tinta-suave">Zambrano Store</p>
        </div>
      </div>

      <ListaNavegacion />

      <div className="mt-auto border-t border-borde px-1 pt-4">
        <BotonTema mostrarTexto />
      </div>
    </aside>
  );
}
