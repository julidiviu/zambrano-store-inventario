import type { ReactNode } from 'react';

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-borde bg-superficie p-5 shadow-[0_1px_2px_rgba(28,39,35,0.04)] ${className}`}
    >
      {children}
    </section>
  );
}

export function EncabezadoPanel({
  titulo,
  detalle,
  accion,
}: {
  titulo: string;
  detalle?: string;
  accion?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[15px] font-semibold text-tinta">{titulo}</h2>
        {detalle ? <p className="mt-0.5 text-xs text-tinta-suave">{detalle}</p> : null}
      </div>
      {accion}
    </div>
  );
}
