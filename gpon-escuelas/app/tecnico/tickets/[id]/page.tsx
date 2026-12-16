'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import AdminSidebar, { AdminProfileUser } from '@/components/admin/AdminSidebar'
import AdminHeader from '@/components/admin/AdminHeader'
import TicketComentarioContenido from '@/components/TicketComentarioContenido'
import { compressEvidenceImage } from '@/lib/ticketMedia'
import { useSystemAlert } from '@/components/ui/AlertProvider'
import type { Comentario, EstadoTicket, Ticket } from '@/types'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faArrowLeft,
  faBuilding,
  faCamera,
  faCheck,
  faKey,
  faMapMarkerAlt,
  faPhone,
  faWrench,
} from '@fortawesome/free-solid-svg-icons'

type InstitucionDetalle = {
  id: number
  nombre: string
  cct: string | null
  domicilio: string | null
  latitude: number | null
  longitude: number | null
  telefono: string | null
  director: string | null
}

export default function TecnicoTicketDetallePage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { showAlert } = useSystemAlert()

  const [profile, setProfile] = useState<AdminProfileUser | null>(null)
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [institucion, setInstitucion] = useState<InstitucionDetalle | null>(null)
  const [comentarios, setComentarios] = useState<Comentario[]>([])
  const [loading, setLoading] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [nuevoEstado, setNuevoEstado] = useState<EstadoTicket>('en_proceso')
  const [nuevoComentario, setNuevoComentario] = useState('')
  const [fotoEvidencia, setFotoEvidencia] = useState<string | null>(null)
  const [comprimiendoFoto, setComprimiendoFoto] = useState(false)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    cargarTodo()
  }, [params?.id])

  async function cargarTodo() {
    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single()
      if (!prof || !['tecnico', 'admin'].includes(prof.role)) {
        router.push('/login')
        return
      }
      setProfile(prof as AdminProfileUser)

      const { data: tData } = await supabase
        .from('tickets')
        .select('*')
        .eq('id', Number(params.id))
        .maybeSingle()

      if (!tData) {
        showAlert('No se encontró el ticket o no tienes acceso.', 'warning')
        router.push('/tecnico')
        return
      }

      const tk = tData as Ticket
      setTicket(tk)
      setNuevoEstado(tk.estado === 'abierto' ? 'en_proceso' : tk.estado)

      const [{ data: cData }, instRes] = await Promise.all([
        supabase
          .from('ticket_comentarios')
          .select('*')
          .eq('ticket_id', tk.id)
          .order('created_at', { ascending: true }),
        tk.institucion_id
          ? supabase
              .from('instituciones')
              .select('id, nombre, cct, domicilio, latitude, longitude, telefono, director')
              .eq('id', tk.institucion_id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ])

      setComentarios((cData as Comentario[]) || [])
      setInstitucion((instRes?.data as InstitucionDetalle) || null)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function manejarFotoEvidencia(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setComprimiendoFoto(true)
    try {
      const dataUrl = await compressEvidenceImage(file)
      setFotoEvidencia(dataUrl)
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : 'No se pudo procesar la foto', 'error')
    } finally {
      setComprimiendoFoto(false)
      e.target.value = ''
    }
  }

  async function guardarEstadoTicket() {
    if (!ticket) return
    setGuardando(true)
    try {
      const res = await fetch(`/api/ticket/${ticket.id}/estado`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estado: nuevoEstado,
          comentario: nuevoComentario.trim() || undefined,
          foto: fotoEvidencia,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Error al actualizar')

      setNuevoComentario('')
      setFotoEvidencia(null)
      showAlert('Avance técnico guardado correctamente.', 'success')
      await cargarTodo()
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : 'Error al guardar estado', 'error')
    } finally {
      setGuardando(false)
    }
  }

  if (loading || !ticket) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f8fafc] dark:bg-slate-900">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const mapsUrl =
    institucion?.latitude != null && institucion?.longitude != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${institucion.latitude},${institucion.longitude}`
      : institucion?.domicilio
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${institucion.nombre} ${institucion.domicilio}`)}`
      : null

  return (
    <div className="min-h-screen flex font-sans text-slate-800 dark:text-slate-100 bg-[#f8fafc] dark:bg-slate-900 antialiased">
      <AdminSidebar
        profile={profile}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen w-full min-w-0">
        <AdminHeader
          profile={profile}
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
          actionButton={
            <div className="flex items-center gap-2">
              <Link href="/tecnico/validar-acceso" className="gpon-btn-outline-emerald">
                <FontAwesomeIcon icon={faKey} className="text-xs" />
                <span>Validar Pase QR</span>
              </Link>
              <Link href="/tecnico" className="gpon-btn-secondary">
                <FontAwesomeIcon icon={faArrowLeft} className="text-xs" />
                <span>Panel Técnico</span>
              </Link>
            </div>
          }
        />

        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6 flex-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-mono font-bold text-sm px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950 text-[#0066cc] dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                {ticket.folio}
              </span>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                {ticket.titulo}
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Columna izquierda: Actualización de estado y evidencia */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              <section className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-6 shadow-sm space-y-5">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FontAwesomeIcon icon={faWrench} className="text-[#0066cc]" />
                  Actualizar Avance en Campo
                </h2>

                <div>
                  <label className="gpon-label">Estado de atención *</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { value: 'en_revision', label: 'En revisión', desc: 'Evaluando falla', dot: 'bg-sky-500' },
                      { value: 'programado', label: 'Programado', desc: 'Visita agendada', dot: 'bg-indigo-500' },
                      { value: 'en_camino', label: 'En camino', desc: 'En ruta al plantel', dot: 'bg-blue-500' },
                      { value: 'en_proceso', label: 'En sitio', desc: 'Trabajando en campo', dot: 'bg-cyan-500' },
                      { value: 'resuelto', label: 'Resuelto', desc: 'Trabajo terminado', dot: 'bg-emerald-500' },
                    ].map((opt) => {
                      const activo = nuevoEstado === opt.value
                      const esResuelto = opt.value === 'resuelto'
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setNuevoEstado(opt.value as EstadoTicket)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                            esResuelto ? 'sm:col-span-2' : ''
                          } ${
                            activo
                              ? esResuelto
                                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500/15'
                                : 'border-[#0066cc] bg-blue-50/60 dark:bg-blue-950/30 ring-2 ring-[#0066cc]/15'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full shrink-0 ${opt.dot}`} />
                          <div>
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">{opt.label}</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">{opt.desc}</div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label className="gpon-label">Nota / Bitácora técnica (Opcional)</label>
                  <textarea
                    value={nuevoComentario}
                    onChange={(e) => setNuevoComentario(e.target.value)}
                    rows={3}
                    placeholder="Ej: Se reemplazó conector SC/APC en roseta y se verificó potencia Rx a -19.4 dBm."
                    className="gpon-input resize-none"
                  />
                </div>

                <div>
                  <label className="gpon-label">
                    Evidencia de reparación{' '}
                    <span className="text-[11px] font-normal text-slate-400">
                      (opcional · mín. 640×420 px y 25 KB)
                    </span>
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="gpon-btn-outline-blue cursor-pointer">
                      <FontAwesomeIcon icon={faCamera} className="text-[11px]" />
                      {comprimiendoFoto ? 'Procesando foto...' : fotoEvidencia ? 'Cambiar foto' : 'Adjuntar evidencia'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={manejarFotoEvidencia}
                        disabled={comprimiendoFoto || guardando}
                        className="hidden"
                      />
                    </label>
                    {fotoEvidencia && (
                      <div className="flex items-center gap-2">
                        <img
                          src={fotoEvidencia}
                          alt="Evidencia técnica"
                          className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                        />
                        <button
                          type="button"
                          onClick={() => setFotoEvidencia(null)}
                          className="text-xs text-rose-600 hover:underline cursor-pointer"
                        >
                          Quitar
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-700">
                  <Link href="/tecnico" className="gpon-btn-secondary">
                    Volver
                  </Link>
                  <button
                    type="button"
                    onClick={guardarEstadoTicket}
                    disabled={guardando}
                    className="gpon-btn-primary"
                  >
                    <FontAwesomeIcon icon={faCheck} className="text-xs" />
                    {guardando ? 'Guardando...' : 'Confirmar Estado'}
                  </button>
                </div>
              </section>

              <section className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-6 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Historial de comentarios y evidencias ({comentarios.length})
                </h2>
                {comentarios.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">Sin comentarios registrados aún.</p>
                ) : (
                  <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                    {comentarios.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl p-3 text-xs bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-slate-700 dark:text-slate-200 capitalize">
                            {c.autor_rol || 'Usuario'}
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
              </section>
            </div>

            {/* Columna derecha: Plantel y descripción */}
            <div className="flex flex-col gap-5">
              <section className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-5 shadow-sm space-y-3 text-xs">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FontAwesomeIcon icon={faBuilding} className="text-[#0066cc]" />
                  Datos del Plantel
                </h2>
                <div className="space-y-2 bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3.5 border border-slate-200/70 dark:border-slate-700">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase block">Institución</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {institucion?.nombre || 'No especificado'}
                    </span>
                    {institucion?.cct && (
                      <span className="block font-mono text-[11px] text-[#0066cc] mt-0.5">
                        CCT: {institucion.cct}
                      </span>
                    )}
                  </div>
                  {institucion?.director && (
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase block">Director / Enlace</span>
                      <span className="text-slate-700 dark:text-slate-200">{institucion.director}</span>
                    </div>
                  )}
                  {institucion?.telefono && (
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                      <FontAwesomeIcon icon={faPhone} className="text-slate-400 text-[10px]" />
                      <span className="font-mono">{institucion.telefono}</span>
                    </div>
                  )}
                  {institucion?.domicilio && (
                    <div className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                      <FontAwesomeIcon icon={faMapMarkerAlt} className="text-slate-400 mt-0.5 text-[10px] shrink-0" />
                      <span>{institucion.domicilio}</span>
                    </div>
                  )}
                </div>

                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gpon-btn-outline-emerald w-full justify-center"
                  >
                    <FontAwesomeIcon icon={faMapMarkerAlt} className="text-xs" />
                    Cómo llegar en Google Maps
                  </a>
                )}

                {ticket.descripcion && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">
                      Descripción original de la falla
                    </span>
                    <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                      {ticket.descripcion}
                    </p>
                  </div>
                )}
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
