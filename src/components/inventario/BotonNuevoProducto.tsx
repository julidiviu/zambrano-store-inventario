'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ModalProducto } from './ModalProducto';
import type { CategoriaProducto } from '@/lib/productos';
import type { ProveedorOpcion } from '@/lib/proveedores';

export function BotonNuevoProducto({
  categorias,
  proveedores,
}: {
  categorias: CategoriaProducto[];
  proveedores: ProveedorOpcion[];
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex items-center gap-2 rounded-xl bg-marca-solida px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-marca-oscura"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        Nuevo producto
      </button>

      {abierto ? (
        <ModalProducto
          modo="crear"
          categorias={categorias}
          proveedores={proveedores}
          onClose={() => setAbierto(false)}
          onGuardado={() => {
            setAbierto(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
