import { z } from 'zod';
import { METODOS_PAGO_UI, type MetodoPago } from '@/lib/pagos';

const VALORES_METODO = METODOS_PAGO_UI.map((metodo) => metodo.valor) as [
  MetodoPago,
  ...MetodoPago[],
];

const esquemaProducto = z.object({
  id: z.number().int(),
  codigo: z.string(),
  nombre: z.string(),
  categoriaId: z.number().int(),
  categoria: z.string(),
  precioVenta: z.number().int(),
  stock: z.number().int(),
  stockMinimo: z.number().int(),
  fotoUrl: z.string().nullable(),
});

const esquemaItem = z.object({
  producto: esquemaProducto,
  cantidad: z.number().int().positive(),
});

const camposBase = {
  items: z.array(esquemaItem),
  cedula: z.string(),
  nombre: z.string(),
  telefono: z.string(),
  clienteEncontrado: z.boolean().nullable(),
  descuento: z.string(),
  metodoPago: z.enum(VALORES_METODO),
};

export const esquemaBorradorVenta = z.object(camposBase);

export const esquemaBorradorSeparado = z.object({
  ...camposBase,
  correo: z.string(),
  direccion: z.string(),
  abono: z.string(),
});

export type BorradorVenta = z.infer<typeof esquemaBorradorVenta>;
export type BorradorSeparado = z.infer<typeof esquemaBorradorSeparado>;
