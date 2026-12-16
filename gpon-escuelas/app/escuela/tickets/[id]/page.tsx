'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import EscuelaShell from '@/components/escuela/EscuelaShell'
import TicketEstadoChip from '@/components/escuela/TicketEstadoChip'
import TicketComentarioContenido from '@/components/TicketComentarioContenido'
import { useEscuelaContext } from '@/lib/useEscuelaContext'
import { compressEvidenceImage } from '@/lib/ticketMedia'
import { useSystemAlert } from '@/components/ui/AlertProvider'
import type { Comentario, Ticket } from '@/types'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faArrowLeft,
  faImage,
  faPaperPlane,
  faQrcode,
  faXmarkCircle,
} from '@fortawesome/free-solid-svg-icons'

export default function EscuelaTicketDetallePage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { showAlert } = useSystemAlert()
  const { loading, profile, institucion, tickets, ticketsAbiertos, reportesUso, reportesRechazados } =
    useEscuelaContext(10000)

  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [comentarios, setComentarios] = useState<Comentario[]>([])
  const [cargandoDetalle, setCargandoDetalle] = useState(true)
  const [comentario, setComentario] = useState('')
  const [fotoComentario, setFotoComentario] = useState<string | null>(null)
  const [comprimiendoFoto, setComprimiendoFoto] = useState(false)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    cargarDetalle()
  }, [params?.id])

  async function cargarDetalle() {
    if (!params?.id) return
    setCargandoDetalle(true)
    try {
      const [{ data: tData }, { data: cData }] = await Promise.all([
        supabase.from('tickets').select('*').eq('id', Number(params.id)).maybeSingle(),
        supabase
          .from('ticket_comentarios')
          .select('*')
          .eq('ticket_id', Number(params.id))
          .order('created_at', { ascending: true }),
      ])
      if (!tData) {
        showAlert('No se encontró este ticket en tu plantel.', 'warning')
        router.push('/escuela/tickets')
        return
      }
      setTicket(tData as Ticket)
      setComentarios((cData as Comentario[]) || [])
    } catch (err) {
      console.error(err)
    } finally {
      setCargandoDetalle(false)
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
    if (!ticket || (!comentario.trim() && !fotoComentario)) return
    setEnviando(true)
    try {
      const res = await fetch(`/api/ticket/${ticket.id}/comentario`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contenido: comentario.trim() || 'Evidencia fotográfica adjunta',
          foto: fotoComentario,
          es_interno: false,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Error al enviar mensaje')
      setComentario('')
      setFotoComentario(null)
      await cargarDetalle()
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : 'Error al enviar comentario', 'error')
    } finally {
      setEnviando(false)
    }
  }

  const ticketActual = tickets.find((t) => t.id === Number(params?.id)) || ticket

  if (loading || cargandoDetalle || !ticketActual) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f8fafc]">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const pasos = [
    { key: 'abierto', label: 'Recibido', desc: 'Tu reporte llegó al NOC' },
    { key: 'en_revision', label: 'En revisión', desc: 'El NOC está analizando' },
    { key: 'programado', label: 'Programado', desc: 'Se agendó visita técnica' },
    { key: 'en_camino', label: 'En camino', desc: 'Cuadrilla en ruta' },
    { key: 'en_proceso', label: 'En sitio', desc: 'Trabajando en el problema' },
    { key: 'resuelto', label: 'Resuelto', desc: 'Problema solucionado' },
  ]
  const orden = ['abierto', 'en_revision', 'programado', 'en_camino', 'en_proceso', 'resuelto']
  const idxActual = orden.indexOf(ticketActual.estado)
  const cancelado = ticketActual.estado === 'cancelado'

  return (
    <EscuelaShell
      profileName={profile?.full_name}
      profileEmail={profile?.email}
      institucionNombre={institucion?.nombre}
      ticketsAbiertos={ticketsAbiertos}
      reportesCount={reportesUso.length}
      reportesRechazados={reportesRechazados}
      actionButton={
        <div className="flex items-center gap-2">
          {!['resuelto', 'cancelado'].includes(ticketActual.estado) && (
            <Link
              href={`/escuela/acceso-tecnico?ticket_id=${ticketActual.id}`}
              className="gpon-btn-outline-blue"
            >
              <FontAwesomeIcon icon={faQrcode} className="text-xs" />
              <span>Pase QR / OTP</span>
            </Link>
          )}
          <Link href="/escuela/tickets" className="gpon-btn-secondary">
            <FontAwesomeIcon icon={faArrowLeft} className="text-xs" />
            <span>Mis Tickets</span>
          </Link>
        </div>
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-base font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-900 text-white">
            {ticketActual.folio}
          </span>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">{ticketActual.titulo}</h1>
          <TicketEstadoChip estado={ticketActual.estado} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-5">
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Descripción y datos del reporte
            </h2>
            {ticketActual.descripcion && (
              <p className="text-sm text-slate-700 whitespace-pre-wrap bg-slate-50 rounded-xl p-4 border border-slate-200/60">
                {ticketActual.descripcion}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/60">
                <span className="text-slate-400 block mb-0.5">Fecha del reporte</span>
                <span className="font-semibold text-slate-900">
                  {new Date(ticketActual.created_at).toLocaleString('es-MX')}
                </span>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/60">
                <span className="text-slate-400 block mb-0.5">Cuadrilla asignada</span>
                <span className="font-semibold text-slate-900">
                  {ticketActual.cuadrilla || 'Por asignar'}
                </span>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/60">
                <span className="text-slate-400 block mb-0.5">Visita programada</span>
                <span className="font-semibold text-slate-900">
                  {ticketActual.programado_para
                    ? new Date(ticketActual.programado_para).toLocaleString('es-MX')
                    : 'Pendiente'}
                </span>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Mensajes y Evidencia
            </h2>
            {comentarios.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-xs">
                Aún no hay mensajes sobre este ticket.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {comentarios.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-xl p-3.5 text-xs ${
                      c.autor_rol === 'escuela'
                        ? 'bg-blue-50/70 border border-blue-100 ml-4'
                        : 'bg-slate-50 border border-slate-200 mr-4'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-slate-800">
                        {c.autor_rol === 'escuela'
                          ? 'Tú'
                          : c.autor_rol === 'admin'
                          ? 'NOC Central'
                          : 'Técnico GPON'}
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

            {ticketActual.estado !== 'cancelado' && ticketActual.estado !== 'resuelto' && (
              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <textarea
                  value={comentario}
                  onChange={(e) => setComentario(e.target.value)}
                  rows={2}
                  placeholder="Escribe un mensaje de seguimiento..."
                  className="gpon-input resize-none"
                />
                {fotoComentario && (
                  <div className="flex items-center gap-2">
                    <img
                      src={fotoComentario}
                      alt="Vista previa"
                      className="w-14 h-14 rounded-lg object-cover border border-slate-200"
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
                <div className="flex items-center justify-between gap-2">
                  <label className="gpon-btn-secondary cursor-pointer text-xs">
                    <FontAwesomeIcon icon={faImage} className="text-[11px]" />
                    {comprimiendoFoto ? 'Procesando...' : 'Adjuntar foto'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={manejarFotoComentario}
                      disabled={comprimiendoFoto || enviando}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={enviarComentario}
                    disabled={enviando || (!comentario.trim() && !fotoComentario)}
                    className="gpon-btn-primary"
                  >
                    <FontAwesomeIcon icon={faPaperPlane} className="text-[10px]" />
                    {enviando ? 'Enviando...' : 'Enviar'}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-5">
          {!cancelado ? (
            <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Estado del seguimiento
              </h2>
              <div className="space-y-3">
                {pasos.map((paso, idx) => {
                  const activo = idx <= idxActual
                  const actual = idx === idxActual
                  return (
                    <div key={paso.key} className="flex items-center gap-3">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${
                          actual
                            ? 'bg-[#0066cc] text-white ring-4 ring-sky-100'
                            : activo
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-400'
                        }`}
                      >
                        {activo && !actual ? '✓' : idx + 1}
                      </div>
                      <div className="flex-1">
                        <div className={`text-xs font-semibold ${activo ? 'text-slate-900' : 'text-slate-400'}`}>
                          {paso.label}
                        </div>
                        <div className={`text-[10px] ${activo ? 'text-slate-500' : 'text-slate-300'}`}>
                          {paso.desc}
                        </div>
                      </div>
                      {actual && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-sky-100 text-sky-800">
                          AHORA
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          ) : (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-800">
              <FontAwesomeIcon icon={faXmarkCircle} className="mr-1.5" />
              Este reporte fue cancelado por el NOC.
            </div>
          )}
        </div>
      </div>
    </EscuelaShell>
  )
}
