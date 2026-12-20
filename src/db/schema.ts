import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const METODOS_PAGO = [
  'EFECTIVO',
  'TARJETA',
  'NEQUI',
  'DAVIPLATA',
  'TRANSFERENCIA',
] as const;

export const CATEGORIAS_GASTO = [
  'Arriendo',
  'Administración',
  'Servicios',
  'Cámara de comercio',
  'Insumos de aseo',
  'Empaques',
  'Nómina',
  'Devoluciones',
  'Otros',
] as const;

export const ESTADOS_SESION_CAJA = ['ABIERTA', 'CERRADA'] as const;

export const ESTADOS_SEPARADO = ['PENDIENTE', 'PAGADO', 'VENCIDO', 'ANULADO'] as const;

export const ventasNumeroSeq = pgSequence('ventas_numero_seq', { startWith: 1 });
export const separadosNumeroSeq = pgSequence('separados_numero_seq', { startWith: 1 });

const id = () => integer('id').primaryKey().generatedAlwaysAsIdentity();
const creadoEn = () => timestamp('creado_en', { withTimezone: true }).notNull().defaultNow();
const fecha = () => timestamp('fecha', { withTimezone: true }).notNull().defaultNow();

export const proveedores = pgTable('proveedores', {
  id: id(),
  nombre: text('nombre').notNull(),
  telefono: text('telefono'),
  correo: text('correo'),
  direccion: text('direccion'),
  activo: boolean('activo').notNull().default(true),
  creadoEn: creadoEn(),
});

export const categoriasProducto = pgTable('categorias_producto', {
  id: id(),
  nombre: text('nombre').notNull().unique(),
});

export const productos = pgTable(
  'productos',
  {
    id: id(),
    codigo: text('codigo').notNull().unique(),
    nombre: text('nombre').notNull(),
    fotoUrl: text('foto_url'),
    categoriaId: integer('categoria_id')
      .notNull()
      .references(() => categoriasProducto.id, { onDelete: 'restrict' }),
    proveedorId: integer('proveedor_id').references(() => proveedores.id, { onDelete: 'restrict' }),
    costo: integer('costo').notNull().default(0),
    precioVenta: integer('precio_venta').notNull(),
    stock: integer('stock').notNull().default(0),
    stockMinimo: integer('stock_minimo').notNull().default(1),
    activo: boolean('activo').notNull().default(true),
  },
  (t) => [
    check('productos_costo_no_negativo', sql`${t.costo} >= 0`),
    check('productos_precio_venta_no_negativo', sql`${t.precioVenta} >= 0`),
    check('productos_stock_no_negativo', sql`${t.stock} >= 0`),
    check('productos_stock_minimo_no_negativo', sql`${t.stockMinimo} >= 0`),
    index('productos_categoria_id_idx').on(t.categoriaId),
    index('productos_proveedor_id_idx').on(t.proveedorId),
  ],
);

export const clientes = pgTable('clientes', {
  id: id(),
  cedula: text('cedula').unique(),
  nombre: text('nombre'),
  telefono: text('telefono'),
  correo: text('correo'),
  direccion: text('direccion'),
  creadoEn: creadoEn(),
});

export const sesionesCaja = pgTable(
  'sesiones_caja',
  {
    id: id(),
    fechaApertura: timestamp('fecha_apertura', { withTimezone: true }).notNull().defaultNow(),
    fechaCierre: timestamp('fecha_cierre', { withTimezone: true }),
    estado: text('estado').notNull().default('ABIERTA'),
    baseEfectivo: integer('base_efectivo').notNull().default(0),
    baseDigital: integer('base_digital').notNull().default(0),
    realEfectivoCierre: integer('real_efectivo_cierre'),
    realDigitalCierre: integer('real_digital_cierre'),
  },
  (t) => [
    check('sesiones_caja_estado_valido', sql`${t.estado} IN ('ABIERTA', 'CERRADA')`),
    check(
      'sesiones_caja_cierre_coherente',
      sql`(${t.estado} = 'ABIERTA' AND ${t.fechaCierre} IS NULL) OR (${t.estado} = 'CERRADA' AND ${t.fechaCierre} IS NOT NULL)`,
    ),
    check(
      'sesiones_caja_fechas_coherentes',
      sql`${t.fechaCierre} IS NULL OR ${t.fechaCierre} >= ${t.fechaApertura}`,
    ),
    check('sesiones_caja_base_efectivo_no_negativa', sql`${t.baseEfectivo} >= 0`),
    check('sesiones_caja_base_digital_no_negativa', sql`${t.baseDigital} >= 0`),
    check(
      'sesiones_caja_real_efectivo_no_negativo',
      sql`${t.realEfectivoCierre} IS NULL OR ${t.realEfectivoCierre} >= 0`,
    ),
    check(
      'sesiones_caja_real_digital_no_negativo',
      sql`${t.realDigitalCierre} IS NULL OR ${t.realDigitalCierre} >= 0`,
    ),
    check(
      'sesiones_caja_reales_solo_al_cerrar',
      sql`(${t.estado} = 'CERRADA' OR (${t.realEfectivoCierre} IS NULL AND ${t.realDigitalCierre} IS NULL))`,
    ),
    uniqueIndex('sesiones_caja_una_abierta_idx')
      .on(t.estado)
      .where(sql`${t.estado} = 'ABIERTA'`),
    index('sesiones_caja_estado_idx').on(t.estado),
    index('sesiones_caja_fecha_apertura_idx').on(t.fechaApertura),
  ],
);

