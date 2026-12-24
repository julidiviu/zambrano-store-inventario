import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { categoriasProducto, productos } from '@/db/schema';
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

export type EstadisticasInicio = {
  resumenHoy: ResumenVentasHoy;
  ventasPorHora: SerieVentas;
  ventasSemana: SerieVentas;
  productosVendidos: ResumenProductosVendidos;
};

// Un separado PAGADO cuenta como una venta por su total completo en la fecha/hora de su último abono.
export async function obtenerEstadisticasInicio(): Promise<EstadisticasInicio> {
  const filas = await db.execute<{
    hoy: { total: number; transacciones: number } | null;
    por_hora: { hora: number; total: number }[];
    ultimos_7: { dia: string; total: number }[];
    productos_30d: ProductoVendido[];
  }>(sql`
    WITH separados_pagados AS (
           SELECT s.id,
                  s.total,
                  MAX(a.fecha) AS fecha_pago
           FROM separados s
           JOIN abonos_separado a ON a.separado_id = s.id
           WHERE s.estado = 'PAGADO'
           GROUP BY s.id, s.total
         ),
         ventas_efectivas AS (
           SELECT v.fecha, v.total
           FROM ventas v
           UNION ALL
           SELECT sp.fecha_pago AS fecha, sp.total
           FROM separados_pagados sp
         ),
         hoy AS (
           SELECT COALESCE(SUM(ve.total), 0)::int AS total,
                  COUNT(*)::int AS transacciones
           FROM ventas_efectivas ve
           WHERE (ve.fecha AT TIME ZONE 'America/Bogota')::date =
                 (now() AT TIME ZONE 'America/Bogota')::date
         ),
         por_hora AS (
           SELECT EXTRACT(HOUR FROM (ve.fecha AT TIME ZONE 'America/Bogota'))::int AS hora,
                  COALESCE(SUM(ve.total), 0)::int AS total
           FROM ventas_efectivas ve
           WHERE (ve.fecha AT TIME ZONE 'America/Bogota')::date =
                 (now() AT TIME ZONE 'America/Bogota')::date
           GROUP BY 1
           ORDER BY 1
         ),
         dias AS (
           SELECT generate_series(
             (now() AT TIME ZONE 'America/Bogota')::date - 6,
             (now() AT TIME ZONE 'America/Bogota')::date,
             interval '1 day'
           )::date AS dia
         ),
         ultimos_7 AS (
           SELECT TO_CHAR(d.dia, 'YYYY-MM-DD') AS dia,
                  COALESCE(SUM(ve.total), 0)::int AS total
           FROM dias d
           LEFT JOIN ventas_efectivas ve
             ON (ve.fecha AT TIME ZONE 'America/Bogota')::date = d.dia
           GROUP BY d.dia
           ORDER BY d.dia
         ),
         movimientos_30d AS (
           SELECT dv.producto_id, dv.cantidad, dv.subtotal
           FROM detalle_ventas dv
           JOIN ventas v ON v.id = dv.venta_id
           WHERE (v.fecha AT TIME ZONE 'America/Bogota')
                 >= (now() AT TIME ZONE 'America/Bogota') - interval '30 days'
           UNION ALL
           SELECT ds.producto_id, ds.cantidad, ds.subtotal
           FROM separados_pagados sp
           JOIN detalle_separados ds ON ds.separado_id = sp.id
           WHERE (sp.fecha_pago AT TIME ZONE 'America/Bogota')
                 >= (now() AT TIME ZONE 'America/Bogota') - interval '30 days'
         ),
         ventas_30d AS (
           SELECT m.producto_id,
                  SUM(m.cantidad)::int AS unidades,
                  SUM(m.subtotal)::int AS ingresos
           FROM movimientos_30d m
           GROUP BY m.producto_id
         ),
         productos_30d AS (
           SELECT p.id,
                  p.codigo,
                  p.nombre,
                  cp.nombre AS categoria,
                  COALESCE(v.unidades, 0)::int AS unidades,
                  COALESCE(v.ingresos, 0)::int AS ingresos
           FROM productos p
           JOIN categorias_producto cp ON cp.id = p.categoria_id
           LEFT JOIN ventas_30d v ON v.producto_id = p.id
         )
    SELECT
      (SELECT jsonb_build_object('total', total, 'transacciones', transacciones) FROM hoy) AS hoy,
      COALESCE(
        (SELECT jsonb_agg(jsonb_build_object('hora', hora, 'total', total) ORDER BY hora) FROM por_hora),
        '[]'::jsonb
      ) AS por_hora,
      COALESCE(
        (SELECT jsonb_agg(jsonb_build_object('dia', dia, 'total', total) ORDER BY dia) FROM ultimos_7),
        '[]'::jsonb
      ) AS ultimos_7,
      COALESCE(
        (SELECT jsonb_agg(to_jsonb(p) ORDER BY p.unidades DESC, p.ingresos DESC, p.nombre ASC) FROM productos_30d p),
        '[]'::jsonb
      ) AS productos_30d
  `);

  const fila = filas[0];
  const hoy = fila?.hoy ?? { total: 0, transacciones: 0 };
  const total = Number(hoy.total ?? 0);
  const transacciones = Number(hoy.transacciones ?? 0);
  const resumenHoy: ResumenVentasHoy = {
    total,
    transacciones,
    ticketPromedio: transacciones > 0 ? Math.round(total / transacciones) : 0,
  };

  const filasHora = Array.isArray(fila?.por_hora) ? fila.por_hora : [];
  const totalesPorHora = new Map(filasHora.map((f) => [Number(f.hora), Number(f.total)]));
  const horasConDatos = [...totalesPorHora.keys()];
  const horaInicio = horasConDatos.length > 0 ? Math.min(8, ...horasConDatos) : 8;
  const horaFin = horasConDatos.length > 0 ? Math.max(21, ...horasConDatos) : 21;
  const puntosHora: PuntoGrafica[] = [];
  for (let hora = horaInicio; hora <= horaFin; hora++) {
    puntosHora.push({
      etiqueta: `${hora}h`,
      valor: totalesPorHora.get(hora) ?? 0,
      detalle: `${hora}:00 a ${hora}:59`,
    });
  }
  const ventasPorHora: SerieVentas = { puntos: puntosHora, hayVentas: filasHora.length > 0 };

  const filasDias = Array.isArray(fila?.ultimos_7) ? fila.ultimos_7 : [];
  const puntosSemana = filasDias.map((f) => ({
    etiqueta: etiquetaDiaSemana(f.dia),
    valor: Number(f.total),
    detalle: f.dia,
  }));
  const ventasSemana: SerieVentas = {
    puntos: puntosSemana,
    hayVentas: puntosSemana.some((p) => p.valor > 0),
  };

  const filasProductos = Array.isArray(fila?.productos_30d) ? fila.productos_30d : [];
  const productosOrdenados: ProductoVendido[] = filasProductos.map((f) => ({
    id: Number(f.id),
    codigo: f.codigo,
    nombre: f.nombre,
    categoria: f.categoria,
    unidades: Number(f.unidades),
    ingresos: Number(f.ingresos),
  }));
  const hayVentasProductos = productosOrdenados.some((p) => p.unidades > 0);
  const productosVendidos: ResumenProductosVendidos = !hayVentasProductos
    ? { hayVentas: false, top: [], menos: [] }
    : {
        hayVentas: true,
        top: productosOrdenados.slice(0, 5),
        menos: [...productosOrdenados]
          .sort(
            (a, b) =>
              a.unidades - b.unidades ||
              a.ingresos - b.ingresos ||
              a.nombre.localeCompare(b.nombre, 'es'),
          )
          .slice(0, 5),
      };

  return { resumenHoy, ventasPorHora, ventasSemana, productosVendidos };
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


