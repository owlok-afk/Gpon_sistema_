'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import EscuelaShell from '@/components/escuela/EscuelaShell'
import { useEscuelaContext } from '@/lib/useEscuelaContext'
import { compressReportImage } from '@/lib/ticketMedia'
import { parseObservacionesReporte } from '@/lib/reporteHelpers'
import { useSystemAlert } from '@/components/ui/AlertProvider'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faArrowLeft,
  faBuilding,
  faCalendarAlt,
  faCamera,
  faCheckCircle,
  faExclamationTriangle,
  faEye,
  faImage,
  faPaperPlane,
  faPenToSquare,
  faPlus,
  faSpinner,
  faTimes,
  faTrash,
} from '@fortawesome/free-solid-svg-icons'

function NuevoReporteUsoContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const corregirIdParam = searchParams.get('corregir')
  const { showAlert } = useSystemAlert()

  const { loading, profile, institucion, ticketsAbiertos, reportesUso, reportesRechazados } =
    useEscuelaContext()

  const [paso, setPaso] = useState(1)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [procesandoFotos, setProcesandoFotos] = useState(false)
  const [fotoZoom, setFotoZoom] = useState<string | null>(null)
  const [motivoAnterior, setMotivoAnterior] = useState<string | null>(null)
  const [precargado, setPrecargado] = useState(false)

  const inputFileRef = useRef<HTMLInputElement>(null)

  const [cicloEscolar, setCicloEscolar] = useState('2025-2026')
  const [periodo, setPeriodo] = useState('Semestre 1 (Agosto – Enero)')
  const [responsableNombre, setResponsableNombre] = useState('')
  const [responsableCargo, setResponsableCargo] = useState('Director(a) del Plantel')
  const [reporteTexto, setReporteTexto] = useState('')
  const [fotos, setFotos] = useState<string[]>([])
  const [calidadServicio, setCalidadServicio] = useState<'excelente' | 'buena' | 'regular' | 'deficiente'>('buena')
  const [estabilidad, setEstabilidad] = useState<'sin_interrupciones' | 'interrupciones_leves' | 'frecuentes'>('sin_interrupciones')
  const [velocidadSuficiente, setVelocidadSuficiente] = useState<'si' | 'parcial' | 'no'>('si')
  const [usuariosAprox, setUsuariosAprox] = useState<number>(120)
  const [equiposAprox, setEquiposAprox] = useState<number>(35)
  const [ampliacionCobertura, setAmpliacionCobertura] = useState(false)
  const [areasMejora, setAreasMejora] = useState('')
  const [observaciones, setObservaciones] = useState('')

  useEffect(() => {
    if (loading || precargado) return
    queueMicrotask(() => {
      if (corregirIdParam) {
        const target = reportesUso.find((r) => r.id === Number(corregirIdParam))
        if (target) {
          const { observacionesLimpias, motivoRechazo } = parseObservacionesReporte(target.observaciones)
          setCicloEscolar(target.ciclo_escolar || '2025-2026')
          setPeriodo(target.periodo || 'Semestre 1 (Agosto – Enero)')
          setResponsableNombre(target.responsable_nombre || '')
          setResponsableCargo(target.responsable_cargo || 'Director(a) del Plantel')
          setReporteTexto(target.reporte_texto || '')
          setFotos(Array.isArray(target.fotos) ? target.fotos : [])
          setCalidadServicio(target.calidad_servicio || 'buena')
          setEstabilidad(target.estabilidad || 'sin_interrupciones')
          setVelocidadSuficiente(target.velocidad_suficiente || 'si')
          setUsuariosAprox(target.usuarios_concurrentes || 120)
          setEquiposAprox(target.dispositivos_laboratorio || 35)
          setAmpliacionCobertura(Boolean(target.ampliacion_cobertura))
          setAreasMejora(target.areas_mejora || '')
          setObservaciones(observacionesLimpias || '')
          setMotivoAnterior(motivoRechazo)
        }
      } else if (institucion?.director || profile?.full_name) {
        setResponsableNombre(institucion?.director || profile?.full_name || '')
      }
      setPrecargado(true)
    })
  }, [loading, precargado, corregirIdParam, reportesUso, institucion?.director, profile?.full_name])

  async function handleArchivosFotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files || files.length === 0) return

    setProcesandoFotos(true)
    setError(null)
    try {
      const arrayFiles = Array.from(files)
      const disponibles = Math.max(0, 8 - fotos.length)
      if (arrayFiles.length > disponibles) {
        setError('Puedes subir un máximo de 8 fotografías por reporte semestral.')
      }

      const fotosComprimidas: string[] = []
      const rechazadas: string[] = []

      for (const file of arrayFiles.slice(0, disponibles)) {
        try {
          const dataUrl = await compressReportImage(file)
          fotosComprimidas.push(dataUrl)
        } catch (errFoto: unknown) {
          const motivo = errFoto instanceof Error ? errFoto.message : 'Imagen no válida'
          rechazadas.push(`${file.name}: ${motivo}`)
        }
      }

      if (fotosComprimidas.length > 0) {
        setFotos((prev) => [...prev, ...fotosComprimidas])
      }
      if (rechazadas.length > 0) {
        setError(rechazadas.join(' | '))
      }
    } catch {
      setError('Hubo un problema al procesar las imágenes. Verifica que sean fotos nítidas en JPG, PNG o WebP.')
    } finally {
      setProcesandoFotos(false)
      if (inputFileRef.current) inputFileRef.current.value = ''
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!responsableNombre.trim()) {
      setError('Indica el nombre del director o responsable del reporte.')
      setPaso(1)
      return
    }
    if (!reporteTexto.trim() || reporteTexto.trim().length < 20) {
      setError('Escribe el reporte detallado en el Paso 2 (mínimo 20 caracteres).')
      setPaso(2)
      return
    }

    setGuardando(true)
    setError(null)
    try {
      const esCorreccion = Boolean(corregirIdParam)
      const url = esCorreccion ? `/api/reportes-uso/${corregirIdParam}` : '/api/reportes-uso'
      const res = await fetch(url, {
        method: esCorreccion ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ciclo_escolar: cicloEscolar,
          periodo,
          reporte_texto: reporteTexto.trim(),
          fotos,
          calidad_servicio: calidadServicio,
          estabilidad,
          velocidad_suficiente: velocidadSuficiente,
          usuarios_concurrentes: usuariosAprox || 0,
          dispositivos_laboratorio: equiposAprox || 0,
          ampliacion_cobertura: ampliacionCobertura,
          areas_mejora: areasMejora.trim() || null,
          observaciones: observaciones.trim() || null,
          responsable_nombre: responsableNombre.trim(),
          responsable_cargo: responsableCargo.trim() || 'Director(a) del Plantel',
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Error al guardar el reporte')

      showAlert(
        esCorreccion
          ? 'Reporte corregido y reenviado a Fase 1 para nueva revisión del administrador.'
          : 'Reporte semestral enviado correctamente (Fase 1).',
        'success'
      )
      router.push('/escuela/reportes-uso')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error inesperado al guardar')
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
        <Link href="/escuela/reportes-uso" className="gpon-btn-secondary">
          <FontAwesomeIcon icon={faArrowLeft} className="text-xs" />
          <span>Reportes Semestrales</span>
        </Link>
      }
    >
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-6">
        <div className="flex flex-col gap-1 pb-3 border-b border-slate-200/80">
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {corregirIdParam
              ? `Corregir y Reenviar Reporte REP-${corregirIdParam.padStart(5, '0')}`
              : 'Nuevo Reporte Semestral de Uso de Internet'}
          </h1>
          <p className="text-xs text-slate-500">
            Una vez enviado pasará por Fase 1 (Enviado) → Fase 2 (En revisión por Admin) → Fase 3 (Aprobado).
          </p>
        </div>

        {motivoAnterior && (
          <div className="w-full rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-900 flex items-start gap-2.5">
            <FontAwesomeIcon icon={faExclamationTriangle} className="text-rose-600 mt-0.5 shrink-0" />
            <div>
              <strong className="block">Motivo del rechazo anterior:</strong>
              <p className="mt-0.5">{motivoAnterior}</p>
            </div>
          </div>
        )}

        <div className="w-full bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center gap-2 text-xs overflow-x-auto">
          {[
            { num: 1, title: '1. Datos del Periodo' },
            { num: 2, title: '2. Redacción y Evidencias' },
            { num: 3, title: '3. Evaluación y Envío' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setPaso(s.num)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                paso === s.num
                  ? 'bg-[#0066cc] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {s.title}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && <div className="gpon-alert-error">{error}</div>}

          {paso === 1 && (
            <div className="space-y-4">
              {institucion && (
                <div className="bg-blue-50/50 border border-blue-200/80 p-3.5 rounded-xl flex items-center gap-3 text-xs">
                  <FontAwesomeIcon icon={faBuilding} className="text-[#0066cc]" />
                  <div>
                    <strong className="text-slate-900 block">{institucion.nombre}</strong>
                    <span className="font-mono text-slate-600">CCT: {institucion.cct || 'S/N'}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="gpon-label">
                    <FontAwesomeIcon icon={faCalendarAlt} className="mr-1.5 text-slate-400" />
                    Ciclo Escolar *
                  </label>
                  <select value={cicloEscolar} onChange={(e) => setCicloEscolar(e.target.value)} className="gpon-input">
                    <option value="2024-2025">2024-2025</option>
                    <option value="2025-2026">2025-2026</option>
                    <option value="2026-2027">2026-2027</option>
                  </select>
                </div>
                <div>
                  <label className="gpon-label">Periodo Semestral *</label>
                  <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="gpon-input">
                    <option value="Semestre 1 (Agosto – Enero)">Semestre 1 (Agosto – Enero)</option>
                    <option value="Semestre 2 (Febrero – Julio)">Semestre 2 (Febrero – Julio)</option>
                  </select>
                </div>
                <div>
                  <label className="gpon-label">Responsable del Reporte *</label>
                  <input
                    type="text"
                    required
                    value={responsableNombre}
                    onChange={(e) => setResponsableNombre(e.target.value)}
                    placeholder="Nombre del director o enlace"
                    className="gpon-input"
                  />
                </div>
                <div>
                  <label className="gpon-label">Cargo</label>
                  <input
                    type="text"
                    value={responsableCargo}
                    onChange={(e) => setResponsableCargo(e.target.value)}
                    className="gpon-input"
                  />
                </div>
              </div>
            </div>
          )}

          {paso === 2 && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="gpon-label mb-0">
                    <FontAwesomeIcon icon={faPenToSquare} className="mr-1.5 text-[#0066cc]" />
                    Redacción del Reporte de Uso de Internet *
                  </label>
                  <span className="text-[11px] font-mono text-slate-400">
                    {reporteTexto.length} caracteres
                  </span>
                </div>
                <textarea
                  rows={7}
                  value={reporteTexto}
                  onChange={(e) => setReporteTexto(e.target.value)}
                  placeholder="Describe cómo se utilizó la conectividad durante este semestre en aulas, laboratorio y trámites..."
                  className="gpon-input resize-y"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="gpon-label mb-0">
                    <FontAwesomeIcon icon={faCamera} className="mr-1.5 text-[#0066cc]" />
                    Evidencias Fotográficas (máx. 8 fotos)
                  </label>
                  <span className="text-xs font-semibold text-[#0066cc]">{fotos.length} / 8</span>
                </div>

                <input
                  type="file"
                  ref={inputFileRef}
                  accept="image/*"
                  multiple
                  onChange={handleArchivosFotos}
                  className="hidden"
                />

                <div
                  onClick={() => !procesandoFotos && inputFileRef.current?.click()}
                  className={`border-2 border-dashed border-slate-300 hover:border-[#0066cc] rounded-xl p-5 text-center cursor-pointer transition-all bg-slate-50/50 ${
                    procesandoFotos ? 'opacity-60 cursor-not-allowed' : ''
                  }`}
                >
                  {procesandoFotos ? (
                    <div className="flex flex-col items-center gap-2 text-[#0066cc]">
                      <FontAwesomeIcon icon={faSpinner} className="animate-spin text-xl" />
                      <span className="text-xs font-medium">Validando nitidez y optimizando...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-slate-600">
                      <FontAwesomeIcon icon={faImage} className="text-xl text-[#0066cc]" />
                      <span className="text-xs font-semibold text-slate-800">
                        Haz clic aquí para adjuntar fotografías
                      </span>
                      <span className="text-[11px] text-slate-400">
                        JPG, PNG o WebP · mínimo 640×420 px y 25 KB · fotos nítidas
                      </span>
                    </div>
                  )}
                </div>

                {fotos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
                    {fotos.map((imgSrc, idx) => (
                      <div key={idx} className="group relative rounded-xl overflow-hidden border border-slate-200 aspect-video bg-slate-100">
                        <img src={imgSrc} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setFotoZoom(imgSrc)}
                            className="p-2 rounded-lg bg-white text-slate-800 cursor-pointer"
                          >
                            <FontAwesomeIcon icon={faEye} className="text-xs" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setFotos((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-2 rounded-lg bg-rose-600 text-white cursor-pointer"
                          >
                            <FontAwesomeIcon icon={faTrash} className="text-xs" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {paso === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="gpon-label">Calidad general</label>
                  <select
                    value={calidadServicio}
                    onChange={(e) => setCalidadServicio(e.target.value as typeof calidadServicio)}
                    className="gpon-input"
                  >
                    <option value="excelente">Excelente</option>
                    <option value="buena">Buena</option>
                    <option value="regular">Regular</option>
                    <option value="deficiente">Deficiente</option>
                  </select>
                </div>
                <div>
                  <label className="gpon-label">Estabilidad</label>
                  <select
                    value={estabilidad}
                    onChange={(e) => setEstabilidad(e.target.value as typeof estabilidad)}
                    className="gpon-input"
                  >
                    <option value="sin_interrupciones">Sin interrupciones</option>
                    <option value="interrupciones_leves">Interrupciones leves</option>
                    <option value="frecuentes">Frecuentes</option>
                  </select>
                </div>
                <div>
                  <label className="gpon-label">Velocidad suficiente</label>
                  <select
                    value={velocidadSuficiente}
                    onChange={(e) => setVelocidadSuficiente(e.target.value as typeof velocidadSuficiente)}
                    className="gpon-input"
                  >
                    <option value="si">Sí</option>
                    <option value="parcial">Parcial</option>
                    <option value="no">No</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="gpon-label">Alumnos/docentes concurrentes aprox.</label>
                  <input
                    type="number"
                    min={0}
                    value={usuariosAprox}
                    onChange={(e) => setUsuariosAprox(parseInt(e.target.value) || 0)}
                    className="gpon-input"
                  />
                </div>
                <div>
                  <label className="gpon-label">Equipos conectados aprox.</label>
                  <input
                    type="number"
                    min={0}
                    value={equiposAprox}
                    onChange={(e) => setEquiposAprox(parseInt(e.target.value) || 0)}
                    className="gpon-input"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ampliacionCobertura}
                  onChange={(e) => setAmpliacionCobertura(e.target.checked)}
                  className="rounded border-slate-300 text-[#0066cc]"
                />
                ¿Se requiere ampliar cobertura WiFi a nuevas aulas o áreas?
              </label>

              {ampliacionCobertura && (
                <div>
                  <label className="gpon-label">Zonas prioritarias de cobertura</label>
                  <input
                    type="text"
                    value={areasMejora}
                    onChange={(e) => setAreasMejora(e.target.value)}
                    placeholder="Ej: Edificio B planta alta, biblioteca"
                    className="gpon-input"
                  />
                </div>
              )}

              <div>
                <label className="gpon-label">Observaciones adicionales (Opcional)</label>
                <textarea
                  rows={2}
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  className="gpon-input resize-none"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
                <FontAwesomeIcon icon={faCheckCircle} className="text-emerald-600 mt-0.5 shrink-0" />
                <span>
                  El reporte incluirá tu redacción y <strong>{fotos.length} fotografías</strong> para revisión del administrador.
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <div>
              {paso > 1 && (
                <button type="button" onClick={() => setPaso((p) => p - 1)} className="gpon-btn-secondary">
                  Anterior
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {paso < 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (paso === 1 && !responsableNombre.trim()) {
                      setError('Indica el nombre del responsable.')
                      return
                    }
                    if (paso === 2 && reporteTexto.trim().length < 20) {
                      setError('Escribe al menos 20 caracteres en el reporte.')
                      return
                    }
                    setError(null)
                    setPaso((p) => p + 1)
                  }}
                  className="gpon-btn-primary"
                >
                  Siguiente <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
                </button>
              ) : (
                <button type="submit" disabled={guardando} className="gpon-btn-primary">
                  <FontAwesomeIcon icon={faPaperPlane} className="text-xs" />
                  {guardando
                    ? 'Enviando...'
                    : corregirIdParam
                    ? 'Reenviar Reporte Corregido'
                    : 'Enviar Reporte Semestral'}
                </button>
              )}
            </div>
          </div>
        </form>
        </div>
      </div>

      {fotoZoom && (
        <div
          onClick={() => setFotoZoom(null)}
          className="fixed inset-0 z-[3000] bg-black/80 flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-4xl max-h-[90vh]">
            <img src={fotoZoom} alt="Vista previa" className="max-w-full max-h-[85vh] rounded-lg shadow-2xl object-contain" />
            <button
              type="button"
              onClick={() => setFotoZoom(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-slate-800 flex items-center justify-center shadow-lg font-bold"
            >
              <FontAwesomeIcon icon={faTimes} />
            </button>
          </div>
        </div>
      )}
    </EscuelaShell>
  )
}

export default function EscuelaNuevoReporteUsoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen bg-[#f8fafc]">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <NuevoReporteUsoContent />
    </Suspense>
  )
}
