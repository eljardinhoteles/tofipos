import { useEffect, useMemo, useState } from 'react';
import { Warning } from '@phosphor-icons/react';
import { isOperativeComanda } from '../../db/comandaState';

const UMBRAL_HORAS = 12;

interface ComandaMin {
  id: string;
  mesa_id: string;
  mesa_nombre?: string;
  estado: string;
  created_at: string;
  habitacion_cuenta_id?: string;
  sincronizado?: boolean;
}

function antiguedad(horas: number) {
  if (horas >= 48) return `${Math.floor(horas / 24)} días`;
  if (horas >= 24) return '1 día';
  return `${Math.floor(horas)} h`;
}

/**
 * Aviso permanente (no se puede cerrar) de mesas con la cuenta abierta desde hace más de 12 horas:
 * suelen ser mesas que se quedaron sin cobrar o sin anular. Desaparece solo cuando se cierran.
 */
export function AlertaMesasAbiertas({ comandas, mesas }: { comandas: ComandaMin[]; mesas: { id: string; nombre: string }[] }) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const viejas = useMemo(() => {
    const nombre = new Map(mesas.map(m => [m.id, m.nombre]));
    const porMesa = new Map<string, { nombre: string; horas: number }>();
    for (const c of comandas) {
      if (!isOperativeComanda(c as any)) continue;
      // Reservas, delivery y pedidos locales usan ids virtuales: no son mesas.
      if (/^(reserva_|delivery_|local_)/.test(c.mesa_id)) continue;
      // Comandas de mesas que ya no existen no se pueden ver ni cerrar desde el mapa: no cuentan.
      if (!nombre.has(c.mesa_id)) continue;
      const t = new Date(c.created_at).getTime();
      if (!Number.isFinite(t)) continue;
      const horas = (ahora - t) / 3_600_000;
      if (horas < UMBRAL_HORAS) continue;
      const prev = porMesa.get(c.mesa_id);
      if (!prev || horas > prev.horas) porMesa.set(c.mesa_id, { nombre: nombre.get(c.mesa_id) || 'Mesa', horas });
    }
    return [...porMesa.values()].sort((a, b) => b.horas - a.horas);
  }, [comandas, mesas, ahora]);

  if (viejas.length === 0) return null;

  return (
    <div role="alert" className="mb-4 flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-destructive">
      <Warning size={20} weight="fill" className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-sm font-semibold">
          {viejas.length === 1 ? '1 mesa lleva' : `${viejas.length} mesas llevan`} abierta{viejas.length === 1 ? '' : 's'} más de {UMBRAL_HORAS} horas
        </p>
        <p className="text-sm">
          {viejas.map(v => `${v.nombre} (${antiguedad(v.horas)})`).join(' · ')}
        </p>
        <p className="text-xs opacity-80">Cóbralas o anúlalas para cerrarlas.</p>
      </div>
    </div>
  );
}
