import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getTableColumns, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { z } from 'zod';
import { db } from '@/db';
import {
  abonosSeparado,
  categoriasProducto,
  clientes,
  detalleSeparados,
  detalleVentas,
  gastos,
  productos,
  proveedores,
  separados,
  sesionesCaja,
  ventas,
} from '@/db/schema';
import { CARPETA_FOTOS, PREFIJO_FOTOS_PRODUCTOS } from './imagenes';
import {
  FORMATO_RESPALDO,
  nombreRespaldo,
  TABLAS_RESPALDO,
  VERSION_RESPALDO,
  type ResumenRespaldo,
  type TablaRespaldo,
} from './respaldos';

// Variables internas para aislar las pruebas sobre carpetas temporales.
const DIRECTORIO_RESPALDOS =
  process.env.RESPALDOS_DIR ?? path.join(process.cwd(), 'datos', 'respaldos');
const DIRECTORIO_FOTOS = process.env.RESPALDOS_FOTOS_DIR ?? CARPETA_FOTOS;

export const MAX_BYTES_RESPALDO = 300 * 1024 * 1024;
const MAX_BYTES_JSON = 200 * 1024 * 1024;
const MAX_BYTES_FOTO = 10 * 1024 * 1024;

type FilaRespaldo = Record<string, unknown>;

type SecuenciaRespaldo = { ultimo: number; usado: boolean };

type PaqueteRespaldo = {
  formato: typeof FORMATO_RESPALDO;
  version: typeof VERSION_RESPALDO;
  creadoEn: string;
  resumen?: ResumenRespaldo;
  secuencias: {
    ventas_numero_seq: SecuenciaRespaldo;
    separados_numero_seq: SecuenciaRespaldo;
  };
  tablas: Record<TablaRespaldo, FilaRespaldo[]>;
};

const TABLAS: { nombre: TablaRespaldo; tabla: PgTable }[] = [
  { nombre: 'proveedores', tabla: proveedores },
  { nombre: 'categorias_producto', tabla: categoriasProducto },
  { nombre: 'productos', tabla: productos },
  { nombre: 'clientes', tabla: clientes },
  { nombre: 'sesiones_caja', tabla: sesionesCaja },
  { nombre: 'gastos', tabla: gastos },
  { nombre: 'ventas', tabla: ventas },
  { nombre: 'detalle_ventas', tabla: detalleVentas },
  { nombre: 'separados', tabla: separados },
  { nombre: 'detalle_separados', tabla: detalleSeparados },
  { nombre: 'abonos_separado', tabla: abonosSeparado },
];

const TABLAS_SQL = TABLAS.map(({ nombre }) => `"${nombre}"`).join(', ');

const esquemaSecuencia = z.object({
  ultimo: z.number().int().min(1),
  usado: z.boolean(),
});

const esquemaFila = z.record(z.string(), z.unknown());

const esquemaRespaldo = z.object({
  formato: z.literal(FORMATO_RESPALDO),
  version: z.literal(VERSION_RESPALDO),
  creadoEn: z.string(),
  resumen: z.unknown().optional(),
  secuencias: z.object({
    ventas_numero_seq: esquemaSecuencia,
    separados_numero_seq: esquemaSecuencia,
  }),
  tablas: z.object({
    proveedores: z.array(esquemaFila),
    categorias_producto: z.array(esquemaFila),
    productos: z.array(esquemaFila),
    clientes: z.array(esquemaFila),
    sesiones_caja: z.array(esquemaFila),
    gastos: z.array(esquemaFila),
    ventas: z.array(esquemaFila),
    detalle_ventas: z.array(esquemaFila),
    separados: z.array(esquemaFila),
    detalle_separados: z.array(esquemaFila),
    abonos_separado: z.array(esquemaFila),
  }),
});

type TablasRespaldo = z.infer<typeof esquemaRespaldo>['tablas'];

