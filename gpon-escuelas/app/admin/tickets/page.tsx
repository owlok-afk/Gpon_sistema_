'use client'

import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import AdminSidebar from '@/components/admin/AdminSidebar'
import AdminHeader from '@/components/admin/AdminHeader'
import { useSystemAlert } from '@/components/ui/AlertProvider'

import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faPlus,
  faSearch,
  faTicketAlt,
  faWrench,
  faExclamationTriangle,
  faCheckCircle,
  faHourglassHalf,
  faTimes,
  faTrash,
  faEye,
  faPaperPlane,
  faCalendarPlus,
  faClock,
  faUser,
  faBuilding,
  faLock,
  faCamera,
  faImage,
  faFileExcel,
  faChevronLeft,
  faChevronRight,
} from '@fortawesome/free-solid-svg-icons'
import TicketComentarioContenido from '@/components/TicketComentarioContenido'
import { compressEvidenceImage } from '@/lib/ticketMedia'
import { exportarAExcel } from '@/lib/exportExcel'

type TipoTicket = 'incidencia' | 'mantenimiento'
type EstadoTicket =
  | 'abierto'
  | 'en_revision'
  | 'programado'
  | 'en_camino'
  | 'en_proceso'
  | 'resuelto'
  | 'cancelado'
type Prioridad = 'baja' | 'media' | 'alta' | 'critica'

type Ticket = {
  id: number
  folio: string
  tipo: TipoTicket
  institucion_id: number | null
  creado_por: string | null
  ticket_origen_id: number | null
  titulo: string
  descripcion: string | null
  categoria: string | null
  prioridad: Prioridad
  cuadrilla: string | null
  estado: EstadoTicket
  programado_para: string | null
  resuelto_en: string | null
  created_at: string
  updated_at: string
}

type Comentario = {
  id: number
  ticket_id: number
  autor_id: string | null
  autor_rol: string | null
  contenido: string
  es_interno: boolean
  created_at: string
}

type Profile = {
  id: string
  email: string
  full_name: string | null
  role: 'admin' | 'tecnico' | 'escuela'
}

type InstitucionMin = {
  id: number
  nombre: string
  cct: string | null
}

type TecnicoMin = {
  id: string
  full_name: string | null
  email: string
}

// ============================================================
// CHIPS
// ============================================================
function ChipEstado({ estado }: { estado: EstadoTicket }) {
  const config: Record<EstadoTicket, { label: string; bg: string; text: string; border: string; icon: any }> = {
    abierto: { label: 'Abierto', bg: 'bg-amber-50 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-200 dark:border-amber-800', icon: faExclamationTriangle },
    en_revision: { label: 'En revisión', bg: 'bg-sky-50 dark:bg-sky-950/40', text: 'text-sky-700 dark:text-sky-300', border: 'border-sky-200 dark:border-sky-800', icon: faEye },
    programado: { label: 'Programado', bg: 'bg-sky-50 dark:bg-sky-950/40', text: 'text-sky-700 dark:text-sky-300', border: 'border-sky-200 dark:border-sky-800', icon: faCalendarPlus },
    en_camino: { label: 'En camino', bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-200 dark:border-blue-800', icon: faClock },
    en_proceso: { label: 'En proceso', bg: 'bg-cyan-50 dark:bg-cyan-950/40', text: 'text-cyan-700 dark:text-cyan-300', border: 'border-cyan-200 dark:border-cyan-800', icon: faWrench },
    resuelto: { label: 'Resuelto', bg: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-200 dark:border-emerald-800', icon: faCheckCircle },
    cancelado: { label: 'Cancelado', bg: 'bg-slate-50 dark:bg-slate-800', text: 'text-slate-600 dark:text-slate-300', border: 'border-slate-200 dark:border-slate-700', icon: faTimes },
  }
  const c = config[estado]
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${c.bg} ${c.text} ${c.border}`}>
      <FontAwesomeIcon icon={c.icon} className="text-[9px]" />
      {c.label}
    </span>
  )
}

function ChipPrioridad({ prioridad }: { prioridad: Prioridad }) {
  const config: Record<Prioridad, { label: string; bg: string; text: string; border: string }> = {
    baja: { label: 'Baja', bg: 'bg-slate-50 dark:bg-slate-800', text: 'text-slate-600 dark:text-slate-300', border: 'border-slate-200 dark:border-slate-700' },
    media: { label: 'Media', bg: 'bg-sky-50 dark:bg-sky-950/40', text: 'text-sky-700 dark:text-sky-300', border: 'border-sky-100 dark:border-sky-800' },
    alta: { label: 'Alta', bg: 'bg-amber-50 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-100 dark:border-amber-800' },
    critica: { label: 'Crítica', bg: 'bg-rose-50 dark:bg-rose-950/40', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-100 dark:border-rose-800' },
  }
  const c = config[prioridad]
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${c.bg} ${c.text} ${c.border}`}>
      {c.label}
    </span>
  )
}

