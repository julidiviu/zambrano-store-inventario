import type { ReactNode } from 'react';

export function EstadoVacio({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-28 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-borde bg-fondo/60 px-4 py-6 text-center text-sm text-tinta-suave">
      {children}
    </div>
  );
}
