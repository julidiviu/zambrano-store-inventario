import { loadEnvFile } from 'node:process';
import { categoriasProducto, clientes, productos, proveedores } from './schema';

const CATEGORIAS = [
  'Correas',
  'Billeteras y bolsos',
  'Chaquetas',
  'Busos',
  'Camibusos',
  'Camisetas',
  'Perfumes',
] as const;

type Categoria = (typeof CATEGORIAS)[number];

const PROVEEDORES = [
  {
    nombre: 'Cuero Andino S.A.S.',
    telefono: '3000001001',
    correo: 'ventas@cueroandino.ejemplo',
    direccion: 'Calle Ficticia 100 # 10-20, Bogotá',
  },
  {
    nombre: 'Moda y Perfumes Importados S.A.S.',
    telefono: '3000001002',
    correo: 'pedidos@modayperfumes.ejemplo',
    direccion: 'Carrera Ficticia 20 # 30-40, Medellín',
  },
] as const;

const PROVEEDOR_CUERO = PROVEEDORES[0].nombre;
const PROVEEDOR_MODA = PROVEEDORES[1].nombre;

type ProductoSeed = {
  codigo: string;
  nombre: string;
  categoria: Categoria;
  costo: number;
  precioVenta: number;
  stock: number;
  stockMinimo: number;
  proveedor?: string;
};

const PRODUCTOS: ProductoSeed[] = [
  // Correas hombre
  { codigo: 'CORH01', nombre: 'Correa sencilla ancha hombre', categoria: 'Correas', costo: 12000, precioVenta: 32000, stock: 12, stockMinimo: 3, proveedor: PROVEEDOR_CUERO },
  { codigo: 'CORH02', nombre: 'Correa sencilla delgada hombre', categoria: 'Correas', costo: 9000, precioVenta: 25000, stock: 15, stockMinimo: 3, proveedor: PROVEEDOR_CUERO },
  { codigo: 'CORH03', nombre: 'Correa doble fas hombre', categoria: 'Correas', costo: 15000, precioVenta: 38000, stock: 2, stockMinimo: 3 },
  // Correas mujer
  { codigo: 'CORM01', nombre: 'Correa sencilla delgada mujer', categoria: 'Correas', costo: 8000, precioVenta: 24000, stock: 10, stockMinimo: 3, proveedor: PROVEEDOR_CUERO },
  { codigo: 'CORM02', nombre: 'Correa sencilla ancha mujer', categoria: 'Correas', costo: 11000, precioVenta: 30000, stock: 8, stockMinimo: 3, proveedor: PROVEEDOR_CUERO },
  { codigo: 'CORM03', nombre: 'Correa doble fas mujer', categoria: 'Correas', costo: 14000, precioVenta: 35000, stock: 0, stockMinimo: 2 },
  // Billeteras y bolsos hombre
  { codigo: 'BILH01', nombre: 'Billetera hombre', categoria: 'Billeteras y bolsos', costo: 20000, precioVenta: 48000, stock: 9, stockMinimo: 2, proveedor: PROVEEDOR_CUERO },
  { codigo: 'BOLH01', nombre: 'Bolso hombre', categoria: 'Billeteras y bolsos', costo: 45000, precioVenta: 95000, stock: 4, stockMinimo: 2, proveedor: PROVEEDOR_CUERO },
  // Billeteras y bolsos mujer
  { codigo: 'CARM01', nombre: 'Cartera pequeña mujer', categoria: 'Billeteras y bolsos', costo: 30000, precioVenta: 65000, stock: 7, stockMinimo: 2, proveedor: PROVEEDOR_CUERO },
  { codigo: 'BOLM01', nombre: 'Bolso mujer', categoria: 'Billeteras y bolsos', costo: 42000, precioVenta: 90000, stock: 5, stockMinimo: 2, proveedor: PROVEEDOR_CUERO },
  // Chaquetas
  { codigo: 'CHAH01', nombre: 'Chaqueta hombre', categoria: 'Chaquetas', costo: 65000, precioVenta: 145000, stock: 6, stockMinimo: 2, proveedor: PROVEEDOR_MODA },
  { codigo: 'CHAM01', nombre: 'Chaqueta mujer', categoria: 'Chaquetas', costo: 60000, precioVenta: 135000, stock: 4, stockMinimo: 2, proveedor: PROVEEDOR_MODA },
  // Busos
  { codigo: 'BUSH01', nombre: 'Buso hombre', categoria: 'Busos', costo: 32000, precioVenta: 75000, stock: 8, stockMinimo: 2, proveedor: PROVEEDOR_MODA },
  { codigo: 'BUSM01', nombre: 'Buso mujer', categoria: 'Busos', costo: 30000, precioVenta: 70000, stock: 3, stockMinimo: 2 },
  // Camibusos
  { codigo: 'CAMIBH01', nombre: 'Camibuso hombre', categoria: 'Camibusos', costo: 28000, precioVenta: 65000, stock: 6, stockMinimo: 2 },
  { codigo: 'CAMIBM01', nombre: 'Camibuso mujer', categoria: 'Camibusos', costo: 26000, precioVenta: 60000, stock: 12, stockMinimo: 3 },
  // Camisetas hombre
  { codigo: 'CAMCRH01', nombre: 'Camiseta cuello redondo hombre', categoria: 'Camisetas', costo: 16000, precioVenta: 40000, stock: 20, stockMinimo: 5 },
  { codigo: 'CAMCVH01', nombre: 'Camiseta cuello V hombre', categoria: 'Camisetas', costo: 17000, precioVenta: 42000, stock: 18, stockMinimo: 5 },
  { codigo: 'POLOH01', nombre: 'Camiseta polo hombre', categoria: 'Camisetas', costo: 20000, precioVenta: 48000, stock: 10, stockMinimo: 3 },
  // Camisetas mujer
  { codigo: 'CAMCRM01', nombre: 'Camiseta cuello redondo mujer', categoria: 'Camisetas', costo: 14000, precioVenta: 36000, stock: 25, stockMinimo: 5 },
  { codigo: 'CAMCVM01', nombre: 'Camiseta cuello V mujer', categoria: 'Camisetas', costo: 15000, precioVenta: 38000, stock: 1, stockMinimo: 4 },
  { codigo: 'POLOM01', nombre: 'Camiseta polo mujer', categoria: 'Camisetas', costo: 18000, precioVenta: 45000, stock: 14, stockMinimo: 3 },
  // Perfumes
  { codigo: 'PERFH01', nombre: 'Perfume hombre', categoria: 'Perfumes', costo: 38000, precioVenta: 95000, stock: 9, stockMinimo: 2, proveedor: PROVEEDOR_MODA },
  { codigo: 'PERFM01', nombre: 'Perfume mujer', categoria: 'Perfumes', costo: 35000, precioVenta: 88000, stock: 6, stockMinimo: 2, proveedor: PROVEEDOR_MODA },
];

