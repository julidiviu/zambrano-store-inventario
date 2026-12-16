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

export function formatearDiaMesBogota(fecha: Date) {
  const partes = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: 'numeric',
    month: 'short',
  }).formatToParts(fecha);
  const dia = partes.find((p) => p.type === 'day')?.value ?? '';
  const mes = (partes.find((p) => p.type === 'month')?.value ?? '').replace('.', '');
  return `${dia} ${mes}`;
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

export function iniciales(nombre: string) {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return '?';
  if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
  return `${palabras[0][0]}${palabras[1][0]}`.toUpperCase();
}
