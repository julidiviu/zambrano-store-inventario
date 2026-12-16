CREATE SEQUENCE "public"."separados_numero_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."ventas_numero_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "abonos_separado" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "abonos_separado_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"separado_id" integer NOT NULL,
	"sesion_caja_id" integer NOT NULL,
	"numero_abono" integer NOT NULL,
	"monto" integer NOT NULL,
	"metodo_pago" text NOT NULL,
	"saldo_restante" integer NOT NULL,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "abonos_separado_numero_valido" CHECK ("abonos_separado"."numero_abono" BETWEEN 1 AND 3),
	CONSTRAINT "abonos_separado_monto_positivo" CHECK ("abonos_separado"."monto" > 0),
	CONSTRAINT "abonos_separado_metodo_pago_valido" CHECK ("abonos_separado"."metodo_pago" IN ('EFECTIVO', 'TARJETA', 'NEQUI', 'DAVIPLATA', 'TRANSFERENCIA')),
	CONSTRAINT "abonos_separado_saldo_restante_no_negativo" CHECK ("abonos_separado"."saldo_restante" >= 0)
);
--> statement-breakpoint
CREATE TABLE "categorias_producto" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "categorias_producto_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nombre" text NOT NULL,
	CONSTRAINT "categorias_producto_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "clientes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"cedula" text,
	"nombre" text,
	"telefono" text,
	"correo" text,
	"direccion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clientes_cedula_unique" UNIQUE("cedula")
);
--> statement-breakpoint
CREATE TABLE "detalle_separados" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "detalle_separados_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"separado_id" integer NOT NULL,
	"producto_id" integer NOT NULL,
	"cantidad" integer NOT NULL,
	"precio_unitario" integer NOT NULL,
	"costo_unitario" integer NOT NULL,
	"subtotal" integer NOT NULL,
	CONSTRAINT "detalle_separados_cantidad_positiva" CHECK ("detalle_separados"."cantidad" > 0),
	CONSTRAINT "detalle_separados_precio_unitario_no_negativo" CHECK ("detalle_separados"."precio_unitario" >= 0),
	CONSTRAINT "detalle_separados_costo_unitario_no_negativo" CHECK ("detalle_separados"."costo_unitario" >= 0),
	CONSTRAINT "detalle_separados_subtotal_no_negativo" CHECK ("detalle_separados"."subtotal" >= 0),
	CONSTRAINT "detalle_separados_subtotal_coherente" CHECK ("detalle_separados"."subtotal" = "detalle_separados"."cantidad" * "detalle_separados"."precio_unitario")
);
--> statement-breakpoint
CREATE TABLE "detalle_ventas" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "detalle_ventas_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"venta_id" integer NOT NULL,
	"producto_id" integer NOT NULL,
	"cantidad" integer NOT NULL,
	"precio_unitario" integer NOT NULL,
	"costo_unitario" integer NOT NULL,
	"subtotal" integer NOT NULL,
	CONSTRAINT "detalle_ventas_cantidad_positiva" CHECK ("detalle_ventas"."cantidad" > 0),
	CONSTRAINT "detalle_ventas_precio_unitario_no_negativo" CHECK ("detalle_ventas"."precio_unitario" >= 0),
	CONSTRAINT "detalle_ventas_costo_unitario_no_negativo" CHECK ("detalle_ventas"."costo_unitario" >= 0),
	CONSTRAINT "detalle_ventas_subtotal_no_negativo" CHECK ("detalle_ventas"."subtotal" >= 0),
	CONSTRAINT "detalle_ventas_subtotal_coherente" CHECK ("detalle_ventas"."subtotal" = "detalle_ventas"."cantidad" * "detalle_ventas"."precio_unitario")
);
--> statement-breakpoint
CREATE TABLE "gastos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "gastos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"sesion_caja_id" integer NOT NULL,
	"concepto" text NOT NULL,
	"categoria" text NOT NULL,
	"monto" integer NOT NULL,
	"metodo_pago" text NOT NULL,
	"notas" text,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gastos_categoria_valida" CHECK ("gastos"."categoria" IN ('Arriendo', 'Administración', 'Servicios', 'Cámara de comercio', 'Insumos de aseo', 'Empaques', 'Nómina', 'Devoluciones')),
	CONSTRAINT "gastos_monto_positivo" CHECK ("gastos"."monto" > 0),
	CONSTRAINT "gastos_metodo_pago_valido" CHECK ("gastos"."metodo_pago" IN ('EFECTIVO', 'TARJETA', 'NEQUI', 'DAVIPLATA', 'TRANSFERENCIA'))
);
--> statement-breakpoint
CREATE TABLE "productos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "productos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"foto_url" text,
	"categoria_id" integer NOT NULL,
	"proveedor_id" integer,
	"costo" integer DEFAULT 0 NOT NULL,
	"precio_venta" integer NOT NULL,
	"stock" integer DEFAULT 0 NOT NULL,
	"stock_minimo" integer DEFAULT 1 NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "productos_codigo_unique" UNIQUE("codigo"),
	CONSTRAINT "productos_costo_no_negativo" CHECK ("productos"."costo" >= 0),
	CONSTRAINT "productos_precio_venta_no_negativo" CHECK ("productos"."precio_venta" >= 0),
	CONSTRAINT "productos_stock_no_negativo" CHECK ("productos"."stock" >= 0),
	CONSTRAINT "productos_stock_minimo_no_negativo" CHECK ("productos"."stock_minimo" >= 0)
);
--> statement-breakpoint
CREATE TABLE "proveedores" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "proveedores_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nombre" text NOT NULL,
	"telefono" text,
	"correo" text,
	"direccion" text,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "separados" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "separados_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"numero_documento" text DEFAULT 'SEP-' || regexp_replace(to_char(nextval('separados_numero_seq'), 'FM000000000000000000'), '^0+(?=\d{4})', '') NOT NULL,
	"cliente_id" integer NOT NULL,
	"subtotal" integer NOT NULL,
	"descuento" integer DEFAULT 0 NOT NULL,
	"total" integer NOT NULL,
	"saldo_pendiente" integer NOT NULL,
	"estado" text DEFAULT 'PENDIENTE' NOT NULL,
	"fecha_creacion" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_vencimiento" timestamp with time zone NOT NULL,
	CONSTRAINT "separados_numero_documento_unique" UNIQUE("numero_documento"),
	CONSTRAINT "separados_subtotal_no_negativo" CHECK ("separados"."subtotal" >= 0),
	CONSTRAINT "separados_descuento_no_negativo" CHECK ("separados"."descuento" >= 0),
	CONSTRAINT "separados_total_no_negativo" CHECK ("separados"."total" >= 0),
	CONSTRAINT "separados_saldo_pendiente_no_negativo" CHECK ("separados"."saldo_pendiente" >= 0),
	CONSTRAINT "separados_descuento_no_excede_subtotal" CHECK ("separados"."descuento" <= "separados"."subtotal"),
	CONSTRAINT "separados_total_coherente" CHECK ("separados"."total" = "separados"."subtotal" - "separados"."descuento"),
	CONSTRAINT "separados_saldo_no_excede_total" CHECK ("separados"."saldo_pendiente" <= "separados"."total"),
	CONSTRAINT "separados_estado_valido" CHECK ("separados"."estado" IN ('PENDIENTE', 'PAGADO', 'VENCIDO', 'ANULADO')),
	CONSTRAINT "separados_pagado_sin_saldo" CHECK ("separados"."estado" <> 'PAGADO' OR "separados"."saldo_pendiente" = 0),
	CONSTRAINT "separados_vencimiento_posterior" CHECK ("separados"."fecha_vencimiento" > "separados"."fecha_creacion")
);
--> statement-breakpoint
CREATE TABLE "sesiones_caja" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sesiones_caja_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"fecha_apertura" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_cierre" timestamp with time zone,
	"estado" text DEFAULT 'ABIERTA' NOT NULL,
	"base_efectivo" integer DEFAULT 0 NOT NULL,
	"base_digital" integer DEFAULT 0 NOT NULL,
	"real_efectivo_cierre" integer,
	"real_digital_cierre" integer,
	CONSTRAINT "sesiones_caja_estado_valido" CHECK ("sesiones_caja"."estado" IN ('ABIERTA', 'CERRADA')),
	CONSTRAINT "sesiones_caja_cierre_coherente" CHECK (("sesiones_caja"."estado" = 'ABIERTA' AND "sesiones_caja"."fecha_cierre" IS NULL) OR ("sesiones_caja"."estado" = 'CERRADA' AND "sesiones_caja"."fecha_cierre" IS NOT NULL)),
	CONSTRAINT "sesiones_caja_fechas_coherentes" CHECK ("sesiones_caja"."fecha_cierre" IS NULL OR "sesiones_caja"."fecha_cierre" >= "sesiones_caja"."fecha_apertura"),
	CONSTRAINT "sesiones_caja_base_efectivo_no_negativa" CHECK ("sesiones_caja"."base_efectivo" >= 0),
	CONSTRAINT "sesiones_caja_base_digital_no_negativa" CHECK ("sesiones_caja"."base_digital" >= 0),
	CONSTRAINT "sesiones_caja_real_efectivo_no_negativo" CHECK ("sesiones_caja"."real_efectivo_cierre" IS NULL OR "sesiones_caja"."real_efectivo_cierre" >= 0),
	CONSTRAINT "sesiones_caja_real_digital_no_negativo" CHECK ("sesiones_caja"."real_digital_cierre" IS NULL OR "sesiones_caja"."real_digital_cierre" >= 0),
	CONSTRAINT "sesiones_caja_reales_solo_al_cerrar" CHECK (("sesiones_caja"."estado" = 'CERRADA' OR ("sesiones_caja"."real_efectivo_cierre" IS NULL AND "sesiones_caja"."real_digital_cierre" IS NULL)))
);
--> statement-breakpoint
CREATE TABLE "ventas" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "ventas_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"numero_documento" text DEFAULT 'V-' || regexp_replace(to_char(nextval('ventas_numero_seq'), 'FM000000000000000000'), '^0+(?=\d{4})', '') NOT NULL,
	"sesion_caja_id" integer NOT NULL,
	"cliente_id" integer,
	"subtotal" integer NOT NULL,
	"descuento" integer DEFAULT 0 NOT NULL,
	"total" integer NOT NULL,
	"metodo_pago" text NOT NULL,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ventas_numero_documento_unique" UNIQUE("numero_documento"),
	CONSTRAINT "ventas_subtotal_no_negativo" CHECK ("ventas"."subtotal" >= 0),
	CONSTRAINT "ventas_descuento_no_negativo" CHECK ("ventas"."descuento" >= 0),
	CONSTRAINT "ventas_total_no_negativo" CHECK ("ventas"."total" >= 0),
	CONSTRAINT "ventas_descuento_no_excede_subtotal" CHECK ("ventas"."descuento" <= "ventas"."subtotal"),
	CONSTRAINT "ventas_total_coherente" CHECK ("ventas"."total" = "ventas"."subtotal" - "ventas"."descuento"),
	CONSTRAINT "ventas_metodo_pago_valido" CHECK ("ventas"."metodo_pago" IN ('EFECTIVO', 'TARJETA', 'NEQUI', 'DAVIPLATA', 'TRANSFERENCIA'))
);
--> statement-breakpoint
ALTER TABLE "abonos_separado" ADD CONSTRAINT "abonos_separado_separado_id_separados_id_fk" FOREIGN KEY ("separado_id") REFERENCES "public"."separados"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "abonos_separado" ADD CONSTRAINT "abonos_separado_sesion_caja_id_sesiones_caja_id_fk" FOREIGN KEY ("sesion_caja_id") REFERENCES "public"."sesiones_caja"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "detalle_separados" ADD CONSTRAINT "detalle_separados_separado_id_separados_id_fk" FOREIGN KEY ("separado_id") REFERENCES "public"."separados"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "detalle_separados" ADD CONSTRAINT "detalle_separados_producto_id_productos_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."productos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "detalle_ventas" ADD CONSTRAINT "detalle_ventas_venta_id_ventas_id_fk" FOREIGN KEY ("venta_id") REFERENCES "public"."ventas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "detalle_ventas" ADD CONSTRAINT "detalle_ventas_producto_id_productos_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."productos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_sesion_caja_id_sesiones_caja_id_fk" FOREIGN KEY ("sesion_caja_id") REFERENCES "public"."sesiones_caja"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "productos_categoria_id_categorias_producto_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias_producto"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "productos_proveedor_id_proveedores_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "separados" ADD CONSTRAINT "separados_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_sesion_caja_id_sesiones_caja_id_fk" FOREIGN KEY ("sesion_caja_id") REFERENCES "public"."sesiones_caja"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "abonos_separado_separado_numero_idx" ON "abonos_separado" USING btree ("separado_id","numero_abono");--> statement-breakpoint
CREATE INDEX "abonos_separado_sesion_caja_id_idx" ON "abonos_separado" USING btree ("sesion_caja_id");--> statement-breakpoint
CREATE INDEX "abonos_separado_fecha_idx" ON "abonos_separado" USING btree ("fecha");--> statement-breakpoint
CREATE INDEX "detalle_separados_separado_id_idx" ON "detalle_separados" USING btree ("separado_id");--> statement-breakpoint
CREATE INDEX "detalle_separados_producto_id_idx" ON "detalle_separados" USING btree ("producto_id");--> statement-breakpoint
CREATE INDEX "detalle_ventas_venta_id_idx" ON "detalle_ventas" USING btree ("venta_id");--> statement-breakpoint
CREATE INDEX "detalle_ventas_producto_id_idx" ON "detalle_ventas" USING btree ("producto_id");--> statement-breakpoint
CREATE INDEX "gastos_sesion_caja_id_idx" ON "gastos" USING btree ("sesion_caja_id");--> statement-breakpoint
CREATE INDEX "gastos_fecha_idx" ON "gastos" USING btree ("fecha");--> statement-breakpoint
CREATE INDEX "gastos_categoria_idx" ON "gastos" USING btree ("categoria");--> statement-breakpoint
CREATE INDEX "productos_categoria_id_idx" ON "productos" USING btree ("categoria_id");--> statement-breakpoint
CREATE INDEX "productos_proveedor_id_idx" ON "productos" USING btree ("proveedor_id");--> statement-breakpoint
CREATE INDEX "separados_cliente_id_idx" ON "separados" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "separados_estado_vencimiento_idx" ON "separados" USING btree ("estado","fecha_vencimiento");--> statement-breakpoint
CREATE INDEX "separados_fecha_creacion_idx" ON "separados" USING btree ("fecha_creacion");--> statement-breakpoint
CREATE UNIQUE INDEX "sesiones_caja_una_abierta_idx" ON "sesiones_caja" USING btree ("estado") WHERE "sesiones_caja"."estado" = 'ABIERTA';--> statement-breakpoint
CREATE INDEX "sesiones_caja_estado_idx" ON "sesiones_caja" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "sesiones_caja_fecha_apertura_idx" ON "sesiones_caja" USING btree ("fecha_apertura");--> statement-breakpoint
CREATE INDEX "ventas_sesion_caja_id_idx" ON "ventas" USING btree ("sesion_caja_id");--> statement-breakpoint
CREATE INDEX "ventas_cliente_id_idx" ON "ventas" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "ventas_fecha_idx" ON "ventas" USING btree ("fecha");