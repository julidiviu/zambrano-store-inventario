export const METODOS_PAGO_UI = [
  { valor: 'EFECTIVO', etiqueta: 'Efectivo' },
  { valor: 'TARJETA', etiqueta: 'Tarjeta' },
  { valor: 'NEQUI', etiqueta: 'Nequi' },
  { valor: 'DAVIPLATA', etiqueta: 'Daviplata' },
  { valor: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
] as const;

export type MetodoPago = (typeof METODOS_PAGO_UI)[number]['valor'];

export function etiquetaMetodoPago(valor: string) {
  return METODOS_PAGO_UI.find((metodo) => metodo.valor === valor)?.etiqueta ?? valor;
}
