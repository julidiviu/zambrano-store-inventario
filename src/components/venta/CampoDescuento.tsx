type Props = {
  id: string;
  valor: string;
  onCambiar: (valor: string) => void;
  deshabilitado: boolean;
  error?: string | null;
};

export function CampoDescuento({ id, valor, onCambiar, deshabilitado, error }: Props) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-xs text-tinta-suave">
          Descuento ($)
        </label>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={valor}
          onChange={(evento) => {
            const soloDigitos = evento.target.value.replace(/\D/g, '');
            onCambiar(soloDigitos === '' ? '' : String(Number(soloDigitos)));
          }}
          onFocus={() => {
            if (valor === '0') onCambiar('');
          }}
          onBlur={() => {
            if (valor === '') onCambiar('0');
          }}
          disabled={deshabilitado}
          placeholder="0"
          className="w-28 rounded-xl border border-borde bg-fondo px-3 py-1.5 text-right text-sm text-tinta outline-none transition-colors focus:border-marca disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-right text-[11px] text-peligro">
          {error}
        </p>
      ) : null}
    </>
  );
}
