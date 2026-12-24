const formatoCOP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function formatearCOP(valor: number) {
  return formatoCOP.format(valor).replace(/[\u00a0\u202f]/g, ' ');
}

export function formatearCompacto(valor: number) {
  if (valor >= 1_000_000) {
    return `${(valor / 1_000_000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M`;
  }
  if (valor >= 1_000) {
    return `${Math.round(valor / 1_000).toLocaleString('es-CO')} k`;
  }
  return valor.toLocaleString('es-CO');
}

export function formatearFechaLargaBogota(fecha: Date) {
  const texto = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
    .format(fecha)
    .replace(',', '');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function formatearHoraBogota(fecha: Date) {
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(fecha)
    .replace(/[\u00a0\u202f]/g, ' ');
}

export function formatearDiaMesBogota(fecha: Date, incluirAnio = false) {
  const partes = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: 'numeric',
    month: 'short',
    ...(incluirAnio ? { year: 'numeric' } : {}),
  }).formatToParts(fecha);
  const dia = partes.find((p) => p.type === 'day')?.value ?? '';
  const mes = (partes.find((p) => p.type === 'month')?.value ?? '').replace('.', '');
  const anio = partes.find((p) => p.type === 'year')?.value ?? '';
  return incluirAnio ? `${dia} ${mes} ${anio}` : `${dia} ${mes}`;
}

export function claveDiaBogota(fecha: Date) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((p) => p.type === tipo)?.value ?? '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}

export function formatearAperturaCajaBogota(fechaApertura: Date, ahora = new Date()) {
  const hora = formatearHoraBogota(fechaApertura);
  const diaApertura = claveDiaBogota(fechaApertura);
  const diaActual = claveDiaBogota(ahora);
  if (diaApertura === diaActual) return hora;

  const incluirAnio = diaApertura.slice(0, 4) !== diaActual.slice(0, 4);
  return `${formatearDiaMesBogota(fechaApertura, incluirAnio)} ${hora}`;
}

export function sumarDiasClave(clave: string, dias: number) {
  const [anio, mes, dia] = clave.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia + dias));
  const y = String(fecha.getUTCFullYear()).padStart(4, '0');
  const m = String(fecha.getUTCMonth() + 1).padStart(2, '0');
  const d = String(fecha.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function esFechaValida(texto: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [anio, mes, dia] = texto.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

export function etiquetaDiaSemana(diaIso: string) {
  const fecha = new Date(`${diaIso}T12:00:00Z`);
  const partes = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
  }).formatToParts(fecha);
  const semana = (partes.find((p) => p.type === 'weekday')?.value ?? '').replace('.', '');
  const dia = partes.find((p) => p.type === 'day')?.value ?? '';
  return `${semana} ${dia}`;
}

export function normalizarCedula(texto: string) {
  return texto.replace(/\D/g, '').slice(0, 50);
}

export function iniciales(nombre: string) {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return '?';
  if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
  return `${palabras[0][0]}${palabras[1][0]}`.toUpperCase();
}
