import { loadEnvFile } from 'node:process';
import { sql } from 'drizzle-orm';
import { CATEGORIAS_BASE } from './categorias-base';
import { categoriasProducto } from './schema';

async function main() {
  try {
    loadEnvFile();
  } catch {
    // En producción las variables vienen del entorno del contenedor.
  }

  const { clientePostgres, db } = await import('./index');

  try {
    const creadas = await db.transaction(async (tx) => {
      const [estado] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(categoriasProducto);
      if ((estado?.total ?? 0) > 0) return 0;

      const filas = await tx
        .insert(categoriasProducto)
        .values(CATEGORIAS_BASE.map((nombre) => ({ nombre })))
        .onConflictDoNothing({ target: categoriasProducto.nombre })
        .returning({ id: categoriasProducto.id });
      return filas.length;
    });

    console.log(
      creadas > 0
        ? `Categorías base creadas: ${creadas}.`
        : 'Categorías base omitidas: la tabla ya tiene datos.',
    );
  } finally {
    await clientePostgres.end();
  }
}

main().catch((error) => {
  console.error('Error al crear las categorías base:', error);
  process.exitCode = 1;
});
