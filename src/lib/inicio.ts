import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { categoriasProducto, productos, ventas } from '@/db/schema';
import { etiquetaDiaSemana } from './formato';

export type PuntoGrafica = {
  etiqueta: string;
  valor: number;
  detalle: string;
};

export type SerieVentas = {
  puntos: PuntoGrafica[];
  hayVentas: boolean;
};

export type ResumenVentasHoy = {
  total: number;
  transacciones: number;
  ticketPromedio: number;
};

export type ProductoStockBajo = {
  id: number;
  codigo: string;
  nombre: string;
  fotoUrl: string | null;
  stock: number;
  stockMinimo: number;
  categoria: string;
};

export type SeparadoPorVencer = {
  id: number;
  cliente: string;
  productos: string;
  saldoPendiente: number;
  fechaVencimiento: Date;
  diasRestantes: number;
};

export type ProductoVendido = {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  unidades: number;
  ingresos: number;
};

export type ResumenProductosVendidos = {
  hayVentas: boolean;
  top: ProductoVendido[];
  menos: ProductoVendido[];
};

export async function obtenerResumenVentasHoy(): Promise<ResumenVentasHoy> {
  const [fila] = await db
    .select({
      total: sql<number>`coalesce(sum(${ventas.total}), 0)::int`,
      transacciones: sql<number>`count(*)::int`,
    })
    .from(ventas)
    .where(
      sql`(${ventas.fecha} AT TIME ZONE 'America/Bogota')::date = (now() AT TIME ZONE 'America/Bogota')::date`,
    );

  const total = Number(fila?.total ?? 0);
  const transacciones = Number(fila?.transacciones ?? 0);

  return {
    total,
    transacciones,
    ticketPromedio: transacciones > 0 ? Math.round(total / transacciones) : 0,
  };
}

export async function obtenerVentasPorHoraHoy(): Promise<SerieVentas> {
  const horaExpr = sql<number>`extract(hour from (${ventas.fecha} AT TIME ZONE 'America/Bogota'))::int`;

  const filas = await db
    .select({
      hora: horaExpr,
      total: sql<number>`coalesce(sum(${ventas.total}), 0)::int`,
    })
    .from(ventas)
    .where(
      sql`(${ventas.fecha} AT TIME ZONE 'America/Bogota')::date = (now() AT TIME ZONE 'America/Bogota')::date`,
    )
    .groupBy(horaExpr)
    .orderBy(horaExpr);

  const totalesPorHora = new Map(filas.map((f) => [Number(f.hora), Number(f.total)]));
  const horasConDatos = [...totalesPorHora.keys()];
  const horaInicio = horasConDatos.length > 0 ? Math.min(8, ...horasConDatos) : 8;
  const horaFin = horasConDatos.length > 0 ? Math.max(21, ...horasConDatos) : 21;

  const puntos: PuntoGrafica[] = [];
  for (let hora = horaInicio; hora <= horaFin; hora++) {
    puntos.push({
      etiqueta: `${hora}h`,
      valor: totalesPorHora.get(hora) ?? 0,
      detalle: `${hora}:00 a ${hora}:59`,
    });
  }

  return { puntos, hayVentas: filas.length > 0 };
}

export async function obtenerVentasUltimos7Dias(): Promise<SerieVentas> {
  const filas = await db.execute<{ dia: string; total: number }>(sql`
    WITH dias AS (
      SELECT generate_series(
        (now() AT TIME ZONE 'America/Bogota')::date - 6,
        (now() AT TIME ZONE 'America/Bogota')::date,
        interval '1 day'
      )::date AS dia
    )
    SELECT TO_CHAR(d.dia, 'YYYY-MM-DD') AS dia,
           COALESCE(SUM(v.total), 0)::int AS total
    FROM dias d
    LEFT JOIN ventas v
      ON (v.fecha AT TIME ZONE 'America/Bogota')::date = d.dia
    GROUP BY d.dia
    ORDER BY d.dia
  `);

  const puntos = filas.map((f) => ({
    etiqueta: etiquetaDiaSemana(f.dia),
    valor: Number(f.total),
    detalle: f.dia,
  }));

  return { puntos, hayVentas: puntos.some((p) => p.valor > 0) };
}

