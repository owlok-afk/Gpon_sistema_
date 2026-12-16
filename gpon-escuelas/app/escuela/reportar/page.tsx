'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import EscuelaShell from '@/components/escuela/EscuelaShell'
import { useEscuelaContext } from '@/lib/useEscuelaContext'
import { compressEvidenceImage } from '@/lib/ticketMedia'
import { useSystemAlert } from '@/components/ui/AlertProvider'
import type { Prioridad } from '@/types'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faArrowLeft,
  faCamera,
  faExclamationTriangle,
  faPaperPlane,
} from '@fortawesome/free-solid-svg-icons'

export default function EscuelaReportarPage() {
  const router = useRouter()
  const { showAlert } = useSystemAlert()
  const { loading, profile, institucion, ticketsAbiertos, reportesUso, reportesRechazados } =
    useEscuelaContext()

  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [categoria, setCategoria] = useState('')
  const [prioridad, setPrioridad] = useState<Prioridad>('media')
  const [foto, setFoto] = useState<string | null>(null)
  const [comprimiendoFoto, setComprimiendoFoto] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function manejarFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setComprimiendoFoto(true)
    try {
      const dataUrl = await compressEvidenceImage(file)
      setFoto(dataUrl)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la imagen')
    } finally {
      setComprimiendoFoto(false)
      e.target.value = ''
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!titulo.trim()) {
      setError('Describe brevemente el problema.')
      return
    }
    setGuardando(true)
    try {
      const res = await fetch('/api/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titulo, descripcion, categoria, prioridad, foto }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Error al crear reporte')

      showAlert(
        `Tu reporte ${json.ticket?.folio || ''} fue enviado al NOC.`,
        'success',
        'Falla reportada'
      )
      if (json.ticket?.id) {
        router.push(`/escuela/tickets/${json.ticket.id}`)
      } else {
        router.push('/escuela/tickets')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al enviar reporte')
    } finally {
      setGuardando(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f8fafc]">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <EscuelaShell
      profileName={profile?.full_name}
      profileEmail={profile?.email}
      institucionNombre={institucion?.nombre}
      ticketsAbiertos={ticketsAbiertos}
      reportesCount={reportesUso.length}
      reportesRechazados={reportesRechazados}
      actionButton={
        <Link href="/escuela/tickets" className="gpon-btn-secondary">
          <FontAwesomeIcon icon={faArrowLeft} className="text-xs" />
          <span>Mis Tickets</span>
        </Link>
      }
    >
      <div className="w-full max-w-3xl mx-auto flex flex-col gap-6">
        <div className="flex flex-col gap-1 pb-3 border-b border-slate-200/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
              <FontAwesomeIcon icon={faExclamationTriangle} className="text-sm" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Reportar Falla de Conectividad
              </h1>
              <p className="text-xs text-slate-500">
                Se generará un folio único para seguimiento del NOC y asignación de cuadrilla.
              </p>
            </div>
          </div>
        </div>

        <div className="w-full bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
        <form onSubmit={submit} className="space-y-5">
          {error && <div className="gpon-alert-error">{error}</div>}

          <div className="gpon-section">
            <div className="gpon-section-title">1. Descripción del incidente</div>
            <div>
              <label className="gpon-label">
                ¿Qué sucede en el plantel? <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej: Sin internet en todo el plantel"
                className="gpon-input"
              />
            </div>

            <div>
              <label className="gpon-label">Detalle del problema</label>
              <textarea
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                rows={4}
                placeholder="Ej: Desde hoy por la mañana las luces del módem están apagadas excepto Power."
                className="gpon-input resize-none"
              />
            </div>
          </div>

          <div className="gpon-section">
            <div className="gpon-section-title">2. Categoría, urgencia y evidencia</div>
            <div>
              <label className="gpon-label">Tipo de problema</label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="gpon-input"
              >
                <option value="">— Selecciona una categoría —</option>
                <option value="sin_servicio">Sin servicio</option>
                <option value="lentitud">Internet lento</option>
                <option value="intermitencia">Se va y vuelve (intermitencia)</option>
                <option value="cable_dañado">Cable o fibra dañada</option>
                <option value="equipo_dañado">Módem / ONT dañado</option>
                <option value="configuracion">Configuración / WiFi</option>
                <option value="otro">Otro</option>
              </select>
            </div>

            <div>
              <label className="gpon-label">Nivel de urgencia</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { value: 'baja', label: 'Baja', hint: 'Puede esperar', dot: 'bg-sky-500' },
                  { value: 'media', label: 'Media', hint: 'Afecta aulas', dot: 'bg-amber-500' },
                  { value: 'alta', label: 'Alta', hint: 'Todo el plantel', dot: 'bg-orange-500' },
                  { value: 'critica', label: 'Crítica', hint: 'Sin operación', dot: 'bg-rose-500' },
                ].map((u) => {
                  const activo = prioridad === u.value
                  return (
                    <button
                      key={u.value}
                      type="button"
                      onClick={() => setPrioridad(u.value as Prioridad)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        activo
                          ? 'border-[#0066cc] bg-blue-50/70 ring-2 ring-[#0066cc]/15'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${u.dot}`} />
                        <span className="text-xs font-semibold text-slate-900">{u.label}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{u.hint}</div>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label className="gpon-label">
                Evidencia fotográfica{' '}
                <span className="text-[11px] font-normal text-slate-400">
                  (opcional · mín. 640×420 px y 25 KB, foto nítida de módem/cableado)
                </span>
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="gpon-btn-outline-blue cursor-pointer">
                  <FontAwesomeIcon icon={faCamera} className="text-[11px]" />
                  {comprimiendoFoto ? 'Procesando foto...' : foto ? 'Cambiar foto' : 'Adjuntar foto'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={manejarFoto}
                    disabled={comprimiendoFoto || guardando}
                    className="hidden"
                  />
                </label>
                {foto && (
                  <div className="flex items-center gap-2">
                    <img
                      src={foto}
                      alt="Evidencia adjunta"
                      className="w-14 h-14 rounded-lg object-cover border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => setFoto(null)}
                      className="text-xs text-rose-600 hover:underline cursor-pointer"
                    >
                      Quitar
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <Link href="/escuela" className="gpon-btn-secondary">
              Cancelar
            </Link>
            <button type="submit" disabled={guardando} className="gpon-btn-primary">
              <FontAwesomeIcon icon={faPaperPlane} className="text-xs" />
              {guardando ? 'Enviando reporte...' : 'Enviar reporte'}
            </button>
          </div>
        </form>
        </div>
      </div>
    </EscuelaShell>
  )
}
