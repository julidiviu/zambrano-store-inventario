import { and, asc, desc, eq, ilike, lt, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { clientes } from '@/db/schema';
import { TAMANO_LOTE_HISTORIAL } from '@/lib/historial';
import type {
  ClienteBasico,
  ClienteFila,
  CursorClientes,
  OrdenClientes,
  PaginaClientes,
} from '@/lib/clientes';

export async function buscarClientePorCedula(cedula: string): Promise<ClienteBasico | null> {
  const [cliente] = await db
    .select({
      nombre: clientes.nombre,
      telefono: clientes.telefono,
      correo: clientes.correo,
      direccion: clientes.direccion,
    })
    .from(clientes)
    .where(eq(clientes.cedula, cedula))
    .limit(1);

  return cliente ?? null;
}

function condicionesBusqueda(texto: string): SQL[] {
  const termino = texto.trim();
  const condiciones: SQL[] = [];

  if (termino) {
    const patron = `%${termino.replace(/[\\%_]/g, '\\$&')}%`;
    const digitos = termino.replace(/\D/g, '');
    const coincidencia = or(
      ilike(clientes.nombre, patron),
      ilike(clientes.cedula, patron),
      ilike(clientes.telefono, patron),
      ...(digitos
        ? [
            sql`regexp_replace(coalesce(${clientes.cedula}, ''), '[^0-9]', '', 'g') LIKE ${`%${digitos}%`}`,
            sql`regexp_replace(coalesce(${clientes.telefono}, ''), '[^0-9]', '', 'g') LIKE ${`%${digitos}%`}`,
          ]
        : []),
    );
    if (coincidencia) condiciones.push(coincidencia);
  }

  return condiciones;
}

export async function contarClientes({ texto = '' }: { texto?: string } = {}): Promise<number> {
  const [fila] = await db
    .select({ total: sql<string>`count(*)` })
    .from(clientes)
    .where(and(...condicionesBusqueda(texto)));
  return Number(fila?.total ?? 0);
}

export async function listarClientesTabla({
  texto = '',
  orden = 'ALFABETICO',
  cursor = null,
}: {
  texto?: string;
  orden?: OrdenClientes;
  cursor?: CursorClientes | null;
} = {}): Promise<PaginaClientes> {
  const condiciones = condicionesBusqueda(texto);

  if (cursor && cursor.orden === orden) {
    if (cursor.orden === 'RECIENTES') {
      const fechaCursor = new Date(cursor.fecha);
      const anterioridad = or(
        lt(clientes.creadoEn, fechaCursor),
        and(eq(clientes.creadoEn, fechaCursor), lt(clientes.id, cursor.id)),
      );
      if (anterioridad) condiciones.push(anterioridad);
    } else if (cursor.nombre === null) {
      condiciones.push(sql`${clientes.nombre} IS NULL AND ${clientes.id} > ${cursor.id}`);
    } else {
      condiciones.push(
        sql`(${clientes.nombre} > ${cursor.nombre} OR ${clientes.nombre} IS NULL OR (${clientes.nombre} = ${cursor.nombre} AND ${clientes.id} > ${cursor.id}))`,
      );
    }
  }

  const filas = await db
    .select({
      id: clientes.id,
      cedula: clientes.cedula,
      nombre: clientes.nombre,
      telefono: clientes.telefono,
      correo: clientes.correo,
      direccion: clientes.direccion,
      creadoEn: clientes.creadoEn,
    })
    .from(clientes)
    .where(and(...condiciones))
    .orderBy(
      ...(orden === 'RECIENTES'
        ? [desc(clientes.creadoEn), desc(clientes.id)]
        : [asc(clientes.nombre), asc(clientes.id)]),
    )
    .limit(TAMANO_LOTE_HISTORIAL + 1);

  const hayMas = filas.length > TAMANO_LOTE_HISTORIAL;
  const seleccionadas = hayMas ? filas.slice(0, TAMANO_LOTE_HISTORIAL) : filas;
  const ultima = seleccionadas.at(-1);
  const clientesPagina: ClienteFila[] = seleccionadas.map((fila) => ({
    id: fila.id,
    cedula: fila.cedula,
    nombre: fila.nombre,
    telefono: fila.telefono,
    correo: fila.correo,
    direccion: fila.direccion,
  }));

  return {
    clientes: clientesPagina,
    siguienteCursor:
      hayMas && ultima
        ? orden === 'RECIENTES'
          ? { orden: 'RECIENTES', fecha: ultima.creadoEn.toISOString(), id: ultima.id }
          : { orden: 'ALFABETICO', nombre: ultima.nombre, id: ultima.id }
        : null,
  };
}
