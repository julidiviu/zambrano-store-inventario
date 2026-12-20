import type { ReactNode } from 'react';

type VarianteBadge = 'neutro' | 'exito' | 'alerta' | 'peligro' | 'marca' | 'digital';

const CLASES: Record<VarianteBadge, string> = {
  neutro: 'bg-fondo text-tinta-suave',
  exito: 'bg-marca-suave text-marca',
  alerta: 'bg-alerta-suave text-alerta',
  peligro: 'bg-peligro-suave text-peligro',
  marca: 'bg-marca text-white',
  digital: 'bg-digital-suave text-digital',
};

export function Badge({
  children,
  variante = 'neutro',
  className = '',
}: {
  children: ReactNode;
  variante?: VarianteBadge;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${CLASES[variante]} ${className}`}
    >
      {children}
    </span>
  );
}
