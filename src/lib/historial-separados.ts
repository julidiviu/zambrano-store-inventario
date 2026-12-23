export const ESTADOS_FILTRO_SEPARADOS = [
  { valor: 'TODOS', etiqueta: 'Todos' },
  { valor: 'PENDIENTE', etiqueta: 'Pendientes' },
  { valor: 'PAGADO', etiqueta: 'Pagados' },
  { valor: 'VENCIDO', etiqueta: 'Vencidos' },
  { valor: 'ANULADO', etiqueta: 'Anulados' },
] as const;

export type EstadoFiltroSeparados = (typeof ESTADOS_FILTRO_SEPARADOS)[number]['valor'];
export type EstadoSeparado = Exclude<EstadoFiltroSeparados, 'TODOS'>;

const ETIQUETAS_ESTADO: Record<EstadoSeparado, string> = {
  PENDIENTE: 'Pendiente',
  PAGADO: 'Pagado',
  VENCIDO: 'Vencido',
  ANULADO: 'Anulado',
};

export function esEstadoSeparado(valor: string | undefined): valor is EstadoSeparado {
  return (
    valor !== undefined &&
    ESTADOS_FILTRO_SEPARADOS.some(
      (estado) => estado.valor === valor && estado.valor !== 'TODOS',
    )
  );
}

export function etiquetaEstadoSeparado(estado: EstadoSeparado) {
  return ETIQUETAS_ESTADO[estado];
}

export function etiquetaEstadoFiltro(estado: EstadoFiltroSeparados) {
  return (
    ESTADOS_FILTRO_SEPARADOS.find((opcion) => opcion.valor === estado)?.etiqueta ?? 'Todos'
  );
}

export type FiltroHistorialSeparados =
  | { modo: 'fechas'; desde: string; hasta: string; estado: EstadoSeparado | null }
  | { modo: 'cliente'; q: string; estado: EstadoSeparado | null };

export type CursorHistorialSeparados = { fecha: string; id: number };

export type ProductoSeparadoHistorial = {
  productoId: number;
  nombre: string;
  codigo: string;
  categoria: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
};

export type AbonoSeparadoHistorial = {
  id: number;
  numeroAbono: number;
  fechaTexto: string;
  metodoPago: string;
  monto: number;
  saldoRestante: number;
};

export type SeparadoHistorial = {
  id: number;
  numeroDocumento: string;
  fechaCreacionTexto: string;
  fechaVencimientoTexto: string;
  vencimientoDetalle: string;
  estado: EstadoSeparado;
  clienteNombre: string | null;
  clienteCedula: string | null;
  clienteTelefono: string | null;
  clienteCorreo: string | null;
  clienteDireccion: string | null;
  subtotal: number;
  descuento: number;
  total: number;
  abonado: number;
  saldoPendiente: number;
  abonosCount: number;
  articulos: number;
  productos: ProductoSeparadoHistorial[];
  abonos: AbonoSeparadoHistorial[];
};

export type RespuestaHistorialSeparados = {
  separados: SeparadoHistorial[];
  siguienteCursor: CursorHistorialSeparados | null;
};

export type ResumenHistorialSeparados = {
  registros: number;
  saldoPorCobrar: number;
  abonosRecibidos: number;
  vencidos: number;
};

export function normalizarBusquedaSeparados(texto: string) {
  return texto.trim().slice(0, 100);
}

export function diferenciaDiasCalendario(desdeClave: string, hastaClave: string) {
  const [anioDesde, mesDesde, diaDesde] = desdeClave.split('-').map(Number);
  const [anioHasta, mesHasta, diaHasta] = hastaClave.split('-').map(Number);
  return Math.round(
    (Date.UTC(anioHasta, mesHasta - 1, diaHasta) -
      Date.UTC(anioDesde, mesDesde - 1, diaDesde)) /
      86_400_000,
  );
}

export function textoVencimiento(
  estado: EstadoSeparado,
  diasRestantes: number,
): string {
  if (estado === 'PAGADO') return 'pagado';
  if (estado === 'ANULADO') return 'anulado';
  if (estado === 'VENCIDO') return 'vencido';
  if (diasRestantes === 0) return 'vence hoy';
  if (diasRestantes === 1) return 'en 1 día';
  if (diasRestantes > 1) return `en ${diasRestantes} días`;
  if (diasRestantes === -1) return 'venció hace 1 día';
  return `venció hace ${Math.abs(diasRestantes)} días`;
}
