'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { moduloDeRuta } from './modulos';

export function MarcoModulo({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const modulo = moduloDeRuta(pathname);

  return (
    <main
      data-modulo={modulo}
      className="flex min-w-0 flex-1 flex-col p-2 sm:p-3 lg:p-4"
    >
      <div className="marco-modulo flex flex-1 flex-col px-3 py-4 sm:px-4 sm:py-5 lg:px-5 lg:py-6">
        <div className="mx-auto w-full max-w-[1320px]">{children}</div>
      </div>
    </main>
  );
}