export async function obtenerStockBajo(): Promise<ProductoStockBajo[]> {
  return db
    .select({
      id: productos.id,
      codigo: productos.codigo,
      nombre: productos.nombre,
      fotoUrl: productos.fotoUrl,
      stock: productos.stock,
      stockMinimo: productos.stockMinimo,
      categoria: categoriasProducto.nombre,
    })
    .from(productos)
    .innerJoin(categoriasProducto, eq(categoriasProducto.id, productos.categoriaId))
    .where(and(eq(productos.activo, true), sql`${productos.stock} <= ${productos.stockMinimo}`))
    .orderBy(asc(productos.stock), asc(productos.nombre));
}

export async function obtenerSeparadosPorVencer(): Promise<SeparadoPorVencer[]> {
  const filas = await db.execute<{
    id: number;
    cliente: string;
    productos: string;
    saldoPendiente: number;
    fechaVencimiento: Date;
    diasRestantes: number;
  }>(sql`
    SELECT s.id,
           COALESCE(c.nombre, 'Cliente sin nombre') AS cliente,
           COALESCE((
             SELECT string_agg(p.nombre, ', ' ORDER BY p.nombre)
             FROM detalle_separados ds
             JOIN productos p ON p.id = ds.producto_id
             WHERE ds.separado_id = s.id
           ), 'Sin productos') AS productos,
           s.saldo_pendiente AS "saldoPendiente",
           s.fecha_vencimiento AS "fechaVencimiento",
           ((s.fecha_vencimiento AT TIME ZONE 'America/Bogota')::date
             - (now() AT TIME ZONE 'America/Bogota')::date)::int AS "diasRestantes"
    FROM separados s
    JOIN clientes c ON c.id = s.cliente_id
    WHERE s.estado = 'PENDIENTE'
      AND s.fecha_vencimiento >= now()
      AND (s.fecha_vencimiento AT TIME ZONE 'America/Bogota')::date
          BETWEEN (now() AT TIME ZONE 'America/Bogota')::date
              AND (now() AT TIME ZONE 'America/Bogota')::date + 7
    ORDER BY s.fecha_vencimiento ASC
  `);

  return filas.map((f) => ({
    id: Number(f.id),
    cliente: f.cliente,
    productos: f.productos,
    saldoPendiente: Number(f.saldoPendiente),
    fechaVencimiento: new Date(f.fechaVencimiento),
    diasRestantes: Number(f.diasRestantes),
  }));
}

export async function obtenerProductosVendidos30Dias(): Promise<ResumenProductosVendidos> {
  const filas = await db.execute<ProductoVendido>(sql`
    WITH ventas_30d AS (
      SELECT dv.producto_id,
             SUM(dv.cantidad)::int AS unidades,
             SUM(dv.subtotal)::int AS ingresos
      FROM detalle_ventas dv
      JOIN ventas v ON v.id = dv.venta_id
      WHERE (v.fecha AT TIME ZONE 'America/Bogota')
            >= (now() AT TIME ZONE 'America/Bogota') - interval '30 days'
      GROUP BY dv.producto_id
    )
    SELECT p.id,
           p.codigo,
           p.nombre,
           cp.nombre AS categoria,
           COALESCE(v.unidades, 0)::int AS unidades,
           COALESCE(v.ingresos, 0)::int AS ingresos
    FROM productos p
    JOIN categorias_producto cp ON cp.id = p.categoria_id
    LEFT JOIN ventas_30d v ON v.producto_id = p.id
    ORDER BY unidades DESC, ingresos DESC, p.nombre ASC
  `);

  const productosOrdenados: ProductoVendido[] = filas.map((f) => ({
    id: Number(f.id),
    codigo: f.codigo,
    nombre: f.nombre,
    categoria: f.categoria,
    unidades: Number(f.unidades),
    ingresos: Number(f.ingresos),
  }));

  const hayVentas = productosOrdenados.some((p) => p.unidades > 0);
  if (!hayVentas) return { hayVentas: false, top: [], menos: [] };

  const menos = [...productosOrdenados]
    .sort(
      (a, b) =>
        a.unidades - b.unidades ||
        a.ingresos - b.ingresos ||
        a.nombre.localeCompare(b.nombre, 'es'),
    )
    .slice(0, 5);

  return { hayVentas: true, top: productosOrdenados.slice(0, 5), menos };
}
