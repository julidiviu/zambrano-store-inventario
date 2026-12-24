import { clientePostgres } from './index';

const TIEMPO_MAXIMO_MS = 3000;

async function consultarUnaVez() {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      clientePostgres`select 1`,
      new Promise((_, rechazar) => {
        temporizador = setTimeout(
          () => rechazar(new Error('Tiempo de espera agotado')),
          TIEMPO_MAXIMO_MS,
        );
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(temporizador);
  }
}

// Reintenta una vez para descartar una conexión vieja del pool tras reiniciar el contenedor.
export async function baseDatosDisponible() {
  if (await consultarUnaVez()) return true;
  return consultarUnaVez();
}