function nombreFotoValido(valor: unknown): string | null {
  if (typeof valor !== 'string' || !valor.startsWith(PREFIJO_FOTOS_PRODUCTOS)) return null;
  const nombre = valor.slice(PREFIJO_FOTOS_PRODUCTOS.length);
  if (!/^[A-Za-z0-9-]+\.(jpg|png|webp)$/.test(nombre)) return null;
  return nombre;
}

async function leerInstantanea() {
  return db.transaction(
    async (tx) => {
      const tablas = {} as Record<TablaRespaldo, FilaRespaldo[]>;

      for (const { nombre } of TABLAS) {
        const resultado = await tx.execute(
          sql`SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS datos FROM ${sql.raw(`"${nombre}"`)} t`,
        );
        const datos = (resultado[0] as { datos?: unknown } | undefined)?.datos;
        tablas[nombre] = Array.isArray(datos) ? (datos as FilaRespaldo[]) : [];
      }

      const leerSecuencia = async (nombre: 'ventas_numero_seq' | 'separados_numero_seq') => {
        const resultado = await tx.execute(
          sql`SELECT last_value::text AS ultimo, is_called AS usado FROM ${sql.raw(`"${nombre}"`)}`,
        );
        const fila = resultado[0] as { ultimo?: string; usado?: boolean } | undefined;
        return {
          ultimo: Number(fila?.ultimo ?? 1),
          usado: fila?.usado === true,
        };
      };

      return {
        tablas,
        secuencias: {
          ventas_numero_seq: await leerSecuencia('ventas_numero_seq'),
          separados_numero_seq: await leerSecuencia('separados_numero_seq'),
        },
      };
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}

async function guardarCopiaInterna(nombre: string, bytes: Uint8Array) {
  await mkdir(/*turbopackIgnore: true*/ DIRECTORIO_RESPALDOS, { recursive: true });
  await writeFile(path.join(/* turbopackIgnore: true */ DIRECTORIO_RESPALDOS, nombre), bytes);

  const archivos = await readdir(/*turbopackIgnore: true*/ DIRECTORIO_RESPALDOS);
  await Promise.all(
    archivos
      .filter((archivo) => archivo.endsWith('.zip') && archivo !== nombre)
      .map((archivo) =>
        unlink(path.join(/* turbopackIgnore: true */ DIRECTORIO_RESPALDOS, archivo)).catch((error) => {
          console.error('No se pudo borrar una copia interna anterior:', error);
        }),
      ),
  );
}

export type ResultadoCrearRespaldo = {
  nombre: string;
  bytes: Uint8Array;
  resumen: ResumenRespaldo;
};

export async function crearRespaldo(): Promise<ResultadoCrearRespaldo> {
  await recuperarFotosPendientes();
  await limpiarDirectoriosFotosHuerfanos();
  const instantanea = await leerInstantanea();

  const fotos = new Map<string, Uint8Array>();
  for (const fila of instantanea.tablas.productos) {
    const nombreFoto = nombreFotoValido(fila.foto_url);
    if (!nombreFoto || fotos.has(nombreFoto)) continue;
    try {
      const contenido = await readFile(path.join(/* turbopackIgnore: true */ DIRECTORIO_FOTOS, nombreFoto));
      fotos.set(nombreFoto, new Uint8Array(contenido));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  const conteos = Object.fromEntries(
    TABLAS_RESPALDO.map((tabla) => [tabla, instantanea.tablas[tabla].length]),
  ) as Record<TablaRespaldo, number>;
  const resumen: ResumenRespaldo = { ...conteos, fotos: fotos.size };

  const paquete: PaqueteRespaldo = {
    formato: FORMATO_RESPALDO,
    version: VERSION_RESPALDO,
    creadoEn: new Date().toISOString(),
    resumen,
    secuencias: instantanea.secuencias,
    tablas: instantanea.tablas,
  };

  const entradas: Zippable = {
    'respaldo.json': [strToU8(JSON.stringify(paquete)), { level: 6 }],
  };
  for (const [nombreFoto, contenido] of fotos) {
    entradas[`fotos/productos/${nombreFoto}`] = [contenido, { level: 0 }];
  }

  const bytes = zipSync(entradas);
  const nombre = nombreRespaldo();
  await guardarCopiaInterna(nombre, bytes);

  return { nombre, bytes, resumen };
}

export type InfoUltimoRespaldo = { nombre: string; fecha: Date; bytes: number };

export async function obtenerUltimoRespaldo(): Promise<InfoUltimoRespaldo | null> {
  try {
    await recuperarFotosPendientes();
    await limpiarDirectoriosFotosHuerfanos();
  } catch (error) {
    console.error('No se pudieron recuperar las fotos de un respaldo pendiente:', error);
  }

  let archivos: string[];
  try {
    archivos = await readdir(/*turbopackIgnore: true*/ DIRECTORIO_RESPALDOS);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }

  const copias = await Promise.all(
    archivos
      .filter((archivo) => archivo.endsWith('.zip'))
      .map(async (nombre) => {
        const info = await stat(path.join(/* turbopackIgnore: true */ DIRECTORIO_RESPALDOS, nombre));
        return { nombre, fecha: info.mtime, bytes: info.size };
      }),
  );
  copias.sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  return copias[0] ?? null;
}

export async function leerUltimoRespaldo() {
  const info = await obtenerUltimoRespaldo();
  if (!info) return null;
  const contenido = await readFile(path.join(/* turbopackIgnore: true */ DIRECTORIO_RESPALDOS, info.nombre));
  return { nombre: info.nombre, bytes: new Uint8Array(contenido) };
}

export type ResultadoImportarRespaldo =
  | { ok: true; resumen: ResumenRespaldo }
  | { ok: false; error: string };

async function importarEnBase(paquete: PaqueteRespaldo) {
  await db.transaction(async (tx) => {
    await tx.execute(sql.raw(`TRUNCATE TABLE ${TABLAS_SQL} RESTART IDENTITY CASCADE`));

    for (const { nombre, tabla } of TABLAS) {
      const columnas = Object.values(getTableColumns(tabla))
        .map((columna) => `"${columna.name}"`)
        .join(', ');
      const filas = JSON.stringify(paquete.tablas[nombre]);

      await tx.execute(sql`
        INSERT INTO ${sql.raw(`"${nombre}"`)} (${sql.raw(columnas)})
        OVERRIDING SYSTEM VALUE
        SELECT ${sql.raw(columnas)}
        FROM jsonb_populate_recordset(NULL::${sql.raw(`"${nombre}"`)}, ${filas}::jsonb)
      `);

      await tx.execute(
        sql.raw(`
          SELECT setval(
            pg_get_serial_sequence('${nombre}', 'id'),
            COALESCE(MAX(id), 1),
            MAX(id) IS NOT NULL
          ) FROM "${nombre}"
        `),
      );
    }

    const { ventas_numero_seq, separados_numero_seq } = paquete.secuencias;
    await tx.execute(
      sql.raw(
        `SELECT setval('ventas_numero_seq', ${ventas_numero_seq.ultimo}, ${ventas_numero_seq.usado})`,
      ),
    );
    await tx.execute(
      sql.raw(
        `SELECT setval('separados_numero_seq', ${separados_numero_seq.ultimo}, ${separados_numero_seq.usado})`,
      ),
    );
  });
}

const NOMBRE_MARCADOR_FOTOS = '.fotos-pendientes.json';
const PREFIJO_FOTOS_PREPARADAS = '.respaldo-nuevo-';
const PREFIJO_FOTOS_ANTERIORES = '.respaldo-anterior-';

function rutaMarcadorFotos() {
  return path.join(DIRECTORIO_RESPALDOS, NOMBRE_MARCADOR_FOTOS);
}

async function existeDirectorio(ruta: string) {
  try {
    const info = await stat(/* turbopackIgnore: true */ ruta);
    return info.isDirectory();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

async function completarIntercambioFotos(id: string) {
  const directorioPadre = path.dirname(DIRECTORIO_FOTOS);
  const directorioPreparado = path.join(directorioPadre, `${PREFIJO_FOTOS_PREPARADAS}${id}`);
  const directorioAnterior = path.join(directorioPadre, `${PREFIJO_FOTOS_ANTERIORES}${id}`);

  if (await existeDirectorio(directorioPreparado)) {
    if (await existeDirectorio(directorioAnterior)) {
      await rm(/* turbopackIgnore: true */ directorioAnterior, { recursive: true, force: true });
    }

    let movioAnterior = false;
    try {
      await rename(/* turbopackIgnore: true */ DIRECTORIO_FOTOS, directorioAnterior);
      movioAnterior = true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    try {
      await rename(/* turbopackIgnore: true */ directorioPreparado, DIRECTORIO_FOTOS);
    } catch (error) {
      if (movioAnterior) {
        await rename(/* turbopackIgnore: true */ directorioAnterior, DIRECTORIO_FOTOS).catch(() => {});
      }
      throw error;
    }
  } else if (
    !(await existeDirectorio(DIRECTORIO_FOTOS)) &&
    (await existeDirectorio(directorioAnterior))
  ) {
    await rename(/* turbopackIgnore: true */ directorioAnterior, DIRECTORIO_FOTOS);
  }

  await rm(/* turbopackIgnore: true */ directorioAnterior, { recursive: true, force: true });
}

async function recuperarFotosPendientes() {
  const marcador = rutaMarcadorFotos();
  let contenido: string;
  try {
    contenido = await readFile(/* turbopackIgnore: true */ marcador, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw error;
  }

  const datos = JSON.parse(contenido) as { id?: unknown };
  if (typeof datos.id !== 'string' || !/^[A-Za-z0-9-]+$/.test(datos.id)) {
    throw new Error('El marcador de fotos pendientes no es válido.');
  }

  await completarIntercambioFotos(datos.id);
  await unlink(/* turbopackIgnore: true */ marcador).catch((error) => {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  });
}

async function limpiarDirectoriosFotosHuerfanos() {
  const directorioPadre = path.dirname(DIRECTORIO_FOTOS);
  let archivos: string[];
  try {
    archivos = await readdir(/* turbopackIgnore: true */ directorioPadre);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw error;
  }

  const hayFotosActuales = await existeDirectorio(DIRECTORIO_FOTOS);
  for (const archivo of archivos) {
    const ruta = path.join(/* turbopackIgnore: true */ directorioPadre, archivo);
    if (archivo.startsWith(PREFIJO_FOTOS_PREPARADAS)) {
      await rm(/* turbopackIgnore: true */ ruta, { recursive: true, force: true }).catch((error) => {
        console.error('No se pudo borrar una carpeta temporal de fotos:', error);
      });
    } else if (archivo.startsWith(PREFIJO_FOTOS_ANTERIORES)) {
      if (!hayFotosActuales) {
        await rename(/* turbopackIgnore: true */ ruta, DIRECTORIO_FOTOS);
        return;
      }
      await rm(/* turbopackIgnore: true */ ruta, { recursive: true, force: true }).catch((error) => {
        console.error('No se pudo borrar una carpeta anterior de fotos:', error);
      });
    }
  }
}

async function prepararFotos(fotos: Map<string, Uint8Array>) {
  const directorioPadre = path.dirname(DIRECTORIO_FOTOS);
  await mkdir(/*turbopackIgnore: true*/ directorioPadre, { recursive: true });

  const id = randomUUID();
  const directorioPreparado = path.join(directorioPadre, `${PREFIJO_FOTOS_PREPARADAS}${id}`);

  await mkdir(/*turbopackIgnore: true*/ directorioPreparado, { recursive: true });
  try {
    for (const [nombreFoto, contenido] of fotos) {
      await writeFile(
        path.join(/* turbopackIgnore: true */ directorioPreparado, nombreFoto),
        contenido,
      );
    }
  } catch (error) {
    await rm(/* turbopackIgnore: true */ directorioPreparado, { recursive: true, force: true }).catch(
      () => {},
    );
    throw error;
  }

  return {
    async descartar() {
      await rm(/* turbopackIgnore: true */ directorioPreparado, {
        recursive: true,
        force: true,
      }).catch(() => {});
    },
    async aplicar() {
      await mkdir(/* turbopackIgnore: true */ DIRECTORIO_RESPALDOS, { recursive: true });
      const marcador = rutaMarcadorFotos();
      await writeFile(/* turbopackIgnore: true */ marcador, JSON.stringify({ id }));
      await completarIntercambioFotos(id);
      await unlink(/* turbopackIgnore: true */ marcador).catch((error) => {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          console.error('No se pudo borrar el marcador de fotos pendientes:', error);
        }
      });
    },
  };
}

export async function importarRespaldo(bytes: Uint8Array): Promise<ResultadoImportarRespaldo> {
  if (bytes.byteLength === 0) {
    return { ok: false, error: 'El archivo está vacío.' };
  }
  if (bytes.byteLength > MAX_BYTES_RESPALDO) {
    return {
      ok: false,
      error: 'El archivo supera el tamaño máximo permitido (300 MB).',
    };
  }

  let entradas: Record<string, Uint8Array>;
  try {
    entradas = unzipSync(bytes, {
      filter: (archivo) =>
        (archivo.name === 'respaldo.json' && archivo.originalSize <= MAX_BYTES_JSON) ||
        (archivo.name.startsWith('fotos/productos/') && archivo.originalSize <= MAX_BYTES_FOTO),
    });
  } catch {
    return { ok: false, error: 'El archivo no es una copia de seguridad de este sistema.' };
  }

  const json = entradas['respaldo.json'];
  if (!json) {
    return { ok: false, error: 'El archivo no es una copia de seguridad de este sistema.' };
  }

  let crudo: unknown;
  try {
    crudo = JSON.parse(strFromU8(json));
  } catch {
    return { ok: false, error: 'La copia de seguridad está incompleta o dañada.' };
  }

  if (typeof crudo !== 'object' || crudo === null) {
    return { ok: false, error: 'El archivo no es una copia de seguridad de este sistema.' };
  }
  const encabezado = crudo as { formato?: unknown; version?: unknown };
  if (encabezado.formato !== FORMATO_RESPALDO) {
    return { ok: false, error: 'El archivo no es una copia de seguridad de este sistema.' };
  }
  if (encabezado.version !== VERSION_RESPALDO) {
    return { ok: false, error: 'La copia fue creada con una versión incompatible del sistema.' };
  }

  const resultado = esquemaRespaldo.safeParse(crudo);
  if (!resultado.success) {
    return { ok: false, error: 'La copia de seguridad está incompleta o dañada.' };
  }

  const paquete: PaqueteRespaldo = {
    formato: FORMATO_RESPALDO,
    version: VERSION_RESPALDO,
    creadoEn: resultado.data.creadoEn,
    secuencias: resultado.data.secuencias,
    tablas: resultado.data.tablas as TablasRespaldo,
  };

  const fotos = new Map<string, Uint8Array>();
  for (const fila of paquete.tablas.productos) {
    const nombreFoto = nombreFotoValido(fila.foto_url);
    if (!nombreFoto || fotos.has(nombreFoto)) continue;
    const contenido = entradas[`fotos/productos/${nombreFoto}`];
    if (contenido) fotos.set(nombreFoto, contenido);
  }

  try {
    await recuperarFotosPendientes();
    await limpiarDirectoriosFotosHuerfanos();
  } catch (error) {
    console.error('No se pudo recuperar el estado de fotos de un respaldo anterior:', error);
    return {
      ok: false,
      error: 'No se pudo recuperar una importación anterior de fotos. Intenta de nuevo.',
    };
  }

  let fotosPreparadas: Awaited<ReturnType<typeof prepararFotos>>;
  try {
    fotosPreparadas = await prepararFotos(fotos);
  } catch (error) {
    console.error('No se pudieron preparar las fotos del respaldo:', error);
    return { ok: false, error: 'No se pudieron preparar las fotos de la copia.' };
  }

  try {
    await importarEnBase(paquete);
  } catch (error) {
    await fotosPreparadas.descartar();
    console.error('No se pudo importar el respaldo en la base de datos:', error);
    return {
      ok: false,
      error: 'La copia no se pudo importar: el contenido no es válido para la base de datos. No se modificó nada.',
    };
  }

  try {
    await fotosPreparadas.aplicar();
  } catch (error) {
    console.error('Se importaron los datos, pero no se pudieron aplicar las fotos:', error);
    return {
      ok: false,
      error:
        'Los datos se importaron, pero no se pudieron reemplazar las fotos. Vuelve a intentar la importación para completar el cambio.',
    };
  }

  const nombreCopia = nombreRespaldo();
  try {
    await guardarCopiaInterna(nombreCopia, bytes);
  } catch (error) {
    console.error('No se pudo guardar la copia interna tras importar:', error);
  }

  const conteos = Object.fromEntries(
    TABLAS_RESPALDO.map((tabla) => [tabla, paquete.tablas[tabla].length]),
  ) as Record<TablaRespaldo, number>;

  return {
    ok: true,
    resumen: { ...conteos, fotos: fotos.size },
  };
}

async function vaciarDirectorio(directorio: string) {
  let archivos: string[];
  try {
    archivos = await readdir(/*turbopackIgnore: true*/ directorio);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw error;
  }
  await Promise.all(
    archivos.map((archivo) => rm(path.join(/* turbopackIgnore: true */ directorio, archivo), { recursive: true, force: true })),
  );
}

export type ResultadoEliminarTodo =
  | { ok: true }
  | { ok: false; error: string };

export async function eliminarTodosLosDatos(): Promise<ResultadoEliminarTodo> {
  await db.transaction(async (tx) => {
    await tx.execute(sql.raw(`TRUNCATE TABLE ${TABLAS_SQL} RESTART IDENTITY CASCADE`));
    await tx.execute(sql.raw('ALTER SEQUENCE ventas_numero_seq RESTART WITH 1'));
    await tx.execute(sql.raw('ALTER SEQUENCE separados_numero_seq RESTART WITH 1'));
  });

  try {
    await vaciarDirectorio(DIRECTORIO_FOTOS);
    await vaciarDirectorio(DIRECTORIO_RESPALDOS);
    const directorioPadreFotos = path.dirname(DIRECTORIO_FOTOS);
    const archivosPadre = await readdir(/* turbopackIgnore: true */ directorioPadreFotos).catch(
      (error) => {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
        throw error;
      },
    );
    await Promise.all(
      archivosPadre
        .filter(
          (archivo) =>
            archivo.startsWith(PREFIJO_FOTOS_PREPARADAS) ||
            archivo.startsWith(PREFIJO_FOTOS_ANTERIORES),
        )
        .map((archivo) =>
          rm(path.join(/* turbopackIgnore: true */ directorioPadreFotos, archivo), {
            recursive: true,
            force: true,
          }),
        ),
    );
  } catch (error) {
    console.error('Se eliminaron los datos, pero no todos los archivos:', error);
    return {
      ok: false,
      error: 'Se eliminaron los datos, pero no se pudieron borrar todos los archivos. Intenta de nuevo.',
    };
  }

  return { ok: true };
}
