'use client';

import { useEffect, useRef, useState } from 'react';
import type { ZodType } from 'zod';

export function useBorrador<T>({
  clave,
  valorInicial,
  valor,
  aplicar,
  esquema,
}: {
  clave: string;
  valorInicial: T;
  valor: T;
  aplicar: (borrador: T) => void;
  esquema: ZodType<T>;
}) {
  const [hidratado, setHidratado] = useState(false);
  const aplicarRef = useRef(aplicar);
  const esquemaRef = useRef(esquema);

  useEffect(() => {
    let cancelado = false;
    const timer = setTimeout(() => {
      if (cancelado) return;
      try {
        const crudo = window.localStorage.getItem(clave);
        if (crudo) {
          const resultado = esquemaRef.current.safeParse(JSON.parse(crudo));
          if (resultado.success) aplicarRef.current(resultado.data);
        }
      } catch {
        // Borrador inválido o almacenamiento no disponible: el formulario sigue vacío.
      }
      if (!cancelado) setHidratado(true);
    }, 0);

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [clave]);

  const serializado = JSON.stringify(valor);
  const serializadoInicial = JSON.stringify(valorInicial);

  useEffect(() => {
    if (!hidratado) return;
    try {
      if (serializado === serializadoInicial) {
        window.localStorage.removeItem(clave);
      } else {
        window.localStorage.setItem(clave, serializado);
      }
    } catch {
      // Sin almacenamiento disponible: el formulario sigue funcionando en memoria.
    }
  }, [clave, hidratado, serializado, serializadoInicial]);

  return hidratado;
}