export const gastos = pgTable(
  'gastos',
  {
    id: id(),
    sesionCajaId: integer('sesion_caja_id')
      .notNull()
      .references(() => sesionesCaja.id, { onDelete: 'restrict' }),
    concepto: text('concepto').notNull(),
    categoria: text('categoria').notNull(),
    monto: integer('monto').notNull(),
    metodoPago: text('metodo_pago').notNull(),
    notas: text('notas'),
    fecha: fecha(),
  },
  (t) => [
    check(
      'gastos_categoria_valida',
      sql`${t.categoria} IN ('Arriendo', 'Administración', 'Servicios', 'Cámara de comercio', 'Insumos de aseo', 'Empaques', 'Nómina', 'Devoluciones', 'Otros')`,
    ),
    check('gastos_monto_positivo', sql`${t.monto} > 0`),
    check(
      'gastos_metodo_pago_valido',
      sql`${t.metodoPago} IN ('EFECTIVO', 'TARJETA', 'NEQUI', 'DAVIPLATA', 'TRANSFERENCIA')`,
    ),
    index('gastos_sesion_caja_id_idx').on(t.sesionCajaId),
    index('gastos_fecha_idx').on(t.fecha),
    index('gastos_categoria_idx').on(t.categoria),
  ],
);

export const ventas = pgTable(
  'ventas',
  {
    id: id(),
    numeroDocumento: text('numero_documento')
      .notNull()
      .unique()
      .default(
        sql`'V-' || regexp_replace(to_char(nextval('ventas_numero_seq'), 'FM000000000000000000'), '^0+(?=\\d{4})', '')`,
      ),
    sesionCajaId: integer('sesion_caja_id')
      .notNull()
      .references(() => sesionesCaja.id, { onDelete: 'restrict' }),
    clienteId: integer('cliente_id').references(() => clientes.id, { onDelete: 'restrict' }),
    subtotal: integer('subtotal').notNull(),
    descuento: integer('descuento').notNull().default(0),
    total: integer('total').notNull(),
    metodoPago: text('metodo_pago').notNull(),
    fecha: fecha(),
  },
  (t) => [
    check('ventas_subtotal_no_negativo', sql`${t.subtotal} >= 0`),
    check('ventas_descuento_no_negativo', sql`${t.descuento} >= 0`),
    check('ventas_total_no_negativo', sql`${t.total} >= 0`),
    check('ventas_descuento_no_excede_subtotal', sql`${t.descuento} <= ${t.subtotal}`),
    check('ventas_total_coherente', sql`${t.total} = ${t.subtotal} - ${t.descuento}`),
    check(
      'ventas_metodo_pago_valido',
      sql`${t.metodoPago} IN ('EFECTIVO', 'TARJETA', 'NEQUI', 'DAVIPLATA', 'TRANSFERENCIA')`,
    ),
    index('ventas_sesion_caja_id_idx').on(t.sesionCajaId),
    index('ventas_cliente_id_idx').on(t.clienteId),
    index('ventas_fecha_idx').on(t.fecha),
  ],
);

export const detalleVentas = pgTable(
  'detalle_ventas',
  {
    id: id(),
    ventaId: integer('venta_id')
      .notNull()
      .references(() => ventas.id, { onDelete: 'restrict' }),
    productoId: integer('producto_id')
      .notNull()
      .references(() => productos.id, { onDelete: 'restrict' }),
    cantidad: integer('cantidad').notNull(),
    precioUnitario: integer('precio_unitario').notNull(),
    costoUnitario: integer('costo_unitario').notNull(),
    subtotal: integer('subtotal').notNull(),
  },
  (t) => [
    check('detalle_ventas_cantidad_positiva', sql`${t.cantidad} > 0`),
    check('detalle_ventas_precio_unitario_no_negativo', sql`${t.precioUnitario} >= 0`),
    check('detalle_ventas_costo_unitario_no_negativo', sql`${t.costoUnitario} >= 0`),
    check('detalle_ventas_subtotal_no_negativo', sql`${t.subtotal} >= 0`),
    check(
      'detalle_ventas_subtotal_coherente',
      sql`${t.subtotal} = ${t.cantidad} * ${t.precioUnitario}`,
    ),
    index('detalle_ventas_venta_id_idx').on(t.ventaId),
    index('detalle_ventas_producto_id_idx').on(t.productoId),
  ],
);

