import { z } from 'zod';

export const esquemaCliente = z.object({
  cedula: z
    .string()
    .trim()
    .min(1, 'Ingresa la cédula del cliente.')
    .max(50, 'La cédula es demasiado larga.'),
  nombre: z
    .string()
    .trim()
    .min(1, 'Ingresa el nombre del cliente.')
    .max(150, 'El nombre es demasiado largo.'),
  telefono: z
    .string()
    .trim()
    .min(1, 'Ingresa el teléfono del cliente.')
    .max(50, 'El teléfono es demasiado largo.'),
  correo: z
    .string()
    .trim()
    .max(150, 'El correo es demasiado largo.')
    .refine(
      (valor) => !valor || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor),
      'Ingresa un correo válido.',
    ),
  direccion: z.string().trim().max(300, 'La dirección es demasiado larga.'),
});
