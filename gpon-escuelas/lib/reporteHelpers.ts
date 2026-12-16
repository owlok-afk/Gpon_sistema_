export type EstadoReporteFase = 'enviado' | 'en_revision' | 'aprobado' | 'rechazado' | 'borrador'

const MOTIVO_START = '[MOTIVO_RECHAZO]'
const MOTIVO_END = '[/MOTIVO_RECHAZO]'

/**
 * Normaliza estados legados ('revisado' -> 'aprobado', 'observado' -> 'rechazado')
 * al flujo oficial de 3 fases + rechazo.
 */
export function normalizarEstadoReporte(estado?: string | null): EstadoReporteFase {
  if (!estado || estado === 'enviado') return 'enviado'
  if (estado === 'en_revision') return 'en_revision'
  if (estado === 'aprobado' || estado === 'revisado') return 'aprobado'
  if (estado === 'rechazado' || estado === 'observado') return 'rechazado'
  if (estado === 'borrador') return 'borrador'
  return 'enviado'
}

export function getMetaEstadoReporte(estado?: string | null) {
  const fase = normalizarEstadoReporte(estado)
  switch (fase) {
    case 'en_revision':
      return {
        fase,
        paso: 2,
        label: 'En revisión',
        descripcion: 'El administrador está revisando la redacción y evidencias.',
        badgeClass:
          'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
        dotClass: 'bg-sky-500',
      }
    case 'aprobado':
      return {
        fase,
        paso: 3,
        label: 'Aprobado',
        descripcion: 'Reporte validado y aprobado oficialmente por el administrador.',
        badgeClass:
          'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        dotClass: 'bg-emerald-500',
      }
    case 'rechazado':
      return {
        fase,
        paso: 0,
        label: 'Rechazado',
        descripcion: 'No aprobó la revisión; requiere corrección y nuevo envío de la escuela.',
        badgeClass:
          'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
        dotClass: 'bg-rose-500',
      }
    default:
      return {
        fase: 'enviado' as const,
        paso: 1,
        label: 'Enviado',
        descripcion: 'Recibido en plataforma; en espera de revisión del administrador.',
        badgeClass:
          'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        dotClass: 'bg-amber-500',
      }
  }
}

export function stripMotivoRechazo(raw?: string | null): string {
  return String(raw || '')
    .replace(/\[MOTIVO_RECHAZO\][\s\S]*?\[\/MOTIVO_RECHAZO\]/g, '')
    .trim()
}

export function encodeObservacionesConRechazo(
  observacionesActuales: string | null | undefined,
  motivo: string
): string {
  const limpias = stripMotivoRechazo(observacionesActuales)
  const motivoLimpio = motivo.trim()
  if (!motivoLimpio) return limpias
  const bloque = `${MOTIVO_START}${motivoLimpio}${MOTIVO_END}`
  return limpias ? `${limpias}\n\n${bloque}` : bloque
}

export function parseObservacionesReporte(raw?: string | null): {
  observacionesLimpias: string
  motivoRechazo: string | null
} {
  const input = String(raw || '')
  let motivoRechazo: string | null = null

  const observacionesLimpias = input
    .replace(/\[MOTIVO_RECHAZO\]([\s\S]*?)\[\/MOTIVO_RECHAZO\]/g, (_m, inner: string) => {
      const val = String(inner || '').trim()
      if (val) motivoRechazo = val
      return ''
    })
    .trim()

  return { observacionesLimpias, motivoRechazo }
}
