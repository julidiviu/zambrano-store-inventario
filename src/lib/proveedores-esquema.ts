import { z } from 'zod';

export const esquemaProveedor = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, 'Ingresa el nombre del proveedor.')
    .max(150, 'El nombre del proveedor es demasiado largo.'),
  telefono: z.string().trim().max(30, 'El teléfono es demasiado largo.'),
  correo: z
    .string()
    .trim()
    .max(150, 'El correo es demasiado largo.')
    .refine(
      (valor) => !valor || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor),
      'Ingresa un correo válido.',
    ),
  direccion: z.string().trim().max(200, 'La dirección es demasiado larga.'),
});
