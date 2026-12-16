'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import EscuelaShell from '@/components/escuela/EscuelaShell'
import TicketEstadoChip from '@/components/escuela/TicketEstadoChip'
import { useEscuelaContext } from '@/lib/useEscuelaContext'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faCheckCircle,
  faChevronLeft,
  faChevronRight,
  faEye,
  faPlus,
  faQrcode,
  faTicketAlt,
  faWrench,
} from '@fortawesome/free-solid-svg-icons'

export default function EscuelaTicketsPage() {
  const { loading, profile, institucion, tickets, ticketsAbiertos, reportesUso, reportesRechazados } =
    useEscuelaContext(10000)

  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'abiertos' | 'resueltos'>('todos')
  const [pagina, setPagina] = useState(1)
  const POR_PAGINA = 10

  const ticketsFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return tickets.filter((t) => {
      const matchTexto =
        !q ||
        t.folio.toLowerCase().includes(q) ||
        t.titulo.toLowerCase().includes(q) ||
        (t.cuadrilla && t.cuadrilla.toLowerCase().includes(q)) ||
        t.estado.toLowerCase().includes(q)
      const matchEstado =
        filtroEstado === 'todos' ||
        (filtroEstado === 'abiertos' && !['resuelto', 'cancelado'].includes(t.estado)) ||
        (filtroEstado === 'resueltos' && t.estado === 'resuelto')
      return matchTexto && matchEstado
    })
  }, [tickets, busqueda, filtroEstado])

  const totalPaginas = Math.max(1, Math.ceil(ticketsFiltrados.length / POR_PAGINA))
  const paginaSegura = Math.min(pagina, totalPaginas)
  const ticketsPaginados = ticketsFiltrados.slice(
    (paginaSegura - 1) * POR_PAGINA,
    paginaSegura * POR_PAGINA
  )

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
      onSearchChange={(val) => {
        setBusqueda(val)
        setPagina(1)
      }}
      searchPlaceholder="Buscar por folio, problema o cuadrilla..."
      actionButton={
        <Link href="/escuela/reportar" className="gpon-btn-outline-amber">
          <FontAwesomeIcon icon={faPlus} className="text-xs" />
          <span>Reportar Falla</span>
        </Link>
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Mis Reportes y Tickets de Soporte
          </h1>
          <p className="text-xs text-slate-500">
            Consulta el seguimiento paso a paso, comentarios y pases de acceso técnico.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {[
            { id: 'todos', label: `Todos (${tickets.length})` },
            { id: 'abiertos', label: `Activos (${ticketsAbiertos})` },
            { id: 'resueltos', label: `Resueltos (${tickets.filter((t) => t.estado === 'resuelto').length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFiltroEstado(tab.id as 'todos' | 'abiertos' | 'resueltos')
                setPagina(1)
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
                filtroEstado === tab.id
                  ? 'border-[#0066cc]/45 bg-blue-50/70 text-[#0066cc]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 flex flex-col gap-4">
        <div className="overflow-x-auto rounded-xl border border-slate-200/80">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Folio</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Problema</th>
                <th className="px-4 py-3">Cuadrilla</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {ticketsPaginados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    <FontAwesomeIcon icon={faTicketAlt} className="text-2xl mb-2" />
                    <p className="text-xs">No hay tickets que coincidan con tu búsqueda.</p>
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
                    <td className="px-4 py-3">
                      {t.cuadrilla || <span className="text-slate-400">Sin asignar</span>}
                    </td>
                    <td className="px-4 py-3">
                      <TicketEstadoChip estado={t.estado} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {t.estado === 'en_proceso' ? (
                          <Link
                            href={`/escuela/acceso-tecnico?ticket_id=${t.id}`}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-all inline-flex items-center gap-1"
                          >
                            <FontAwesomeIcon icon={faCheckCircle} className="text-[10px]" />
                            En Sitio
                          </Link>
                        ) : t.estado !== 'resuelto' && t.estado !== 'cancelado' ? (
                          <Link
                            href={`/escuela/acceso-tecnico?ticket_id=${t.id}`}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-all inline-flex items-center gap-1"
                          >
                            <FontAwesomeIcon icon={faQrcode} className="text-[10px]" />
                            QR / Pase
                          </Link>
                        ) : null}
                        <Link
                          href={`/escuela/tickets/${t.id}`}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-all inline-flex items-center gap-1.5"
                        >
                          <FontAwesomeIcon icon={faEye} className="text-[10px]" />
                          Ver detalle
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {ticketsFiltrados.length > POR_PAGINA && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Mostrando {(paginaSegura - 1) * POR_PAGINA + 1}–
              {Math.min(paginaSegura * POR_PAGINA, ticketsFiltrados.length)} de{' '}
              {ticketsFiltrados.length} tickets
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPagina((p) => Math.max(1, p - 1))}
                disabled={paginaSegura <= 1}
                className="gpon-btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40"
              >
                <FontAwesomeIcon icon={faChevronLeft} className="text-[10px]" />
                Anterior
              </button>
              <span className="px-2 font-semibold text-slate-700">
                {paginaSegura} / {totalPaginas}
              </span>
              <button
                type="button"
                onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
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
    </EscuelaShell>
  )
}
