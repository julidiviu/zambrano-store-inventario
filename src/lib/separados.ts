import { claveDiaBogota, sumarDiasClave } from './formato';

// America/Bogota es UTC-5 todo el año (sin horario de verano).
export function calcularVencimientoSeparado(fechaCreacion: Date) {
  const dia = sumarDiasClave(claveDiaBogota(fechaCreacion), 30);
  return new Date(`${dia}T23:59:59.999-05:00`);
}
