'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import AdminSidebar, { AdminProfileUser } from '@/components/admin/AdminSidebar'
import AdminHeader from '@/components/admin/AdminHeader'
import ReporteUsoImpresionModal, { ReporteUsoCompleto } from '@/components/ReporteUsoImpresionModal'
import { useSystemAlert } from '@/components/ui/AlertProvider'
import { getMetaEstadoReporte, parseObservacionesReporte } from '@/lib/reporteHelpers'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faArrowLeft,
  faCheckCircle,
  faClipboardCheck,
  faExclamationTriangle,
  faEye,
  faFileAlt,
  faPrint,
  faTimes,
  faXmarkCircle,
} from '@fortawesome/free-solid-svg-icons'

const MOTIVOS_SUGERIDOS = [
  'Fotografías borrosas, oscuras o sin evidencia del uso en aulas.',
  'Descripción del reporte demasiado breve; falta detallar actividades académicas.',
  'El ciclo escolar o semestre seleccionado no coincide con el periodo actual.',
  'Falta el nombre completo o cargo correcto del director/responsable.',
]

export default function AdminReporteDetallePage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { showAlert } = useSystemAlert()

  const [profile, setProfile] = useState<AdminProfileUser | null>(null)
  const [reporte, setReporte] = useState<ReporteUsoCompleto | null>(null)
  const [loading, setLoading] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mostrarRechazar, setMostrarRechazar] = useState(false)
  const [motivoRechazoInput, setMotivoRechazoInput] = useState('')
  const [fotoZoom, setFotoZoom] = useState<string | null>(null)
  const [mostrarImpresion, setMostrarImpresion] = useState(false)

  async function cargar() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }

      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

      if (!prof || prof.role !== 'admin') {
        router.push(prof?.role === 'tecnico' ? '/tecnico' : '/login')
        return
      }
      setProfile(prof as AdminProfileUser)

      const res = await fetch(`/api/reportes-uso/${params.id}`, { cache: 'no-store' })
      const json = await res.json()
      if (!res.ok || !json.reporte) {
        throw new Error(json.error || 'No se pudo cargar el reporte')
      }
      setReporte(json.reporte as ReporteUsoCompleto)
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : 'Error cargando reporte', 'error')
      router.push('/admin/reportes')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void cargar()
    }, 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params?.id])

  async function cambiarEstado(nuevoEstado: 'en_revision' | 'aprobado' | 'rechazado') {
    if (!reporte) return
    if (nuevoEstado === 'rechazado' && motivoRechazoInput.trim().length < 5) {
      showAlert('Describe el motivo del rechazo (mínimo 5 caracteres).', 'warning', 'Motivo requerido')
      return
    }

    setGuardando(true)
    try {
      const res = await fetch(`/api/reportes-uso/${reporte.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estado: nuevoEstado,
          motivo_rechazo: nuevoEstado === 'rechazado' ? motivoRechazoInput.trim() : undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Error al actualizar estado')

      setReporte(json.reporte as ReporteUsoCompleto)
      setMostrarRechazar(false)
      setMotivoRechazoInput('')

      const mensajes: Record<string, string> = {
        en_revision: 'Reporte pasado a Fase 2: En revisión.',
        aprobado: 'Reporte aprobado oficialmente (Fase 3).',
        rechazado: 'Reporte rechazado. La escuela podrá corregirlo y reenviarlo.',
      }
      showAlert(mensajes[nuevoEstado], nuevoEstado === 'rechazado' ? 'warning' : 'success')
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : 'Error al guardar decisión', 'error')
    } finally {
      setGuardando(false)
    }
  }

  if (loading || !reporte) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f8fafc] dark:bg-slate-900">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Cargando cédula semestral...</p>
        </div>
      </div>
    )
  }

  const meta = getMetaEstadoReporte(reporte.estado)
  const { observacionesLimpias, motivoRechazo } = parseObservacionesReporte(reporte.observaciones)
  const fotos = Array.isArray(reporte.fotos) ? reporte.fotos : []

  const pasos = [
    { paso: 1, title: '1. Enviado', desc: 'Recibido desde el plantel' },
    { paso: 2, title: '2. En revisión', desc: 'Validación técnica y evidencias' },
    { paso: 3, title: '3. Aprobado', desc: 'Validado oficialmente por NOC' },
  ]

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
              <button
                type="button"
                onClick={() => setMostrarImpresion(true)}
                className="gpon-btn-outline-blue"
              >
                <FontAwesomeIcon icon={faPrint} className="text-xs" />
                <span>Imprimir Cédula</span>
              </button>
              <Link href="/admin/reportes" className="gpon-btn-secondary">
                <FontAwesomeIcon icon={faArrowLeft} className="text-xs" />
                <span>Volver</span>
              </Link>
            </div>
          }
        />

        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6 flex-1">
          {/* Encabezado */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-mono font-bold text-sm px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0066cc] dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  REP-{reporte.id.toString().padStart(5, '0')}
                </span>
                <h1 className="text-lg md:text-xl font-bold text-slate-900 dark:text-white">
                  {reporte.institucion?.nombre || 'Institución Escolar'}
                </h1>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${meta.badgeClass}`}>
                  {meta.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                CCT: <span className="font-mono font-semibold">{reporte.institucion?.cct || 'S/N'}</span> · Ciclo{' '}
                <strong>{reporte.ciclo_escolar}</strong> · {reporte.periodo}
              </p>
            </div>
          </div>

          {/* Barra de 3 Fases */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-5 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {pasos.map((item) => {
                const completado = meta.paso >= item.paso
                const actual = meta.paso === item.paso
                return (
                  <div
                    key={item.paso}
                    className={`rounded-xl border p-3 flex items-center gap-3 ${
                      actual
                        ? 'border-[#0066cc] bg-blue-50/70 dark:bg-blue-950/40'
                        : completado
                        ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30 opacity-70'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        completado
                          ? actual
                            ? 'bg-[#0066cc] text-white'
                            : 'bg-emerald-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                      }`}
                    >
                      {completado && !actual ? '✓' : item.paso}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                    </div>
                  </div>
                )
              })}
            </div>

            {meta.fase === 'rechazado' && motivoRechazo && (
              <div className="mt-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
                <FontAwesomeIcon icon={faXmarkCircle} className="text-rose-600 mt-0.5 shrink-0" />
                <div>
                  <span className="font-bold block">Reporte rechazado — Motivo registrado:</span>
                  <p className="mt-0.5">{motivoRechazo}</p>
                </div>
              </div>
            )}
          </div>

          {/* Grid 2/3 contenido + 1/3 dictamen */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 flex flex-col gap-5">
              {/* Redacción */}
              <section className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FontAwesomeIcon icon={faFileAlt} className="text-[#0066cc]" />
                  Redacción del Reporte Escolar
                </h2>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700 text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {reporte.reporte_texto}
                </div>

                {reporte.areas_mejora && (
                  <div className="text-xs bg-slate-50 dark:bg-slate-900/40 rounded-xl p-3 border border-slate-200/70 dark:border-slate-700">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
                      Zonas prioritarias / áreas de mejora:
                    </span>
                    <p className="text-slate-700 dark:text-slate-300">{reporte.areas_mejora}</p>
                  </div>
                )}

                {observacionesLimpias && (
                  <div className="text-xs bg-slate-50 dark:bg-slate-900/40 rounded-xl p-3 border border-slate-200/70 dark:border-slate-700">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
                      Observaciones adicionales de la escuela:
                    </span>
                    <p className="text-slate-700 dark:text-slate-300">{observacionesLimpias}</p>
                  </div>
                )}
              </section>

              {/* Evidencias */}
              <section className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Evidencias Fotográficas ({fotos.length})
                  </h2>
                  {fotos.length === 0 && (
                    <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      El plantel no adjuntó fotografías
                    </span>
                  )}
                </div>

                {fotos.length === 0 ? (
                  <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
                    Sin fotografías adjuntas en este reporte.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {fotos.map((src, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setFotoZoom(src)}
                        className="group relative aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 cursor-pointer"
                      >
                        <img
                          src={src}
                          alt={`Evidencia ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-semibold gap-1.5">
                          <FontAwesomeIcon icon={faEye} />
                          Ampliar
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Columna derecha: Dictamen y evaluación */}
            <div className="flex flex-col gap-5">
              <section className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-5 shadow-sm space-y-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FontAwesomeIcon icon={faClipboardCheck} className="text-[#0066cc]" />
                  Dictamen de Revisión
                </h2>

                <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 border border-slate-200/70 dark:border-slate-700 space-y-1.5">
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">Responsable del plantel</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{reporte.responsable_nombre}</span>
                    <span className="block text-[11px] text-slate-500">{reporte.responsable_cargo}</span>
                  </div>
                  <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-700 grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Calidad</span>
                      <span className="font-semibold capitalize">{reporte.calidad_servicio}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Velocidad</span>
                      <span className="font-semibold uppercase">{reporte.velocidad_suficiente}</span>
                    </div>
                  </div>
                </div>

                {/* Acciones según fase */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-700">
                  {meta.fase === 'enviado' && (
                    <button
                      type="button"
                      disabled={guardando}
                      onClick={() => cambiarEstado('en_revision')}
                      className="gpon-btn-outline-blue w-full justify-center"
                    >
                      <FontAwesomeIcon icon={faEye} className="text-xs" />
                      {guardando ? 'Guardando...' : 'Pasar a Fase 2: En Revisión'}
                    </button>
                  )}

                  {meta.fase !== 'aprobado' && (
                    <button
                      type="button"
                      disabled={guardando}
                      onClick={() => cambiarEstado('aprobado')}
                      className="gpon-btn-outline-emerald w-full justify-center"
                    >
                      <FontAwesomeIcon icon={faCheckCircle} className="text-xs" />
                      {guardando ? 'Guardando...' : 'Fase 3: Aprobar Reporte'}
                    </button>
                  )}

                  {meta.fase !== 'aprobado' && (
                    <button
                      type="button"
                      disabled={guardando}
                      onClick={() => setMostrarRechazar((v) => !v)}
                      className="gpon-btn-outline-danger w-full justify-center"
                    >
                      <FontAwesomeIcon icon={faExclamationTriangle} className="text-xs" />
                      {mostrarRechazar ? 'Ocultar rechazo' : 'Rechazar con motivo'}
                    </button>
                  )}

                  {meta.fase === 'aprobado' && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
                      Este reporte ya concluyó las 3 fases y está aprobado oficialmente.
                    </div>
                  )}
                </div>

                {mostrarRechazar && meta.fase !== 'aprobado' && (
                  <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-800 space-y-2.5">
                    <label className="gpon-label text-rose-800 dark:text-rose-200">
                      Motivo del rechazo <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {MOTIVOS_SUGERIDOS.map((sug, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setMotivoRechazoInput(sug)}
                          className="text-[10px] px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100/60 transition-colors text-left cursor-pointer"
                        >
                          + {sug.slice(0, 38)}...
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={3}
                      value={motivoRechazoInput}
                      onChange={(e) => setMotivoRechazoInput(e.target.value)}
                      placeholder="Explica qué debe corregir el plantel para aprobar el reporte..."
                      className="gpon-input resize-none"
                    />
                    <button
                      type="button"
                      disabled={guardando || motivoRechazoInput.trim().length < 5}
                      onClick={() => cambiarEstado('rechazado')}
                      className="gpon-btn-outline-danger w-full justify-center"
                    >
                      {guardando ? 'Enviando rechazo...' : 'Confirmar Rechazo'}
                    </button>
                  </div>
                )}
              </section>
            </div>
          </div>
        </main>
      </div>

      {fotoZoom && (
        <div
          onClick={() => setFotoZoom(null)}
          className="fixed inset-0 z-[3000] bg-black/80 flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-4xl max-h-[90vh]">
            <img src={fotoZoom} alt="Evidencia ampliada" className="max-w-full max-h-[85vh] rounded-lg shadow-2xl object-contain" />
            <button
              onClick={() => setFotoZoom(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-slate-800 flex items-center justify-center shadow-lg font-bold"
            >
              <FontAwesomeIcon icon={faTimes} />
            </button>
          </div>
        </div>
      )}

      {mostrarImpresion && (
        <ReporteUsoImpresionModal reporte={reporte} onClose={() => setMostrarImpresion(false)} />
      )}
    </div>
  )
}