function ChipTipo({ tipo }: { tipo: TipoTicket }) {
  if (tipo === 'mantenimiento') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-800">
        <FontAwesomeIcon icon={faWrench} className="text-[9px]" />
        Mantenimiento
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-100 dark:border-rose-800">
      <FontAwesomeIcon icon={faExclamationTriangle} className="text-[9px]" />
      Incidencia
    </span>
  )
}

// ============================================================
// MODAL CREAR TICKET
// ============================================================
function ModalCrearTicket({
  instituciones,
  onClose,
  onCreated,
}: {
  instituciones: InstitucionMin[]
  onClose: () => void
  onCreated: () => void
}) {
  const [institucionId, setInstitucionId] = useState('')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [categoria, setCategoria] = useState('')
  const [prioridad, setPrioridad] = useState<Prioridad>('media')
  const [foto, setFoto] = useState<string | null>(null)
  const [comprimiendoFoto, setComprimiendoFoto] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const categorias = [
    'sin_servicio',
    'lentitud',
    'intermitencia',
    'cable_dañado',
    'equipo_dañado',
    'configuracion',
    'otro',
  ]

  async function manejarFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setComprimiendoFoto(true)
    try {
      const dataUrl = await compressEvidenceImage(file)
      setFoto(dataUrl)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la foto')
    } finally {
      setComprimiendoFoto(false)
      e.target.value = ''
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!institucionId) {
      setError('Selecciona la institución educativa afectada.')
      return
    }

    if (!titulo.trim()) {
      setError('El título es obligatorio.')
      return
    }

    setGuardando(true)
    try {
      const res = await fetch('/api/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institucion_id: Number(institucionId),
          titulo,
          descripcion,
          categoria,
          prioridad,
          foto,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Error al crear')

      onCreated()
      onClose()
    } catch (err: any) {
      setError(err.message || 'Error desconocido')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="gpon-modal-card">
      <div className="gpon-modal-header">
        <div className="flex items-center gap-3">
          <div className="gpon-modal-icon">
            <FontAwesomeIcon icon={faPlus} className="text-sm" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
              Nueva Incidencia Técnica
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Registra una falla para un plantel educativo y asígnale seguimiento
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          disabled={guardando}
          aria-label="Cerrar"
        >
          <FontAwesomeIcon icon={faTimes} />
        </button>
      </div>

      <form onSubmit={submit} noValidate className="p-5 space-y-4">
        {error && (
          <div className="gpon-alert-error">
            {error}
          </div>
        )}

        <div className="gpon-section">
          <div className="gpon-section-title">1. Plantel y descripción</div>
          <div>
            <label className="gpon-label">
              Institución Educativa <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={institucionId}
              onChange={(e) => setInstitucionId(e.target.value)}
              className="gpon-input"
            >
              <option value="">— Selecciona una escuela —</option>
              {instituciones.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.nombre} {inst.cct ? `(${inst.cct})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="gpon-label">
              Título de la incidencia <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej: Internet lento en laboratorio"
              className="gpon-input"
            />
          </div>

          <div>
            <label className="gpon-label">
              Descripción
            </label>
            <textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows={3}
              placeholder="Describe el problema con detalle..."
              className="gpon-input resize-none"
            />
          </div>
        </div>

        <div className="gpon-section">
          <div className="gpon-section-title">2. Clasificación y urgencia</div>
          <div>
            <label className="gpon-label">
              Categoría
            </label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="gpon-input"
            >
              <option value="">— Sin categoría —</option>
              {categorias.map((c) => (
                <option key={c} value={c}>
                  {c.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="gpon-label">
              Prioridad
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { value: 'baja', label: 'Baja', dot: 'bg-sky-500' },
                { value: 'media', label: 'Media', dot: 'bg-amber-500' },
                { value: 'alta', label: 'Alta', dot: 'bg-orange-500' },
                { value: 'critica', label: 'Crítica', dot: 'bg-rose-500' },
              ].map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPrioridad(p.value as Prioridad)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                    prioridad === p.value
                      ? 'border-[#0066cc] bg-blue-50/70 dark:bg-blue-950/40 ring-2 ring-[#0066cc]/15'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${p.dot}`} />
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="gpon-label">
              Evidencia fotográfica <span className="text-[11px] font-normal text-slate-400">(opcional)</span>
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
                    className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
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

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={guardando}
            className="gpon-btn-secondary"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="gpon-btn-primary"
          >
            {guardando ? 'Creando...' : 'Crear incidencia'}
          </button>
        </div>
      </form>
    </div>
  )
}

// ============================================================
// MODAL DETALLE TICKET
// ============================================================
function ModalDetalleTicket({
  ticket,
  institucionNombre,
  tecnicos,
  comentarios,
  cargandoComentarios,
  onClose,
  onActualizado,
  puedeEditar,
  esAdmin,
}: {
  ticket: Ticket
  institucionNombre?: string
  tecnicos: TecnicoMin[]
  comentarios: Comentario[]
  cargandoComentarios: boolean
  onClose: () => void
  onActualizado: () => void
  puedeEditar: boolean
  esAdmin: boolean
}) {
  const [estado, setEstado] = useState<EstadoTicket>(ticket.estado)
  const [cuadrilla, setCuadrilla] = useState(ticket.cuadrilla || '')
  const [comentario, setComentario] = useState('')
  const [fotoComentario, setFotoComentario] = useState<string | null>(null)
  const [comprimiendoFoto, setComprimiendoFoto] = useState(false)
  const [esInterno, setEsInterno] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [enviandoComentario, setEnviandoComentario] = useState(false)
  const [mostrarAgendar, setMostrarAgendar] = useState(false)

  // Programar visita sobre el mismo ticket (fecha e indicaciones; técnico se elige una sola vez arriba)
  const [mantDescripcion, setMantDescripcion] = useState('')
  const [mantFecha, setMantFecha] = useState('')
  const { showAlert } = useSystemAlert()

  const estadosDisponibles: { value: EstadoTicket; label: string }[] = esAdmin
    ? [
        { value: 'abierto', label: 'Abierto' },
        { value: 'en_revision', label: 'En revisión' },
        { value: 'programado', label: 'Programado' },
        { value: 'en_camino', label: 'En camino' },
        { value: 'en_proceso', label: 'En proceso' },
        { value: 'resuelto', label: 'Resuelto' },
        { value: 'cancelado', label: 'Cancelado' },
      ]
    : [
        { value: 'en_revision', label: 'En revisión' },
        { value: 'programado', label: 'Programado' },
        { value: 'en_camino', label: 'En camino' },
        { value: 'en_proceso', label: 'En proceso' },
        { value: 'resuelto', label: 'Resuelto' },
      ]

  const nombresTecnicos = tecnicos.map((t) => t.full_name || t.email)
  const tieneCuadrillaLegacy = Boolean(cuadrilla && !nombresTecnicos.includes(cuadrilla))

  async function guardarCambios() {
    setGuardando(true)
    try {
      const payload: Record<string, unknown> = { estado }
      if (esAdmin) {
        payload.cuadrilla = cuadrilla
      }
      const res = await fetch(`/api/ticket/${ticket.id}/estado`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Error')
      onActualizado()
      showAlert('Cambios guardados correctamente.', 'success')
    } catch (err: any) {
      showAlert(err.message || 'Error al guardar cambios', 'error')
    } finally {
      setGuardando(false)
    }
  }

  async function manejarFotoComentario(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setComprimiendoFoto(true)
    try {
      const dataUrl = await compressEvidenceImage(file)
      setFotoComentario(dataUrl)
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : 'No se pudo procesar la foto', 'error')
    } finally {
      setComprimiendoFoto(false)
      e.target.value = ''
    }
  }

  async function enviarComentario() {
    if (!comentario.trim() && !fotoComentario) return
    setEnviandoComentario(true)
    try {
      const res = await fetch(`/api/ticket/${ticket.id}/comentario`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contenido: comentario.trim() || 'Evidencia fotográfica adjunta',
          foto: fotoComentario,
          es_interno: esInterno,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Error')
      setComentario('')
      setFotoComentario(null)
      setEsInterno(false)
      onActualizado()
    } catch (err: any) {
      showAlert(err.message || 'Error al enviar comentario', 'error')
    } finally {
      setEnviandoComentario(false)
    }
  }

  async function agendarMantenimiento() {
    if (!mantFecha) {
      showAlert('Selecciona la fecha y hora programada.', 'warning', 'Fecha requerida')
      return
    }
    setGuardando(true)
    try {
      const res = await fetch(`/api/ticket/${ticket.id}/agendar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          descripcion: mantDescripcion,
          programado_para: new Date(mantFecha).toISOString(),
          cuadrilla: cuadrilla || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Error')
      setEstado('programado')
      onActualizado()
      setMostrarAgendar(false)
      setMantDescripcion('')
      setMantFecha('')
      showAlert('Visita técnica programada en este folio.', 'success')
    } catch (err: any) {
      showAlert(err.message || 'Error al programar visita', 'error')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="gpon-modal-card max-h-[92vh] overflow-y-auto">
      <div className="gpon-modal-header sticky top-0 z-10">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="text-base font-bold text-slate-900 dark:text-white font-mono">
            {ticket.folio}
          </h2>
          <ChipTipo tipo={ticket.tipo} />
          <ChipEstado estado={ticket.estado} />
          <ChipPrioridad prioridad={ticket.prioridad} />
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          disabled={guardando}
          aria-label="Cerrar"
        >
          <FontAwesomeIcon icon={faTimes} />
        </button>
      </div>

      <div className="p-5 space-y-5">
        {/* Info */}
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">{ticket.titulo}</h3>
          {ticket.descripcion && (
            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{ticket.descripcion}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          {institucionNombre && (
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 rounded-lg p-3 col-span-2">
              <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Institución Educativa</span>
              <span className="font-semibold text-slate-900 dark:text-white">{institucionNombre}</span>
            </div>
          )}
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 rounded-lg p-3">
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Creado</span>
            <span className="font-medium text-slate-900 dark:text-white">
              {new Date(ticket.created_at).toLocaleString('es-MX')}
            </span>
          </div>
          {ticket.categoria && (
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 rounded-lg p-3">
              <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Categoría</span>
              <span className="font-medium text-slate-900 dark:text-white capitalize">
                {ticket.categoria.replace('_', ' ')}
              </span>
            </div>
          )}
          {ticket.programado_para && (
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 rounded-lg p-3">
              <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Programado para</span>
              <span className="font-medium text-slate-900 dark:text-white">
                {new Date(ticket.programado_para).toLocaleString('es-MX')}
              </span>
            </div>
          )}
          {ticket.ticket_origen_id && (
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 rounded-lg p-3">
              <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Origen</span>
              <span className="font-medium text-slate-900 dark:text-white font-mono">
                Ticket #{ticket.ticket_origen_id}
              </span>
            </div>
          )}
        </div>

        {/* Edición de estado (solo admin/técnico) */}
        {puedeEditar && (
          <div className="gpon-section">
            <div className="gpon-section-title">Gestión y asignación del ticket</div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="gpon-label">
                  Estado
                </label>
                <select
                  value={estado}
                  onChange={(e) => setEstado(e.target.value as EstadoTicket)}
                  className="gpon-input"
                >
                  {estadosDisponibles.map((e) => (
                    <option key={e.value} value={e.value}>
                      {e.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="gpon-label">
                  Técnico / Cuadrilla asignada
                </label>
                {esAdmin ? (
                  <select
                    value={cuadrilla}
                    onChange={(e) => setCuadrilla(e.target.value)}
                    className="gpon-input"
                  >
                    <option value="">— Sin asignar —</option>
                    {tieneCuadrillaLegacy && (
                      <option value={cuadrilla}>{cuadrilla}</option>
                    )}
                    {tecnicos.map((tec) => {
                      const label = tec.full_name || tec.email
                      return (
                        <option key={tec.id} value={label}>
                          {label} ({tec.email})
                        </option>
                      )
                    })}
                  </select>
                ) : (
                  <div className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                    {ticket.cuadrilla || 'Sin asignar (solo el administrador asigna)'}
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2 flex-wrap pt-1">
              <button
                onClick={guardarCambios}
                disabled={guardando}
                className="gpon-btn-primary"
              >
                {guardando ? 'Guardando...' : 'Guardar cambios'}
              </button>

              {esAdmin && ticket.estado !== 'resuelto' && ticket.estado !== 'cancelado' && (
                <button
                  onClick={() => setMostrarAgendar(!mostrarAgendar)}
                  className="gpon-btn-secondary"
                >
                  <FontAwesomeIcon icon={faCalendarPlus} className="text-xs text-[#0066cc]" />
                  {mostrarAgendar ? 'Ocultar agenda' : 'Programar visita'}
                </button>
              )}
            </div>

            {/* Formulario programar visita sobre el mismo ticket */}
            {esAdmin && mostrarAgendar && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-3">
                <div>
                  <label className="gpon-label">
                    Fecha y hora programada *
                  </label>
                  <input
                    type="datetime-local"
                    value={mantFecha}
                    onChange={(e) => setMantFecha(e.target.value)}
                    className="gpon-input"
                  />
                </div>
                <div>
                  <label className="gpon-label">
                    Indicaciones de la visita (opcional)
                  </label>
                  <textarea
                    value={mantDescripcion}
                    onChange={(e) => setMantDescripcion(e.target.value)}
                    rows={2}
                    placeholder="Ej: Revisión de empalme en poste y verificación de señal ONT"
                    className="gpon-input resize-none"
                  />
                </div>
                <button
                  onClick={agendarMantenimiento}
                  disabled={guardando}
                  className="gpon-btn-primary w-full"
                >
                  {guardando ? 'Guardando...' : 'Confirmar visita en este folio'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Comentarios */}
        <div>
          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
            Historial y comentarios
          </h3>

          {cargandoComentarios ? (
            <div className="text-center py-4 text-slate-400 text-xs">Cargando...</div>
          ) : comentarios.length === 0 ? (
            <div className="text-center py-4 text-slate-400 text-xs">
              Sin comentarios aún.
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {comentarios.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-lg p-3 text-xs ${
                    c.es_interno
                      ? 'bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-800'
                      : 'bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {c.autor_rol === 'escuela'
                        ? 'Escuela'
                        : c.autor_rol === 'admin'
                        ? 'Admin'
                        : c.autor_rol === 'tecnico'
                        ? 'Técnico'
                        : 'Sistema'}
                      {c.es_interno && (
                        <span className="ml-2 text-[10px] text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                          <FontAwesomeIcon icon={faLock} className="text-[8px]" /> interno
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(c.created_at).toLocaleString('es-MX')}
                    </span>
                  </div>
                  <TicketComentarioContenido contenido={c.contenido} />
                </div>
              ))}
            </div>
          )}

          {/* Nuevo comentario */}
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <textarea
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              rows={2}
              placeholder="Escribe un comentario..."
              className="gpon-input resize-none"
            />
            {fotoComentario && (
              <div className="mt-2 flex items-center gap-2">
                <img
                  src={fotoComentario}
                  alt="Vista previa"
                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                />
                <button
                  type="button"
                  onClick={() => setFotoComentario(null)}
                  className="text-xs text-rose-600 hover:underline cursor-pointer"
                >
                  Quitar foto
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
              <div className="flex items-center gap-3 flex-wrap">
                <label className="gpon-btn-secondary cursor-pointer text-xs">
                  <FontAwesomeIcon icon={faImage} className="text-[11px]" />
                  {comprimiendoFoto ? 'Procesando...' : 'Foto'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={manejarFotoComentario}
                    disabled={comprimiendoFoto || enviandoComentario}
                    className="hidden"
                  />
                </label>
                {puedeEditar && (
                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={esInterno}
                      onChange={(e) => setEsInterno(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 dark:bg-slate-800 text-[#0066cc]"
                    />
                    Interno (solo equipo)
                  </label>
                )}
              </div>
              <button
                onClick={enviarComentario}
                disabled={enviandoComentario || (!comentario.trim() && !fotoComentario)}
                className="gpon-btn-primary"
              >
                <FontAwesomeIcon icon={faPaperPlane} className="text-[10px]" />
                {enviandoComentario ? 'Enviando...' : 'Comentar'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// PÁGINA
// ============================================================
export default function AdminTickets() {
  const router = useRouter()
  const { showAlert, confirmar } = useSystemAlert()
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [instituciones, setInstituciones] = useState<InstitucionMin[]>([])
  const [tecnicos, setTecnicos] = useState<TecnicoMin[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState<EstadoTicket | 'todos'>('todos')
  const [filtroTipo, setFiltroTipo] = useState<TipoTicket | 'todos'>('todos')
  const [seleccionado, setSeleccionado] = useState<Ticket | null>(null)
  const [comentarios, setComentarios] = useState<Comentario[]>([])
  const [cargandoComentarios, setCargandoComentarios] = useState(false)
  const [mostrarCrear, setMostrarCrear] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [paginaActual, setPaginaActual] = useState(1)
  const POR_PAGINA = 12

  useEffect(() => {
    cargar()
  }, [])

  useEffect(() => {
    if (seleccionado || mostrarCrear) return
    const timer = setInterval(() => {
      cargar(true)
    }, 15000)
    return () => clearInterval(timer)
  }, [seleccionado, mostrarCrear])

  async function cargar(silencioso = false) {
    try {
      if (!silencioso) setLoading(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()
      if (!prof || !['admin', 'tecnico'].includes(prof.role)) {
        router.push(prof?.role === 'escuela' ? '/escuela' : '/login')
        return
      }
      setProfile(prof)

      const [{ data, error }, { data: insts }, { data: tecs }] = await Promise.all([
        supabase
          .from('tickets')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('instituciones')
          .select('id, nombre, cct')
          .order('nombre', { ascending: true }),
        supabase
          .from('profiles')
          .select('id, full_name, email')
          .eq('role', 'tecnico')
          .eq('activo', true)
          .order('full_name', { ascending: true }),
      ])

      if (error) throw error
      const lista = (data || []) as Ticket[]
      if (prof.role === 'tecnico') {
        const fn = (prof.full_name || '').toLowerCase()
        const em = (prof.email || '').toLowerCase()
        setTickets(
          lista.filter((t) => {
            const c = (t.cuadrilla || '').toLowerCase()
            const matchCuadrilla = Boolean(c && ((fn && c.includes(fn)) || (em && c.includes(em))))
            return matchCuadrilla || t.creado_por === user.id
          })
        )
      } else {
        setTickets(lista)
      }
      setInstituciones(insts || [])
      setTecnicos((tecs as TecnicoMin[]) || [])
    } catch (err) {
      console.error(err)
    } finally {
      if (!silencioso) setLoading(false)
    }
  }

  async function cargarComentarios(ticketId: number) {
    setCargandoComentarios(true)
    try {
      const { data, error } = await supabase
        .from('ticket_comentarios')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true })

      if (error) throw error
      setComentarios(data || [])
    } catch (err) {
      console.error(err)
      setComentarios([])
    } finally {
      setCargandoComentarios(false)
    }
  }

  function abrirTicket(t: Ticket) {
    setSeleccionado(t)
    cargarComentarios(t.id)
  }

  async function actualizarYRefrescar() {
    await cargar()
    if (seleccionado) {
      const { data: t } = await supabase
        .from('tickets')
        .select('*')
        .eq('id', seleccionado.id)
        .single()
      if (t) {
        setSeleccionado(t)
        cargarComentarios(t.id)
      }
    }
  }

  async function eliminar(id: number) {
    const ok = await confirmar({
      title: '¿Eliminar este ticket?',
      message: 'Esta acción eliminará el folio y su historial de comentarios permanentemente.',
      confirmText: 'Sí, eliminar',
      variant: 'danger',
    })
    if (!ok) return
    try {
      const { error } = await supabase.from('tickets').delete().eq('id', id)
      if (error) throw error
      showAlert('Ticket eliminado correctamente.', 'success')
      await cargar()
    } catch (err) {
      console.error(err)
      showAlert('Error al eliminar el ticket.', 'error')
    }
  }


  const puedeEditar = profile?.role === 'admin' || profile?.role === 'tecnico'

  const filtrados = useMemo(() => {
    return tickets.filter((t) => {
      const q = busqueda.toLowerCase()
      const coincide =
        t.titulo.toLowerCase().includes(q) ||
        t.folio.toLowerCase().includes(q) ||
        (t.descripcion && t.descripcion.toLowerCase().includes(q)) ||
        (t.cuadrilla && t.cuadrilla.toLowerCase().includes(q))
      const estadoOk = filtroEstado === 'todos' || t.estado === filtroEstado
      const tipoOk = filtroTipo === 'todos' || t.tipo === filtroTipo
      return coincide && estadoOk && tipoOk
    })
  }, [tickets, busqueda, filtroEstado, filtroTipo])

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const paginaSegura = Math.min(paginaActual, totalPaginas)
  const ticketsPaginados = filtrados.slice(
    (paginaSegura - 1) * POR_PAGINA,
    paginaSegura * POR_PAGINA
  )

  function handleExportarExcel() {
    const filas = filtrados.map((t) => {
      const inst = instituciones.find((i) => i.id === t.institucion_id)
      return {
        Folio: t.folio,
        Tipo: t.tipo,
        Plantel: inst?.nombre || 'Sin plantel',
        CCT: inst?.cct || '',
        Titulo: t.titulo,
        Categoria: t.categoria || '',
        Prioridad: t.prioridad,
        Estado: t.estado,
        Cuadrilla: t.cuadrilla || '',
        Fecha: new Date(t.created_at).toLocaleString('es-MX'),
      }
    })
    const ok = exportarAExcel(filas, 'Tickets', `GPON_Tickets_${new Date().toISOString().slice(0, 10)}.xlsx`)
    if (!ok) {
      showAlert('No hay tickets visibles para exportar.', 'warning')
    }
  }

  const conteos = {
    total: tickets.length,
    abiertos: tickets.filter((t) => t.estado === 'abierto').length,
    enProceso: tickets.filter((t) =>
      ['en_revision', 'programado', 'en_camino', 'en_proceso'].includes(t.estado)
    ).length,
    resueltos: tickets.filter((t) => t.estado === 'resuelto').length,
    incidencias: tickets.filter((t) => t.tipo === 'incidencia').length,
    mantenimientos: tickets.filter((t) => t.tipo === 'mantenimiento').length,
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f8fafc]">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-slate-500 text-sm">Cargando tickets...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex font-sans text-slate-800 dark:text-slate-100 bg-[#f8fafc] dark:bg-slate-900 antialiased selection:bg-sky-100 selection:text-sky-900">
      {/* SIDEBAR */}
      <AdminSidebar
        ticketsAbiertos={conteos.abiertos}
        profile={profile}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* MAIN */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen w-full min-w-0">
        <AdminHeader
          profile={profile}
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
          searchPlaceholder="Buscar por folio, título o cuadrilla..."
          searchValue={busqueda}
          onSearchChange={setBusqueda}
          actionButton={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportarExcel}
                className="gpon-btn-outline-emerald"
                title="Exportar lista filtrada a Excel"
              >
                <FontAwesomeIcon icon={faFileExcel} className="text-xs" />
                <span className="hidden sm:inline">Excel</span>
              </button>
              <button
                onClick={() => setMostrarCrear(true)}
                className="gpon-btn-outline-blue"
              >
                <FontAwesomeIcon icon={faPlus} className="text-xs" />
                <span>Nueva incidencia</span>
              </button>
            </div>
          }
        />

        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
          <div className="flex flex-col gap-1 pb-3 border-b border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0066cc] dark:text-blue-400 flex items-center justify-center shrink-0">
                <FontAwesomeIcon icon={faTicketAlt} className="text-sm" />
              </div>
              <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Gestión de Tickets
              </h1>
            </div>
            <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400">
              Incidencias y mantenimientos programados en las instituciones educativas.
            </p>
          </div>

          {/* KPIs */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 p-4 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Abiertos</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-800">
                  Revisar
                </span>
              </div>
              <div>
                <div className="text-2xl font-bold text-amber-700 dark:text-amber-400 leading-none mb-1">
                  {conteos.abiertos}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Sin asignar</div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 p-4 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">En proceso</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-800">
                  Activos
                </span>
              </div>
              <div>
                <div className="text-2xl font-bold text-sky-700 dark:text-sky-400 leading-none mb-1">
                  {conteos.enProceso}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Revisión / programado / en curso</div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 p-4 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Resueltos</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800">
                  Cerrados
                </span>
              </div>
              <div>
                <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 leading-none mb-1">
                  {conteos.resueltos}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Completados</div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 p-4 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600">
                  Histórico
                </span>
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white leading-none mb-1">
                  {conteos.total}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {conteos.incidencias} incidencias · {conteos.mantenimientos} mant.
                </div>
              </div>
            </div>
          </section>

          {/* Tabla */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 shadow-sm p-4 sm:p-6 flex flex-col gap-4 sm:gap-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-700/60">
              <div className="flex items-center gap-2 overflow-x-auto select-none pb-1 touch-pan-x">
                <button
                  onClick={() => { setFiltroTipo('todos'); setFiltroEstado('todos') }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                    filtroTipo === 'todos' && filtroEstado === 'todos'
                      ? 'border-[#0066cc]/45 bg-blue-50/70 dark:bg-blue-950/40 text-[#0066cc] dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  Todos ({conteos.total})
                </button>
                <button
                  onClick={() => { setFiltroTipo('incidencia'); setFiltroEstado('todos') }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                    filtroTipo === 'incidencia' && filtroEstado === 'todos'
                      ? 'border-rose-300 dark:border-rose-700 bg-rose-50/80 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-rose-700/80 dark:text-rose-300/80 hover:bg-rose-50/50 dark:hover:bg-rose-950/30'
                  }`}
                >
                  Incidencias ({conteos.incidencias})
                </button>
                <button
                  onClick={() => { setFiltroTipo('mantenimiento'); setFiltroEstado('todos') }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                    filtroTipo === 'mantenimiento' && filtroEstado === 'todos'
                      ? 'border-[#0066cc]/45 bg-blue-50/70 dark:bg-blue-950/40 text-[#0066cc] dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-blue-700/80 dark:text-blue-300/80 hover:bg-blue-50/50 dark:hover:bg-blue-950/30'
                  }`}
                >
                  Mantenimientos ({conteos.mantenimientos})
                </button>
                <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1"></div>
                <button
                  onClick={() => { setFiltroTipo('todos'); setFiltroEstado('abierto') }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                    filtroEstado === 'abierto'
                      ? 'border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-amber-700/80 dark:text-amber-300/80 hover:bg-amber-50/50 dark:hover:bg-amber-950/30'
                  }`}
                >
                  Abiertos
                </button>
                <button
                  onClick={() => { setFiltroTipo('todos'); setFiltroEstado('resuelto') }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                    filtroEstado === 'resuelto'
                      ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-700/80 dark:text-emerald-300/80 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30'
                  }`}
                >
                  Resueltos
                </button>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {filtrados.length} resultado{filtrados.length !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="overflow-x-auto touch-pan-x border border-slate-200/80 dark:border-slate-700 rounded-xl">
              <table className="w-full min-w-[750px] text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-semibold">
                  <tr>
                    <th className="py-3 px-4 font-medium">Folio</th>
                    <th className="py-3 px-4 font-medium">Tipo</th>
                    <th className="py-3 px-4 font-medium">Título</th>
                    <th className="py-3 px-4 font-medium">Prioridad</th>
                    <th className="py-3 px-4 font-medium">Estado</th>
                    <th className="py-3 px-4 font-medium">Cuadrilla</th>
                    <th className="py-3 px-4 font-medium">Fecha</th>
                    <th className="py-3 px-4 font-medium text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-slate-700 dark:text-slate-200">
                  {ticketsPaginados.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-700/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 dark:text-white">
                        {t.folio}
                      </td>
                      <td className="py-3.5 px-4">
                        <ChipTipo tipo={t.tipo} />
                      </td>
                      <td className="py-3.5 px-4 max-w-[280px]">
                        <div className="font-semibold text-slate-900 dark:text-white text-xs line-clamp-2">
                          {t.titulo}
                        </div>
                        {t.institucion_id && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {instituciones.find((i) => i.id === t.institucion_id)?.nombre || 'Plantel'}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <ChipPrioridad prioridad={t.prioridad} />
                      </td>
                      <td className="py-3.5 px-4">
                        <ChipEstado estado={t.estado} />
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {t.cuadrilla || <span className="text-slate-400 dark:text-slate-500">—</span>}
                      </td>
                      <td className="py-3.5 px-4 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {new Date(t.created_at).toLocaleDateString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => abrirTicket(t)}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-all"
                          >
                            <FontAwesomeIcon icon={faEye} className="text-[10px] mr-1" />
                            Ver
                          </button>
                          {profile?.role === 'admin' && (
                            <button
                              onClick={() => eliminar(t.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-all"
                              title="Eliminar"
                            >
                              <FontAwesomeIcon icon={faTrash} className="text-xs" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filtrados.length === 0 && (
                <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                  <FontAwesomeIcon icon={faTicketAlt} className="text-3xl text-slate-300 dark:text-slate-600 mb-2" />
                  <p className="text-sm font-medium">
                    {busqueda || filtroEstado !== 'todos' || filtroTipo !== 'todos'
                      ? 'No hay tickets con esos filtros'
                      : 'No hay tickets registrados todavía'}
                  </p>
                </div>
              )}
            </div>

            {filtrados.length > POR_PAGINA && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Mostrando {(paginaSegura - 1) * POR_PAGINA + 1}–
                  {Math.min(paginaSegura * POR_PAGINA, filtrados.length)} de {filtrados.length} tickets
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                    disabled={paginaSegura <= 1}
                    className="gpon-btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40"
                  >
                    <FontAwesomeIcon icon={faChevronLeft} className="text-[10px]" />
                    Anterior
                  </button>
                  <span className="px-2 font-semibold text-slate-700 dark:text-slate-200">
                    {paginaSegura} / {totalPaginas}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
                    disabled={paginaSegura >= totalPaginas}
                    className="gpon-btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40"
                  >
                    Siguiente
                    <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>

        <footer className="mt-auto border-t border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 px-8 py-4 text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">GPON Telecom S.A. de C.V.</span>
            <span>•</span>
            <span>Sistema de Monitoreo Escolar de Banda Ancha</span>
          </div>
          <div className="font-mono text-[11px] mt-2 sm:mt-0">Soporte 24/7: 800-4766-NOC</div>
        </footer>
      </div>

      {/* Modal crear */}
      {mostrarCrear && (
        <div className="gpon-modal-overlay">
          <div className="w-full max-w-lg my-auto">
            <ModalCrearTicket
              instituciones={instituciones}
              onClose={() => setMostrarCrear(false)}
              onCreated={cargar}
            />
          </div>
        </div>
      )}

      {/* Modal detalle */}
      {seleccionado && (
        <div className="gpon-modal-overlay">
          <div className="w-full max-w-3xl my-auto">
            <ModalDetalleTicket
              ticket={seleccionado}
              institucionNombre={
                seleccionado.institucion_id
                  ? instituciones.find((i) => i.id === seleccionado.institucion_id)?.nombre
                  : undefined
              }
              tecnicos={tecnicos}
              comentarios={comentarios}
              cargandoComentarios={cargandoComentarios}
              onClose={() => setSeleccionado(null)}
              onActualizado={actualizarYRefrescar}
              puedeEditar={puedeEditar}
              esAdmin={profile?.role === 'admin'}
            />
          </div>
        </div>
      )}
    </div>
  )
}