'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import EscuelaShell from '@/components/escuela/EscuelaShell'
import ReporteUsoImpresionModal, { ReporteUsoCompleto } from '@/components/ReporteUsoImpresionModal'
import { useEscuelaContext } from '@/lib/useEscuelaContext'
import {
  getMetaEstadoReporte,
  normalizarEstadoReporte,
  parseObservacionesReporte,
} from '@/lib/reporteHelpers'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faCamera,
  faExclamationTriangle,
  faGraduationCap,
  faPlus,
  faPrint,
  faRotate,
} from '@fortawesome/free-solid-svg-icons'

export default function EscuelaReportesUsoPage() {
  const { loading, profile, institucion, ticketsAbiertos, reportesUso, reportesRechazados } =
    useEscuelaContext()

  const [busqueda, setBusqueda] = useState('')
  const [filtroFase, setFiltroFase] = useState<'todos' | 'enviado' | 'en_revision' | 'aprobado' | 'rechazado'>('todos')
  const [reporteImprimir, setReporteImprimir] = useState<ReporteUsoCompleto | null>(null)

  const reportesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return reportesUso.filter((r) => {
      const folio = `rep-${r.id.toString().padStart(5, '0')}`
      const matchTexto =
        !q ||
        folio.includes(q) ||
        (r.ciclo_escolar || '').toLowerCase().includes(q) ||
        (r.periodo || '').toLowerCase().includes(q) ||
        (r.reporte_texto || '').toLowerCase().includes(q) ||
        (r.responsable_nombre || '').toLowerCase().includes(q)

      const fase = normalizarEstadoReporte(r.estado)
      const matchFase = filtroFase === 'todos' || fase === filtroFase
      return matchTexto && matchFase
    })
  }, [reportesUso, busqueda, filtroFase])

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
      searchValue={busqueda}
      onSearchChange={setBusqueda}
      searchPlaceholder="Buscar por folio, ciclo o periodo..."
      actionButton={
        <Link href="/escuela/reportes-uso/nuevo" className="gpon-btn-outline-blue">
          <FontAwesomeIcon icon={faPlus} className="text-xs" />
          <span>Nuevo Reporte</span>
        </Link>
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Reportes Semestrales de Uso de Internet
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-[#0066cc] border border-blue-200">
              3 fases de validación
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Flujo: 1. Enviado por plantel → 2. En revisión por NOC/Admin → 3. Aprobado (o rechazado con observaciones para corregir).
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'todos', label: `Todos (${reportesUso.length})` },
            { id: 'enviado', label: '1. Enviados' },
            { id: 'en_revision', label: '2. En revisión' },
            { id: 'aprobado', label: '3. Aprobados' },
            { id: 'rechazado', label: 'Rechazados' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFiltroFase(tab.id as typeof filtroFase)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
                filtroFase === tab.id
                  ? 'border-[#0066cc]/45 bg-blue-50/70 text-[#0066cc]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {reportesRechazados > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 flex items-center justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-start gap-2.5">
            <FontAwesomeIcon icon={faExclamationTriangle} className="text-rose-600 mt-0.5 shrink-0" />
            <div>
              <strong className="block">
                Tienes {reportesRechazados} {reportesRechazados === 1 ? 'reporte rechazado' : 'reportes rechazados'} que requiere corrección
              </strong>
              <span className="text-rose-700">
                Revisa el motivo indicado por el administrador y vuelve a enviarlo corregido.
              </span>
            </div>
          </div>
        </div>
      )}

      {reportesFiltrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-3 shadow-sm">
          <FontAwesomeIcon icon={faGraduationCap} className="text-3xl text-slate-300" />
          <p className="text-sm font-medium text-slate-600">
            {busqueda || filtroFase !== 'todos'
              ? 'No hay reportes que coincidan con el filtro seleccionado.'
              : 'Aún no has enviado reportes semestrales de uso.'}
          </p>
          <Link href="/escuela/reportes-uso/nuevo" className="gpon-btn-outline-blue inline-flex">
            <FontAwesomeIcon icon={faPlus} className="text-xs" />
            Redactar primer reporte semestral
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reportesFiltrados.map((r) => {
            const meta = getMetaEstadoReporte(r.estado)
            const { motivoRechazo } = parseObservacionesReporte(r.observaciones)

            return (
              <div
                key={r.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-xs text-[#0066cc]">
                        REP-{r.id.toString().padStart(5, '0')} · {r.ciclo_escolar}
                      </span>
                      <h2 className="text-sm font-bold text-slate-900 mt-0.5">{r.periodo}</h2>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                  </div>

                  {/* Mini barra de 3 fases */}
                  <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                    {[
                      { p: 1, t: '1. Enviado' },
                      { p: 2, t: '2. En revisión' },
                      { p: 3, t: '3. Aprobado' },
                    ].map((s) => {
                      const ok = meta.paso >= s.p
                      return (
                        <div
                          key={s.p}
                          className={`rounded-lg px-2 py-1 text-center font-semibold border ${
                            ok
                              ? meta.paso === s.p
                                ? 'bg-blue-50 text-[#0066cc] border-[#0066cc]/35'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-50 text-slate-400 border-slate-200'
                          }`}
                        >
                          {s.t}
                        </div>
                      )
                    })}
                  </div>

                  {meta.fase === 'rechazado' && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                      <strong className="block text-[11px] text-rose-700 uppercase">Motivo del rechazo:</strong>
                      <p className="mt-0.5">{motivoRechazo || 'Requiere corrección en redacción o evidencias.'}</p>
                    </div>
                  )}

                  {r.reporte_texto && (
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">{r.reporte_texto}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span>Responsable: {r.responsable_nombre}</span>
                    {r.fotos && r.fotos.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                        <FontAwesomeIcon icon={faCamera} className="mr-1 text-[10px]" />
                        {r.fotos.length} foto{r.fotos.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <span className="text-[11px] text-slate-400">
                    {new Date(r.created_at).toLocaleDateString('es-MX')}
                  </span>
                  <div className="flex items-center gap-2">
                    {meta.fase === 'rechazado' && (
                      <Link
                        href={`/escuela/reportes-uso/nuevo?corregir=${r.id}`}
                        className="gpon-btn-outline-amber px-3 py-1.5 text-xs"
                      >
                        <FontAwesomeIcon icon={faRotate} className="text-[10px]" />
                        Corregir y reenviar
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setReporteImprimir(r)}
                      className="gpon-btn-outline-blue px-3 py-1.5 text-xs"
                    >
                      <FontAwesomeIcon icon={faPrint} className="text-[10px]" />
                      Imprimir cédula
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {reporteImprimir && (
        <ReporteUsoImpresionModal
          reporte={reporteImprimir}
          onClose={() => setReporteImprimir(null)}
        />
      )}
    </EscuelaShell>
  )
}