const CLIENTES = [
  {
    cedula: '0000000001',
    nombre: 'Cliente Prueba Uno',
    telefono: '3000000001',
    correo: 'cliente1@ejemplo.com',
    direccion: 'Dirección Ficticia # 1-01',
  },
  {
    cedula: '0000000002',
    nombre: 'Cliente Prueba Dos',
    telefono: '3000000002',
    correo: 'cliente2@ejemplo.com',
    direccion: 'Dirección Ficticia # 2-02',
  },
];

function idRequerido(mapa: Map<string, number>, clave: string) {
  const id = mapa.get(clave);
  if (id === undefined) {
    throw new Error(`No se encontró el registro requerido: ${clave}`);
  }
  return id;
}

async function main() {
  try {
    loadEnvFile();
  } catch {
    // En producción las variables pueden venir del entorno del sistema.
  }

  const { clientePostgres, db } = await import('./index');

  try {
    const resumen = await db.transaction(async (tx) => {
      const categoriasCreadas = await tx
        .insert(categoriasProducto)
        .values(CATEGORIAS.map((nombre) => ({ nombre })))
        .onConflictDoNothing({ target: categoriasProducto.nombre })
        .returning({ id: categoriasProducto.id });

      const categoriasBd = await tx.select().from(categoriasProducto);
      const categoriaIdPorNombre = new Map(categoriasBd.map((c) => [c.nombre, c.id]));

      const proveedoresExistentes = await tx.select().from(proveedores);
      const nombresProveedoresExistentes = new Set(proveedoresExistentes.map((p) => p.nombre));
      const proveedoresFaltantes = PROVEEDORES.filter(
        (p) => !nombresProveedoresExistentes.has(p.nombre),
      );
      const proveedoresCreados = proveedoresFaltantes.length
        ? await tx.insert(proveedores).values(proveedoresFaltantes).returning({ id: proveedores.id })
        : [];

      const proveedoresBd = await tx.select().from(proveedores);
      const proveedorIdPorNombre = new Map(proveedoresBd.map((p) => [p.nombre, p.id]));

      const productosCreados = await tx
        .insert(productos)
        .values(
          PRODUCTOS.map((p) => ({
            codigo: p.codigo,
            nombre: p.nombre,
            categoriaId: idRequerido(categoriaIdPorNombre, p.categoria),
            proveedorId: p.proveedor ? idRequerido(proveedorIdPorNombre, p.proveedor) : null,
            costo: p.costo,
            precioVenta: p.precioVenta,
            stock: p.stock,
            stockMinimo: p.stockMinimo,
          })),
        )
        .onConflictDoNothing({ target: productos.codigo })
        .returning({ id: productos.id });

      const clientesCreados = await tx
        .insert(clientes)
        .values(CLIENTES)
        .onConflictDoNothing({ target: clientes.cedula })
        .returning({ id: clientes.id });

      return {
        categorias: categoriasCreadas.length,
        proveedores: proveedoresCreados.length,
        productos: productosCreados.length,
        clientes: clientesCreados.length,
      };
    });

    console.log(
      `Seed completado. Nuevos: ${resumen.categorias} categorías, ${resumen.proveedores} proveedores, ${resumen.productos} productos, ${resumen.clientes} clientes.`,
    );
  } finally {
    await clientePostgres.end();
  }
}

main().catch((error) => {
  console.error('Error al ejecutar el seed:', error);
  process.exitCode = 1;
});
