import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import path from 'path';

export const PREFIJO_FOTOS_PRODUCTOS = '/uploads/productos/';
export const MAX_BYTES_FOTO = 3 * 1024 * 1024;

export const CARPETA_FOTOS = path.join(process.cwd(), 'public', 'uploads', 'productos');

const EXTENSIONES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export type ResultadoGuardarFoto =
  | { ok: true; url: string }
  | { ok: false; error: string };

export async function guardarFotoProducto(archivo: File): Promise<ResultadoGuardarFoto> {
  const extension = EXTENSIONES[archivo.type];
  if (!extension) {
    return { ok: false, error: 'La foto debe ser JPG, PNG o WebP.' };
  }
  if (archivo.size > MAX_BYTES_FOTO) {
    return { ok: false, error: 'La foto no puede superar 3 MB.' };
  }

  try {
    await mkdir(CARPETA_FOTOS, { recursive: true });
    const nombre = `${randomUUID()}.${extension}`;
    const bytes = Buffer.from(await archivo.arrayBuffer());
    await writeFile(path.join(CARPETA_FOTOS, nombre), bytes);
    return { ok: true, url: `${PREFIJO_FOTOS_PRODUCTOS}${nombre}` };
  } catch (error) {
    console.error('No se pudo guardar la foto del producto:', error);
    return { ok: false, error: 'No se pudo guardar la foto. Intenta de nuevo.' };
  }
}

export async function eliminarFotoProducto(url: string | null) {
  if (!url || !url.startsWith(PREFIJO_FOTOS_PRODUCTOS)) return;
  const nombre = url.slice(PREFIJO_FOTOS_PRODUCTOS.length);
  if (!nombre || nombre.includes('/') || nombre.includes('\\') || nombre.includes('..')) return;

  try {
    await unlink(path.join(CARPETA_FOTOS, nombre));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('No se pudo eliminar la foto anterior del producto:', error);
    }
  }
}
