'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import QRCode from 'qrcode'
import EscuelaShell from '@/components/escuela/EscuelaShell'
import { useEscuelaContext } from '@/lib/useEscuelaContext'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faArrowLeft,
  faBuilding,
  faCamera,
  faCheck,
  faClock,
  faCopy,
  faFlagCheckered,
  faKey,
  faLink,
  faPlus,
  faQrcode,
  faRotate,
  faShieldHalved,
  faUserTie,
} from '@fortawesome/free-solid-svg-icons'

type CodigoAccesoInfo = {
  id: number
  codigo: string
  estado: string
  expira_en?: string | null
  tecnico_nombre?: string | null
  validado_en?: string | null
}

function AccesoTecnicoContent() {
  const searchParams = useSearchParams()
  const ticketIdParam = searchParams.get('ticket_id')
  const { loading, profile, institucion, tickets, ticketsAbiertos, reportesUso, reportesRechazados, recargar } =
    useEscuelaContext(12000)

  const ticketsActivos = tickets.filter((t) => !['resuelto', 'cancelado'].includes(t.estado))
  const [ticketSeleccionadoId, setTicketSeleccionadoId] = useState<number | null>(null)

  const ticketObjetivo =
    ticketsActivos.find((t) => t.id === ticketSeleccionadoId) ||
    (ticketIdParam ? tickets.find((t) => t.id === Number(ticketIdParam)) : null) ||
    ticketsActivos[0] ||
    null

  const institucionId = institucion?.id ?? null
  const ticketObjetivoId = ticketObjetivo?.id ?? null

  const [codigoInfo, setCodigoInfo] = useState<CodigoAccesoInfo | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [cargandoCodigo, setCargandoCodigo] = useState(true)
  const [generando, setGenerando] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [copiadoLink, setCopiadoLink] = useState(false)
  const [urlAccesoDirecto, setUrlAccesoDirecto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const requestSeqRef = useRef<number>(0)
  const estadoCodigoRef = useRef<string | null>(null)

  const generarQr = useCallback(async (codigoNum: string) => {
    try {
      let origin = typeof window !== 'undefined' ? window.location.origin : ''
      if (!origin && process.env.NEXT_PUBLIC_APP_URL) {
        origin = process.env.NEXT_PUBLIC_APP_URL
      }
      const urlDirecta = `${origin}/validar-acceso?codigo=${encodeURIComponent(codigoNum)}`
      setUrlAccesoDirecto(urlDirecta)
      const url = await QRCode.toDataURL(urlDirecta, {
        width: 340,
        margin: 3,
        errorCorrectionLevel: 'Q',
        color: { dark: '#000000', light: '#ffffff' },
      })
      setQrDataUrl(url)
    } catch (e) {
      console.error('Error generando QR:', e)
    }
  }, [])

  const cargarCodigoActivo = useCallback(
    async (tickId: number | null, instId: number | null, silencioso = false) => {
      if (!instId && !tickId) {
        setCargandoCodigo(false)
        return
      }
      const seq = ++requestSeqRef.current
      if (!silencioso) {
        setCargandoCodigo(true)
        setError(null)
      }
      try {
        const params = new URLSearchParams()
        if (tickId) params.set('ticket_id', String(tickId))
        if (instId) params.set('institucion_id', String(instId))
        params.set('_t', String(Date.now()))

        const res = await fetch(`/api/acceso-tecnico/activo?${params.toString()}`, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' },
        })
        const data = await res.json()
        if (seq !== requestSeqRef.current) return

        const cod = data.codigo as CodigoAccesoInfo | null
        const expirado =
          cod && cod.estado === 'pendiente' && cod.expira_en && new Date(cod.expira_en).getTime() <= Date.now()

        if (res.ok && cod && !expirado) {
          const prevEstado = estadoCodigoRef.current
          if (
            (cod.estado === 'validado' && prevEstado === 'pendiente') ||
            (cod.estado === 'finalizado' && prevEstado === 'validado')
          ) {
            recargar(true)
          }
          estadoCodigoRef.current = cod.estado
          setCodigoInfo(cod)
          if (cod.codigo) await generarQr(cod.codigo)
        } else {
          if (estadoCodigoRef.current === 'validado') recargar(true)
          estadoCodigoRef.current = null
          setCodigoInfo(null)
          setQrDataUrl(null)
        }
      } catch (err: unknown) {
        if (seq !== requestSeqRef.current) return
        if (!silencioso) {
          setError(err instanceof Error ? err.message : 'Error al consultar código de acceso')
        }
      } finally {
        if (seq === requestSeqRef.current && !silencioso) setCargandoCodigo(false)
      }
    },
    [generarQr, recargar]
  )

  useEffect(() => {
    if (loading) return
    const t = setTimeout(() => {
      void cargarCodigoActivo(ticketObjetivoId, institucionId, false)
    }, 0)
    return () => clearTimeout(t)
  }, [loading, ticketObjetivoId, institucionId, cargarCodigoActivo])

  useEffect(() => {
    if (!codigoInfo || !['pendiente', 'validado'].includes(codigoInfo.estado)) return
    const timer = setInterval(() => {
      void cargarCodigoActivo(ticketObjetivoId, institucionId, true)
    }, 3500)
    return () => clearInterval(timer)
  }, [codigoInfo, ticketObjetivoId, institucionId, cargarCodigoActivo])

  async function generarNuevoCodigo() {
    if (!ticketObjetivo?.id) {
      setError('Necesitas tener al menos un reporte activo para generar un pase QR/OTP.')
      return
    }
    const seq = ++requestSeqRef.current
    setGenerando(true)
    setError(null)
    setQrDataUrl(null)
    try {
      const res = await fetch('/api/acceso-tecnico/generar', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticket_id: ticketObjetivo.id,
          institucion_id: institucion?.id || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al generar el código')
      if (seq !== requestSeqRef.current) return
      const cod = data.codigo as CodigoAccesoInfo | null
      estadoCodigoRef.current = cod?.estado || null
      setCodigoInfo(cod)
      if (cod?.codigo) await generarQr(cod.codigo)
    } catch (err: unknown) {
      if (seq === requestSeqRef.current) {
        setError(err instanceof Error ? err.message : 'No se pudo generar el código')
      }
    } finally {
      if (seq === requestSeqRef.current) setGenerando(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f8fafc]">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const codigoStr = String(codigoInfo?.codigo || '')
  const codigoFormateado = codigoStr ? `${codigoStr.slice(0, 3)} - ${codigoStr.slice(3)}` : ''
  const esValidado = codigoInfo?.estado === 'validado'
  const esFinalizado = codigoInfo?.estado === 'finalizado'

  return (
    <EscuelaShell
      profileName={profile?.full_name}
      profileEmail={profile?.email}
      institucionNombre={institucion?.nombre}
      ticketsAbiertos={ticketsAbiertos}
      reportesCount={reportesUso.length}
      reportesRechazados={reportesRechazados}
      actionButton={
        <Link href="/escuela" className="gpon-btn-secondary">
          <FontAwesomeIcon icon={faArrowLeft} className="text-xs" />
          <span>Panel del Plantel</span>
        </Link>
      }
    >
      <div className="flex flex-col gap-1 pb-3 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-[#0066cc]/20 text-[#0066cc] flex items-center justify-center shrink-0">
            <FontAwesomeIcon icon={faShieldHalved} className="text-sm" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Pase de Acceso Técnico (QR y PIN OTP)
            </h1>
            <p className="text-xs text-slate-500">
              Genera o muestra el código QR/OTP para autorizar la entrada del técnico autorizado al plantel.
            </p>
          </div>
        </div>
      </div>

      {!ticketObjetivo ? (
        <div className="w-full max-w-xl mx-auto bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto text-xl">
            <FontAwesomeIcon icon={faQrcode} />
          </div>
          <h2 className="text-base font-bold text-slate-900">No tienes reportes activos vinculados</h2>
          <p className="text-xs text-slate-500">
            Para autorizar el ingreso de un técnico mediante código QR o PIN OTP, primero debes tener un ticket de falla abierto o programado.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <Link href="/escuela/reportar" className="gpon-btn-outline-amber">
              <FontAwesomeIcon icon={faPlus} className="text-xs" />
              Reportar nueva falla
            </Link>
            <Link href="/escuela/tickets" className="gpon-btn-secondary">
              Ver historial de tickets
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Columna izquierda: selector de ticket y contexto */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4 h-fit">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <FontAwesomeIcon icon={faBuilding} className="text-[#0066cc]" />
              <span>{institucion?.nombre || 'Plantel Escolar'}</span>
            </div>
            {institucion?.cct && (
              <p className="text-[11px] font-mono text-slate-500 -mt-2">CCT: {institucion.cct}</p>
            )}

            <div className="pt-2 border-t border-slate-100">
              <label className="gpon-label">Reporte activo vinculado</label>
              {ticketsActivos.length > 1 ? (
                <select
                  value={ticketObjetivo.id}
                  onChange={(e) => setTicketSeleccionadoId(Number(e.target.value))}
                  className="gpon-input text-xs"
                >
                  {ticketsActivos.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.folio} — {t.titulo}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs">
                  <span className="font-mono font-bold text-[#0066cc] block">
                    Ticket #{ticketObjetivo.folio}
                  </span>
                  <span className="text-slate-700 font-medium">{ticketObjetivo.titulo}</span>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-blue-50/50 border border-blue-200/70 p-3.5 text-[11px] text-slate-600 space-y-1.5">
              <p className="font-bold text-slate-800">Instrucciones de seguridad</p>
              <p>1. Genera el pase cuando el técnico llegue a la puerta del plantel.</p>
              <p>2. El técnico puede escanear el código QR con su cámara o capturar los 6 dígitos.</p>
              <p>3. Esta pantalla cambia automáticamente al validar entrada y al concluir la visita.</p>
            </div>
          </div>

          {/* Columna principal: QR y PIN OTP */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 flex flex-col items-center text-center space-y-5">
            {error && <div className="gpon-alert-error w-full text-left">{error}</div>}

            {cargandoCodigo ? (
              <div className="py-12 flex flex-col items-center gap-2">
                <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <span className="text-xs text-slate-400">Consultando pase de acceso...</span>
              </div>
            ) : !codigoInfo || codigoInfo.estado === 'expirado' ? (
              <div className="py-8 flex flex-col items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#0066cc] text-2xl">
                  <FontAwesomeIcon icon={faQrcode} />
                </div>
                <div className="max-w-sm">
                  <h2 className="text-base font-bold text-slate-900">Generar Pase QR / PIN OTP</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Al llegar el técnico de GPON a tu plantel, genera este código para permitir su ingreso seguro.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={generarNuevoCodigo}
                  disabled={generando}
                  className="gpon-btn-primary"
                >
                  <FontAwesomeIcon icon={generando ? faRotate : faKey} className={generando ? 'animate-spin' : ''} />
                  {generando ? 'Generando...' : 'Generar Código de Acceso'}
                </button>
              </div>
            ) : esFinalizado ? (
              <div className="w-full max-w-md py-4 flex flex-col items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-3xl">
                  <FontAwesomeIcon icon={faFlagCheckered} />
                </div>
                <div className="w-full bg-blue-50/80 border border-blue-200 p-4 rounded-2xl space-y-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-100 text-blue-800">
                    Visita Concluida
                  </span>
                  <h2 className="text-base font-bold text-slate-900">Técnico Retirado del Plantel</h2>
                  <div className="text-xs text-slate-700 flex items-center justify-center gap-2 font-medium">
                    <FontAwesomeIcon icon={faUserTie} className="text-blue-600" />
                    <span>{codigoInfo.tecnico_nombre || 'Técnico GPON Telecom'}</span>
                  </div>
                </div>
                <button type="button" onClick={generarNuevoCodigo} disabled={generando} className="gpon-btn-primary">
                  <FontAwesomeIcon icon={faKey} />
                  Generar código para nueva visita
                </button>
              </div>
            ) : esValidado ? (
              <div className="w-full max-w-md py-4 flex flex-col items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-3xl">
                  <FontAwesomeIcon icon={faCheck} />
                </div>
                <div className="w-full bg-emerald-50 border border-emerald-200 p-4 rounded-2xl space-y-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800">
                    Acceso Autorizado
                  </span>
                  <h2 className="text-base font-bold text-emerald-900">Técnico en Sitio Atendiendo</h2>
                  <div className="text-xs text-slate-700 flex items-center justify-center gap-2 font-medium">
                    <FontAwesomeIcon icon={faUserTie} className="text-emerald-600" />
                    <span>{codigoInfo.tecnico_nombre || 'Técnico GPON Telecom'}</span>
                  </div>
                  {codigoInfo.validado_en && (
                    <div className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
                      <FontAwesomeIcon icon={faClock} className="text-[10px]" />
                      <span>
                        Validado hoy a las{' '}
                        {new Date(codigoInfo.validado_en).toLocaleTimeString('es-MX', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        hrs
                      </span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={generarNuevoCodigo}
                  disabled={generando}
                  className="text-xs font-semibold text-[#0066cc] hover:underline flex items-center gap-1.5 cursor-pointer"
                >
                  <FontAwesomeIcon icon={faRotate} />
                  Generar nuevo código para otra visita
                </button>
              </div>
            ) : (
              <div className="w-full max-w-md flex flex-col items-center space-y-5">
                <div className="w-full">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">
                    Código de Entrada (OTP)
                  </span>
                  <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                    {codigoStr.split('').map((digito, i) => (
                      <div
                        key={i}
                        className={`w-9 h-12 sm:w-11 sm:h-14 rounded-xl flex items-center justify-center text-xl sm:text-2xl font-black font-mono border-2 shadow-xs ${
                          i === 3 ? 'ml-1.5 sm:ml-2' : ''
                        } bg-blue-50/70 border-[#0066cc]/60 text-blue-950`}
                      >
                        {digito}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(codigoStr)
                      setCopiado(true)
                      setTimeout(() => setCopiado(false), 2500)
                    }}
                    className="mt-2.5 text-xs text-slate-600 hover:text-[#0066cc] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg hover:bg-slate-100 cursor-pointer"
                  >
                    <FontAwesomeIcon icon={copiado ? faCheck : faCopy} className={copiado ? 'text-emerald-500' : ''} />
                    {copiado ? '¡Código copiado!' : 'Copiar código'}
                  </button>
                </div>

                {qrDataUrl && (
                  <div className="p-4 bg-white rounded-2xl border-2 border-blue-200 shadow-md flex flex-col items-center">
                    <img src={qrDataUrl} alt="Código QR de Acceso" className="w-52 h-52 object-contain" />
                    <span className="text-xs font-bold text-blue-900 mt-2 flex items-center gap-1.5">
                      <FontAwesomeIcon icon={faCamera} className="text-[#0066cc]" />
                      Escanear con cámara del celular
                    </span>
                    {urlAccesoDirecto && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(urlAccesoDirecto)
                          setCopiadoLink(true)
                          setTimeout(() => setCopiadoLink(false), 2500)
                        }}
                        className="mt-2 text-xs text-[#0066cc] font-semibold inline-flex items-center gap-1.5 py-1 px-3 rounded-lg hover:bg-blue-50 cursor-pointer"
                      >
                        <FontAwesomeIcon icon={copiadoLink ? faCheck : faLink} className={copiadoLink ? 'text-emerald-500' : ''} />
                        {copiadoLink ? '¡Enlace copiado!' : 'Copiar enlace directo'}
                      </button>
                    )}
                  </div>
                )}

                <div className="w-full bg-amber-50/80 border border-amber-200 p-3 rounded-xl text-left text-xs text-amber-900 space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    Esperando llegada del técnico...
                  </p>
                  <p className="text-[11px]">
                    Dicta el código <strong>{codigoFormateado}</strong> o muestra el QR al técnico en la puerta. Vigente 12 horas.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={generarNuevoCodigo}
                  disabled={generando}
                  className="text-xs text-[#0066cc] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FontAwesomeIcon icon={faRotate} className={generando ? 'animate-spin' : ''} />
                  Generar otro código
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </EscuelaShell>
  )
}

export default function EscuelaAccesoTecnicoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen bg-[#f8fafc]">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AccesoTecnicoContent />
    </Suspense>
  )
}
