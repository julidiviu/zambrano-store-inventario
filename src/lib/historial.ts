export const PERIODOS_HISTORIAL = [
  { valor: 'hoy', etiqueta: 'Hoy' },
  { valor: 'mes', etiqueta: 'Este mes' },
  { valor: 'anio', etiqueta: 'Año' },
] as const;

export type PeriodoHistorial = (typeof PERIODOS_HISTORIAL)[number]['valor'];

export const TAMANO_LOTE_HISTORIAL = 30;

export function esPeriodoHistorial(valor: string | undefined): valor is PeriodoHistorial {
  return valor !== undefined && PERIODOS_HISTORIAL.some((periodo) => periodo.valor === valor);
}

export function rangoPeriodoHistorial(periodo: PeriodoHistorial, hoy: string) {
  if (periodo === 'hoy') return { desde: hoy, hasta: hoy };
  if (periodo === 'mes') return { desde: `${hoy.slice(0, 8)}01`, hasta: hoy };
  return { desde: `${hoy.slice(0, 4)}-01-01`, hasta: hoy };
}
