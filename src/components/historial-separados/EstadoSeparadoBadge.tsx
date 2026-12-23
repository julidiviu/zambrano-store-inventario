import { Badge } from '@/components/ui/Badge';
import { etiquetaEstadoSeparado, type EstadoSeparado } from '@/lib/historial-separados';

const VARIANTE: Record<EstadoSeparado, 'alerta' | 'exito' | 'peligro' | 'neutro'> = {
  PENDIENTE: 'alerta',
  PAGADO: 'exito',
  VENCIDO: 'peligro',
  ANULADO: 'neutro',
};

export function EstadoSeparadoBadge({
  estado,
  className = '',
}: {
  estado: EstadoSeparado;
  className?: string;
}) {
  return (
    <Badge variante={VARIANTE[estado]} className={`whitespace-nowrap ${className}`}>
      {etiquetaEstadoSeparado(estado)}
    </Badge>
  );
}
