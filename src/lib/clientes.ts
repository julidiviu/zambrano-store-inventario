export type ClienteBasico = {
  nombre: string | null;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
};

export type ClienteFila = ClienteBasico & {
  id: number;
  cedula: string | null;
};

export const FILTROS_ORDEN_CLIENTES = [
  { valor: 'ALFABETICO', etiqueta: 'Alfabético' },
  { valor: 'RECIENTES', etiqueta: 'Más recientes' },
] as const;

export type OrdenClientes = (typeof FILTROS_ORDEN_CLIENTES)[number]['valor'];

export type CursorClientes =
  | { orden: 'ALFABETICO'; nombre: string | null; id: number }
  | { orden: 'RECIENTES'; fecha: string; id: number };

export type PaginaClientes = {
  clientes: ClienteFila[];
  siguienteCursor: CursorClientes | null;
};

export function esOrdenClientes(valor: string | undefined): valor is OrdenClientes {
  return FILTROS_ORDEN_CLIENTES.some((filtro) => filtro.valor === valor);
}
