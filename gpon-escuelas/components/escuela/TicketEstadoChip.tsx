import type { EstadoTicket } from '@/types'

const CONFIG: Record<
  EstadoTicket,
  { label: string; bg: string; text: string; border: string; punto: string }
> = {
  abierto: {
    label: 'Abierto',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-100',
    punto: 'bg-amber-500',
  },
  en_revision: {
    label: 'En revisión',
    bg: 'bg-sky-50',
    text: 'text-sky-700',
    border: 'border-sky-100',
    punto: 'bg-sky-500',
  },
  programado: {
    label: 'Programado',
    bg: 'bg-sky-50',
    text: 'text-sky-700',
    border: 'border-sky-100',
    punto: 'bg-sky-500',
  },
  en_camino: {
    label: 'En camino',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-100',
    punto: 'bg-blue-500',
  },
  en_proceso: {
    label: 'En sitio (Atendiendo)',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    punto: 'bg-emerald-500',
  },
  resuelto: {
    label: 'Resuelto',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-100',
    punto: 'bg-emerald-500',
  },
  cancelado: {
    label: 'Cancelado',
    bg: 'bg-slate-50',
    text: 'text-slate-600',
    border: 'border-slate-200',
    punto: 'bg-slate-400',
  },
}

export default function TicketEstadoChip({ estado }: { estado: EstadoTicket }) {
  const c = CONFIG[estado] || CONFIG.abierto
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${c.bg} ${c.text} ${c.border}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${c.punto}`} />
      {c.label}
    </span>
  )
}
