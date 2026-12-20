import { METODOS_PAGO_UI, type MetodoPago } from '@/lib/pagos';

type Props = {
  metodoPago: MetodoPago;
  onSeleccionar: (metodo: MetodoPago) => void;
  deshabilitado: boolean;
  etiqueta?: string;
};

export function SelectorMetodoPago({
  metodoPago,
  onSeleccionar,
  deshabilitado,
  etiqueta = 'Método de pago',
}: Props) {
  return (
    <div className="grid grid-cols-6 gap-2" role="group" aria-label={etiqueta}>
      {METODOS_PAGO_UI.map((metodo, indice) => {
        const seleccionado = metodoPago === metodo.valor;
        return (
          <button
            key={metodo.valor}
            type="button"
            onClick={() => onSeleccionar(metodo.valor)}
            disabled={deshabilitado}
            aria-pressed={seleccionado}
            className={`${
              indice < 3 ? 'col-span-2' : 'col-span-3'
            } rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:text-xs ${
              seleccionado
                ? 'border-marca bg-marca-suave text-marca'
                : 'border-borde bg-superficie text-tinta-suave hover:text-tinta'
            }`}
          >
            {metodo.etiqueta}
          </button>
        );
      })}
    </div>
  );
}