export const separados = pgTable(
  'separados',
  {
    id: id(),
    numeroDocumento: text('numero_documento')
      .notNull()
      .unique()
      .default(
        sql`'SEP-' || regexp_replace(to_char(nextval('separados_numero_seq'), 'FM000000000000000000'), '^0+(?=\\d{4})', '')`,
      ),
    clienteId: integer('cliente_id')
      .notNull()
      .references(() => clientes.id, { onDelete: 'restrict' }),
    subtotal: integer('subtotal').notNull(),
    descuento: integer('descuento').notNull().default(0),
    total: integer('total').notNull(),
    saldoPendiente: integer('saldo_pendiente').notNull(),
    estado: text('estado').notNull().default('PENDIENTE'),
    fechaCreacion: timestamp('fecha_creacion', { withTimezone: true }).notNull().defaultNow(),
    fechaVencimiento: timestamp('fecha_vencimiento', { withTimezone: true }).notNull(),
  },
  (t) => [
    check('separados_subtotal_no_negativo', sql`${t.subtotal} >= 0`),
    check('separados_descuento_no_negativo', sql`${t.descuento} >= 0`),
    check('separados_total_no_negativo', sql`${t.total} >= 0`),
    check('separados_saldo_pendiente_no_negativo', sql`${t.saldoPendiente} >= 0`),
    check('separados_descuento_no_excede_subtotal', sql`${t.descuento} <= ${t.subtotal}`),
    check('separados_total_coherente', sql`${t.total} = ${t.subtotal} - ${t.descuento}`),
    check('separados_saldo_no_excede_total', sql`${t.saldoPendiente} <= ${t.total}`),
    check(
      'separados_estado_valido',
      sql`${t.estado} IN ('PENDIENTE', 'PAGADO', 'VENCIDO', 'ANULADO')`,
    ),
    check(
      'separados_pagado_sin_saldo',
      sql`${t.estado} <> 'PAGADO' OR ${t.saldoPendiente} = 0`,
    ),
    check('separados_vencimiento_posterior', sql`${t.fechaVencimiento} > ${t.fechaCreacion}`),
    index('separados_cliente_id_idx').on(t.clienteId),
    index('separados_estado_vencimiento_idx').on(t.estado, t.fechaVencimiento),
    index('separados_fecha_creacion_idx').on(t.fechaCreacion),
  ],
);

export const detalleSeparados = pgTable(
  'detalle_separados',
  {
    id: id(),
    separadoId: integer('separado_id')
      .notNull()
      .references(() => separados.id, { onDelete: 'restrict' }),
    productoId: integer('producto_id')
      .notNull()
      .references(() => productos.id, { onDelete: 'restrict' }),
    cantidad: integer('cantidad').notNull(),
    precioUnitario: integer('precio_unitario').notNull(),
    costoUnitario: integer('costo_unitario').notNull(),
    subtotal: integer('subtotal').notNull(),
  },
  (t) => [
    check('detalle_separados_cantidad_positiva', sql`${t.cantidad} > 0`),
    check('detalle_separados_precio_unitario_no_negativo', sql`${t.precioUnitario} >= 0`),
    check('detalle_separados_costo_unitario_no_negativo', sql`${t.costoUnitario} >= 0`),
    check('detalle_separados_subtotal_no_negativo', sql`${t.subtotal} >= 0`),
    check(
      'detalle_separados_subtotal_coherente',
      sql`${t.subtotal} = ${t.cantidad} * ${t.precioUnitario}`,
    ),
    index('detalle_separados_separado_id_idx').on(t.separadoId),
    index('detalle_separados_producto_id_idx').on(t.productoId),
  ],
);

export const abonosSeparado = pgTable(
  'abonos_separado',
  {
    id: id(),
    separadoId: integer('separado_id')
      .notNull()
      .references(() => separados.id, { onDelete: 'restrict' }),
    sesionCajaId: integer('sesion_caja_id')
      .notNull()
      .references(() => sesionesCaja.id, { onDelete: 'restrict' }),
    numeroAbono: integer('numero_abono').notNull(),
    monto: integer('monto').notNull(),
    metodoPago: text('metodo_pago').notNull(),
    saldoRestante: integer('saldo_restante').notNull(),
    fecha: fecha(),
  },
  (t) => [
    check('abonos_separado_numero_valido', sql`${t.numeroAbono} BETWEEN 1 AND 3`),
    check('abonos_separado_monto_positivo', sql`${t.monto} > 0`),
    check(
      'abonos_separado_metodo_pago_valido',
      sql`${t.metodoPago} IN ('EFECTIVO', 'TARJETA', 'NEQUI', 'DAVIPLATA', 'TRANSFERENCIA')`,
    ),
    check('abonos_separado_saldo_restante_no_negativo', sql`${t.saldoRestante} >= 0`),
    uniqueIndex('abonos_separado_separado_numero_idx').on(t.separadoId, t.numeroAbono),
    index('abonos_separado_sesion_caja_id_idx').on(t.sesionCajaId),
    index('abonos_separado_fecha_idx').on(t.fecha),
  ],
);
