'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import EscuelaShell from '@/components/escuela/EscuelaShell'
import TicketEstadoChip from '@/components/escuela/TicketEstadoChip'
import ReporteUsoImpresionModal, { ReporteUsoCompleto } from '@/components/ReporteUsoImpresionModal'
import { useEscuelaContext } from '@/lib/useEscuelaContext'
import { getMetaEstadoReporte, normalizarEstadoReporte } from '@/lib/reporteHelpers'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faCheckCircle,
  faChevronLeft,
  faChevronRight,
  faExclamationTriangle,
  faEye,
  faFileAlt,
  faMapMarkerAlt,
  faPhone,
  faPlus,
  faPrint,
  faQrcode,
  faRotate,
  faTicketAlt,
  faUser,
  faWrench,
} from '@fortawesome/free-solid-svg-icons'

export default function EscuelaDashboard() {
  const { loading, profile, institucion, tickets, reportesUso, ticketsAbiertos, reportesRechazados } =
    useEscuelaContext(10000)

  const [busqueda, setBusqueda] = useState('')
  const [paginaTickets, setPaginaTickets] = useState(1)
  const [reporteImprimir, setReporteImprimir] = useState<ReporteUsoCompleto | null>(null)
  const TICKETS_POR_PAGINA = 6

  const termino = busqueda.trim().toLowerCase()
  const ticketsFiltrados = useMemo(() => {
    if (!termino) return tickets
    return tickets.filter(
      (t) =>
        t.folio.toLowerCase().includes(termino) ||
        t.titulo.toLowerCase().includes(termino) ||
        (t.cuadrilla && t.cuadrilla.toLowerCase().includes(termino)) ||
        t.estado.toLowerCase().includes(termino)
    )
  }, [tickets, termino])

  const totalPaginasTickets = Math.max(1, Math.ceil(ticketsFiltrados.length / TICKETS_POR_PAGINA))
  const paginaSegura = Math.min(paginaTickets, totalPaginasTickets)
  const ticketsPaginados = ticketsFiltrados.slice(
    (paginaSegura - 1) * TICKETS_POR_PAGINA,
    paginaSegura * TICKETS_POR_PAGINA
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f8fafc]">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Cargando panel del plantel...</p>
        </div>
      </div>
    )
  }

  const estado = institucion?.estado_vinculacion || 'no_vinculada'
  const estaVinculada = estado === 'vinculada'
  const ticketsResueltos = tickets.filter((t) => t.estado === 'resuelto').length

  return (
    <EscuelaShell
      profileName={profile?.full_name}
      profileEmail={profile?.email}
      institucionNombre={institucion?.nombre}
      ticketsAbiertos={ticketsAbiertos}
      reportesCount={reportesUso.length}
      reportesRechazados={reportesRechazados}
      searchValue={busqueda}
      onSearchChange={(val) => {
        setBusqueda(val)
        setPaginaTickets(1)
      }}
      searchPlaceholder="Buscar folio, reporte..."
      actionButton={
        <div className="flex items-center gap-2">
          <Link
            href="/escuela/acceso-tecnico"
            className="gpon-btn-outline-blue px-2.5 sm:px-4"
            title="Generar o ver código QR / OTP"
          >
            <FontAwesomeIcon icon={faQrcode} className="text-xs" />
            <span className="hidden sm:inline">Pase QR / OTP</span>
            <span className="sm:hidden">QR</span>
          </Link>
          <Link href="/escuela/reportar" className="gpon-btn-outline-amber px-2.5 sm:px-4">
            <FontAwesomeIcon icon={faExclamationTriangle} className="text-[10px]" />
            <span className="hidden sm:inline">Reportar Falla</span>
            <span className="sm:hidden">Reportar</span>
          </Link>
        </div>
      }
    >
      {/* Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#071836] via-[#0a2f70] to-[#005bb5] text-white p-7 shadow-lg border border-blue-400/30">
        <div className="absolute -right-16 -top-20 w-96 h-96 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute right-32 -bottom-24 w-72 h-72 rounded-full bg-sky-400/20 blur-xl pointer-events-none" />

        <div className="relative z-10 flex flex-col gap-6">
          <div className="max-w-3xl flex flex-col gap-2.5">
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight leading-tight">
              Bienvenido al Portal Escolar
              {institucion?.nombre ? ` — ${institucion.nombre}` : ''}
            </h1>
            <p className="text-xs md:text-sm text-blue-100/90 leading-relaxed font-normal">
              {estaVinculada
                ? 'Reporta fallas, autoriza visitas técnicas con QR y administra tus reportes semestrales desde apartados independientes.'
                : estado === 'en_proceso'
                ? 'Tu solicitud está siendo revisada por un administrador.'
                : estado === 'rechazada'
                ? 'Tu solicitud fue rechazada. Contacta al NOC central.'
                : 'Aún no tienes una institución vinculada.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/15 max-w-2xl">
            <div className="flex flex-col">
              <span className="text-base md:text-lg font-bold text-white tracking-tight">
                {institucion?.nombre || 'Sin institución'}
              </span>
              <span className="text-[11px] text-blue-200/80 font-medium">Plantel educativo</span>
            </div>
            <div className="flex flex-col sm:border-l sm:border-white/15 sm:pl-5">
              <span className="text-base md:text-lg font-bold text-white tracking-tight">
                {institucion?.cct || '—'}
              </span>
              <span className="text-[11px] text-blue-200/80 font-medium">Clave CCT</span>
            </div>
            <div className="flex flex-col sm:border-l sm:border-white/15 sm:pl-5">
              <span className="text-base md:text-lg font-bold text-white tracking-tight">
                {estaVinculada
                  ? 'Vinculada'
                  : estado === 'en_proceso'
                  ? 'En Proceso'
                  : estado === 'rechazada'
                  ? 'Rechazada'
                  : 'Sin vincular'}
              </span>
              <span className="text-[11px] text-blue-200/80 font-medium">Estado del servicio</span>
            </div>
          </div>
        </div>
      </div>

      {/* Alerta si hay reportes semestrales rechazados */}
      {reportesRechazados > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-start gap-2.5">
            <FontAwesomeIcon icon={faExclamationTriangle} className="text-rose-600 mt-0.5 shrink-0" />
            <div>
              <strong className="block">
                Tienes {reportesRechazados} {reportesRechazados === 1 ? 'reporte semestral rechazado' : 'reportes semestrales rechazados'}
              </strong>
              <span className="text-rose-700">
                Revisa las observaciones del administrador para corregirlo y volver a enviarlo.
              </span>
            </div>
          </div>
          <Link href="/escuela/reportes-uso" className="gpon-btn-outline-danger shrink-0">
            <FontAwesomeIcon icon={faRotate} className="text-xs" />
            Revisar y corregir
          </Link>
        </div>
      )}

      {/* KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/70 p-4 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Reportes activos</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-100">
              En curso
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-amber-600 tracking-tight leading-none mb-1">
              {ticketsAbiertos}
            </div>
            <div className="text-[11px] text-slate-500">Pendientes o en atención</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 p-4 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Resueltos</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
              Completados
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-emerald-600 tracking-tight leading-none mb-1">
              {ticketsResueltos}
            </div>
            <div className="text-[11px] text-slate-500">Incidencias cerradas</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 p-4 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Reportes semestrales</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-[#0066cc] border border-blue-100">
              2 al año
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 tracking-tight leading-none mb-1">
              {reportesUso.length}
            </div>
            <div className="text-[11px] text-slate-500">Cédulas registradas</div>
          </div>
        </div>
      </section>

      {/* 2 Columnas */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Seguimiento Activo del Plantel</h2>
              <p className="text-[11px] text-slate-500">
                Accesos directos a tickets abiertos y pases de visita técnica
              </p>
            </div>
            <Link href="/escuela/reportar" className="gpon-btn-outline-amber shrink-0">
              <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
              Nuevo Ticket
            </Link>
          </div>

          {ticketsAbiertos === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 px-4 rounded-xl bg-emerald-50/40 border border-emerald-200/60 text-center">
              <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-2">
                <FontAwesomeIcon icon={faCheckCircle} />
              </div>
              <p className="text-xs font-semibold text-slate-800">
                Tu servicio de internet no tiene fallas activas
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 max-w-md">
                Si presentas lentitud, intermitencia o algún equipo apagado, levanta un reporte desde el apartado Reportar Falla.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {tickets
                .filter((t) => !['resuelto', 'cancelado'].includes(t.estado))
                .slice(0, 4)
                .map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-slate-900">{t.folio}</span>
                      <TicketEstadoChip estado={t.estado} />
                    </div>
                    <p className="text-xs font-semibold text-slate-800 line-clamp-2">{t.titulo}</p>
                    <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                      <span className="truncate">
                        {t.cuadrilla ? `Cuadrilla: ${t.cuadrilla}` : 'Pendiente de asignación'}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href={`/escuela/acceso-tecnico?ticket_id=${t.id}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-[#0066cc] border border-blue-200/80 hover:bg-blue-100 transition-colors"
                        >
                          <FontAwesomeIcon icon={faQrcode} className="text-[10px]" />
                          {t.estado === 'en_proceso' ? 'En Sitio' : 'QR'}
                        </Link>
                        <Link
                          href={`/escuela/tickets/${t.id}`}
                          className="text-[#0066cc] font-semibold hover:underline"
                        >
                          Ver →
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Ficha del Plantel</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-[#0066cc] border border-blue-200/70">
                {institucion?.cct || 'Sin CCT'}
              </span>
            </div>

            <div className="space-y-2 text-xs text-slate-600 bg-slate-50/70 rounded-xl p-3 border border-slate-200/60">
              <div className="flex items-start gap-2">
                <FontAwesomeIcon icon={faUser} className="text-slate-400 mt-0.5 text-[11px] shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 block">Director / Enlace</span>
                  <span className="font-semibold text-slate-800">
                    {institucion?.director || profile?.full_name || 'No especificado'}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <FontAwesomeIcon icon={faPhone} className="text-slate-400 mt-0.5 text-[11px] shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 block">Teléfono</span>
                  <span className="font-medium text-slate-800">
                    {institucion?.telefono || 'No registrado'}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <FontAwesomeIcon icon={faMapMarkerAlt} className="text-slate-400 mt-0.5 text-[11px] shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 block">Domicilio</span>
                  <span className="text-slate-700 line-clamp-2">
                    {institucion?.domicilio || 'Sin domicilio capturado'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
              Accesos rápidos
            </p>
            <div className="flex flex-col gap-2">
              <Link href="/escuela/acceso-tecnico" className="gpon-btn-outline-blue w-full justify-center">
                <FontAwesomeIcon icon={faQrcode} className="text-xs" />
                Ir a Pase QR / OTP
              </Link>
              <Link href="/escuela/reportes-uso/nuevo" className="gpon-btn-secondary w-full justify-center">
                <FontAwesomeIcon icon={faFileAlt} className="text-xs" />
                Nuevo Reporte Semestral
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Tabla reciente de tickets + Reportes semestrales resumen */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6 flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Tickets Recientes del Plantel
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                {ticketsFiltrados.length}
              </span>
            </div>
            <Link href="/escuela/tickets" className="text-xs font-semibold text-[#0066cc] hover:underline">
              Ver todos los tickets →
            </Link>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200/80">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Folio</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Problema</th>
                  <th className="px-4 py-3">Cuadrilla</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {ticketsPaginados.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      <FontAwesomeIcon icon={faTicketAlt} className="text-2xl mb-2" />
                      <p className="text-xs">Aún no hay tickets registrados</p>
                    </td>
                  </tr>
                ) : (
                  ticketsPaginados.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">{t.folio}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {new Date(t.created_at).toLocaleDateString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-4 py-3 max-w-[260px]">
                        <div className="font-medium text-slate-900 line-clamp-2">{t.titulo}</div>
                        {t.tipo === 'mantenimiento' && (
                          <div className="text-[10px] text-sky-600 mt-0.5 flex items-center gap-1">
                            <FontAwesomeIcon icon={faWrench} className="text-[8px]" />
                            Mantenimiento programado
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">{t.cuadrilla || <span className="text-slate-400">Sin asignar</span>}</td>
                      <td className="px-4 py-3">
                        <TicketEstadoChip estado={t.estado} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {t.estado === 'en_proceso' ? (
                            <Link
                              href={`/escuela/acceso-tecnico?ticket_id=${t.id}`}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 inline-flex items-center gap-1"
                            >
                              <FontAwesomeIcon icon={faCheckCircle} className="text-[10px]" />
                              En Sitio
                            </Link>
                          ) : t.estado !== 'resuelto' && t.estado !== 'cancelado' ? (
                            <Link
                              href={`/escuela/acceso-tecnico?ticket_id=${t.id}`}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 inline-flex items-center gap-1"
                            >
                              <FontAwesomeIcon icon={faQrcode} className="text-[10px]" />
                              QR / Pase
                            </Link>
                          ) : null}
                          <Link
                            href={`/escuela/tickets/${t.id}`}
                            className="px-3 py-1 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 inline-flex items-center gap-1.5"
                          >
                            <FontAwesomeIcon icon={faEye} className="text-[10px]" />
                            Ver
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {ticketsFiltrados.length > TICKETS_POR_PAGINA && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
              <span>
                Mostrando {(paginaSegura - 1) * TICKETS_POR_PAGINA + 1}–
                {Math.min(paginaSegura * TICKETS_POR_PAGINA, ticketsFiltrados.length)} de{' '}
                {ticketsFiltrados.length} reportes
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPaginaTickets((p) => Math.max(1, p - 1))}
                  disabled={paginaSegura <= 1}
                  className="gpon-btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40"
                >
                  <FontAwesomeIcon icon={faChevronLeft} className="text-[10px]" />
                  Anterior
                </button>
                <span className="px-2 font-semibold text-slate-700">
                  {paginaSegura} / {totalPaginasTickets}
                </span>
                <button
                  type="button"
                  onClick={() => setPaginaTickets((p) => Math.min(totalPaginasTickets, p + 1))}
                  disabled={paginaSegura >= totalPaginasTickets}
                  className="gpon-btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40"
                >
                  Siguiente
                  <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Resumen rápido de Reportes Semestrales */}
        <div className="pt-6 border-t border-slate-100 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Reportes Semestrales de Uso</h3>
            <Link href="/escuela/reportes-uso" className="text-xs font-semibold text-[#0066cc] hover:underline">
              Ir al apartado completo →
            </Link>
          </div>
          {reportesUso.length === 0 ? (
            <p className="text-xs text-slate-500">
              Aún no has enviado reportes semestrales.{' '}
              <Link href="/escuela/reportes-uso/nuevo" className="text-[#0066cc] font-semibold hover:underline">
                Crear el primero →
              </Link>
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {reportesUso.slice(0, 3).map((r) => {
                const meta = getMetaEstadoReporte(r.estado)
                return (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#0066cc]">
                        REP-{r.id.toString().padStart(5, '0')}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-800">
                      {r.ciclo_escolar} · {r.periodo}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                      {normalizarEstadoReporte(r.estado) === 'rechazado' ? (
                        <Link
                          href={`/escuela/reportes-uso/nuevo?corregir=${r.id}`}
                          className="text-[11px] font-semibold text-rose-700 hover:underline"
                        >
                          Corregir reporte →
                        </Link>
                      ) : (
                        <Link
                          href="/escuela/reportes-uso"
                          className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                        >
                          Ver detalles
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => setReporteImprimir(r)}
                        className="text-[11px] font-semibold text-[#0066cc] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FontAwesomeIcon icon={faPrint} className="text-[10px]" />
                        Imprimir
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {reporteImprimir && (
        <ReporteUsoImpresionModal
          reporte={reporteImprimir}
          onClose={() => setReporteImprimir(null)}
        />
      )}
    </EscuelaShell>
  )
}
