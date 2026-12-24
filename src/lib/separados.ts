import { claveDiaBogota, formatearCOP, sumarDiasClave } from './formato';

// America/Bogota es UTC-5 todo el año (sin horario de verano).
export function calcularVencimientoSeparado(fechaCreacion: Date) {
  const dia = sumarDiasClave(claveDiaBogota(fechaCreacion), 30);
  return new Date(`${dia}T23:59:59.999-05:00`);
}

export function validarMontoAbono({
  siguienteAbono,
  saldoActual,
  monto,
}: {
  siguienteAbono: number;
  saldoActual: number;
  monto: number;
}): string | null {
  if (siguienteAbono === 3 && monto !== saldoActual) {
    return 'El tercer abono debe saldar la totalidad del saldo pendiente.';
  }
  if (monto > saldoActual) {
    return `El abono no puede superar el saldo pendiente de ${formatearCOP(saldoActual)}.`;
  }
  return null;
}
