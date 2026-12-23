import { formatearDiaMesBogota, formatearHoraBogota } from './formato';

export type FiltroHistorialVentas =
  | { modo: 'fechas'; desde: string; hasta: string }
  | { modo: 'cedula'; cedula: string };

export type CursorHistorialVentas = { fecha: string; id: number };

export type ProductoVentaHistorial = {
  productoId: number;
  nombre: string;
  codigo: string;
  categoria: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
};

export type VentaHistorial = {
  id: number;
  numeroDocumento: string;
  fechaTexto: string;
  clienteNombre: string | null;
  clienteCedula: string | null;
  clienteTelefono: string | null;
  articulos: number;
  metodoPago: string;
  subtotal: number;
  descuento: number;
  total: number;
  productos: ProductoVentaHistorial[];
};

export type RespuestaHistorialVentas = {
  ventas: VentaHistorial[];
  siguienteCursor: CursorHistorialVentas | null;
};

export type ResumenHistorialVentas = {
  registros: number;
  totalVendido: number;
  ticketPromedio: number;
  descuentos: number;
};

export function normalizarCedula(texto: string) {
  return texto.replace(/\D/g, '').slice(0, 50);
}

export function calcularTicketPromedio(total: number, registros: number) {
  return registros > 0 ? Math.round(total / registros) : 0;
}

export function formatearFechaVenta(fecha: Date) {
  return `${formatearDiaMesBogota(fecha)} · ${formatearHoraBogota(fecha)}`;
}
