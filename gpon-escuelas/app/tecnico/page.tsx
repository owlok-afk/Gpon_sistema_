'use client'

import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import AdminSidebar from '@/components/admin/AdminSidebar'
import AdminHeader from '@/components/admin/AdminHeader'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faWrench,
  faCheckCircle,
  faPlus,
  faKey,
  faBell,
  faMapMarkerAlt,
  faPhone,
  faChevronLeft,
  faChevronRight,
  faBuilding,
  faMapMarkedAlt,
} from '@fortawesome/free-solid-svg-icons'
import type { Ticket } from '@/types'

type Profile = {
  id: string
  email: string
  full_name: string | null
  role: 'admin' | 'tecnico' | 'escuela'
}

type Institucion = {
  id: number
  nombre: string
  cct: string | null
  domicilio: string | null
  latitude: number | null
  longitude: number | null
  telefono: string | null
  director: string | null
}

export default function TecnicoDashboardPage() {
  const router = useRouter()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [instituciones, setInstituciones] = useState<Record<number, Institucion>>({})
  const [loading, setLoading] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState<'pendientes' | 'en_curso' | 'resueltos' | 'todos'>('pendientes')
  const [paginaActual, setPaginaActual] = useState(1)
  const POR_PAGINA = 10

  function esMiTicket(t: Ticket, prof: Profile | null): boolean {
    if (!t.cuadrilla || !prof) return false
    const c = t.cuadrilla.toLowerCase()
    const matchNombre = prof.full_name ? c.includes(prof.full_name.toLowerCase()) : false
    const matchEmail = prof.email ? c.includes(prof.email.toLowerCase()) : false
    return matchNombre || matchEmail
  }

  async function cargarDatos(silencioso = false) {
    try {
      if (!silencioso) setLoading(true)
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

      if (!prof || (prof.role !== 'tecnico' && prof.role !== 'admin')) {
        router.push('/login')
        return
      }
      setProfile(prof)

      // Cargar tickets (para técnico se muestran los asignados a él y los creados por él)
      const { data: tks, error: errTks } = await supabase
        .from('tickets')
        .select('*')
        .order('created_at', { ascending: false })

      if (errTks) throw errTks
      const listaTickets = (tks || []) as Ticket[]
      setTickets(
        prof.role === 'tecnico'
          ? listaTickets.filter((t) => esMiTicket(t, prof as Profile) || t.creado_por === user.id)
          : listaTickets
      )

      // Cargar nombres de instituciones para enriquecer la vista
      const { data: insts } = await supabase
        .from('instituciones')
        .select('id, nombre, cct, domicilio, latitude, longitude, telefono, director')

      if (insts) {
        const instMap: Record<number, Institucion> = {}
        for (const inst of insts) {
          instMap[inst.id] = inst
        }
        setInstituciones(instMap)
      }
    } catch (err) {
      console.error('Error cargando panel técnico:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void cargarDatos(false)
    }, 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const timer = setInterval(() => {
      void cargarDatos(true)
    }, 12000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Casos asignados pendientes para aviso
  const misCasosPendientes = useMemo(() => {
    return tickets.filter(
      (t) => esMiTicket(t, profile) && !['resuelto', 'cancelado'].includes(t.estado)
    )
  }, [tickets, profile])

  // Métricas (sobre los casos asignados al técnico)
  const kpis = useMemo(() => {
    const pendientes = tickets.filter((t) => ['abierto', 'en_revision'].includes(t.estado)).length
    const enCamino = tickets.filter((t) => t.estado === 'en_camino').length
    const enProceso = tickets.filter((t) => t.estado === 'en_proceso').length
    const programados = tickets.filter((t) => t.estado === 'programado').length
    const resueltos = tickets.filter((t) => t.estado === 'resuelto').length
    const totalActivos = pendientes + enCamino + enProceso + programados

    return {
      total: tickets.length,
      activos: totalActivos,
      pendientes,
      enProceso: enProceso + enCamino,
      programados,
      resueltos,
      misPendientes: misCasosPendientes.length,
    }
  }, [tickets, misCasosPendientes.length])

  // Filtrado
  const ticketsFiltrados = useMemo(() => {
    return tickets.filter((t) => {
      const q = busqueda.trim().toLowerCase()
      const inst = t.institucion_id ? instituciones[t.institucion_id] : null

      const matchBusqueda =
        !q ||
        t.folio.toLowerCase().includes(q) ||
        t.titulo.toLowerCase().includes(q) ||
        (t.cuadrilla && t.cuadrilla.toLowerCase().includes(q)) ||
        (inst && inst.nombre.toLowerCase().includes(q)) ||
        (inst && inst.cct && inst.cct.toLowerCase().includes(q))

      let matchEstado = true
      if (filtroEstado === 'pendientes') {
        matchEstado = !['resuelto', 'cancelado'].includes(t.estado)
      } else if (filtroEstado === 'en_curso') {
        matchEstado = ['en_camino', 'en_proceso'].includes(t.estado)
      } else if (filtroEstado === 'resueltos') {
        matchEstado = t.estado === 'resuelto'
      }

      return matchBusqueda && matchEstado
    })
  }, [tickets, busqueda, filtroEstado, instituciones])

  const totalPaginas = Math.max(1, Math.ceil(ticketsFiltrados.length / POR_PAGINA))
  const paginaSegura = Math.min(paginaActual, totalPaginas)
  const ticketsPaginados = ticketsFiltrados.slice(
    (paginaSegura - 1) * POR_PAGINA,
    paginaSegura * POR_PAGINA
  )

  const visitasProximas = useMemo(() => {
    return tickets
      .filter((t) => !['resuelto', 'cancelado'].includes(t.estado))
      .slice(0, 4)
  }, [tickets])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f8fafc] dark:bg-slate-900">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Cargando panel de técnico...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex font-sans text-slate-800 dark:text-slate-100 bg-[#f8fafc] dark:bg-slate-900 antialiased selection:bg-sky-100 selection:text-sky-900">
      {/* SIDEBAR UNIFICADO */}
      <AdminSidebar
        ticketsAbiertos={kpis.pendientes}
        profile={profile}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* CONTENEDOR PRINCIPAL */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen w-full min-w-0">
        {/* HEADER UNIFICADO */}
        <AdminHeader
          profile={profile}
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
          searchValue={busqueda}
          onSearchChange={setBusqueda}
          searchPlaceholder="Buscar en mis casos por folio, CCT o plantel..."
          actionButton={
            <div className="flex items-center gap-2">
              <Link
                href="/tecnico/validar-acceso"
                className="gpon-btn-outline-emerald"
              >
                <FontAwesomeIcon icon={faKey} className="text-xs" />
                <span>Validar Acceso (Código / QR)</span>
              </Link>
              <Link
                href="/admin/tickets"
                className="gpon-btn-outline-blue hidden sm:inline-flex"
              >
                <FontAwesomeIcon icon={faPlus} className="text-xs" />
                <span>Mis Tickets y Reportes</span>
              </Link>
            </div>
          }
        />

        {/* CONTENIDO PRINCIPAL */}
        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
          {/* BANNER TÉCNICO EN AZUL */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#071836] via-[#0a2f70] to-[#005bb5] text-white p-5 md:p-7 shadow-md border border-blue-400/20">
            <div className="absolute -right-16 -top-20 w-96 h-96 rounded-full bg-white/10 blur-2xl pointer-events-none"></div>
            <div className="absolute right-32 -bottom-24 w-72 h-72 rounded-full bg-sky-400/20 blur-xl pointer-events-none"></div>

            <div className="relative z-10 flex flex-col gap-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="max-w-2xl flex flex-col gap-2">
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/15 text-white text-xs font-semibold backdrop-blur-xs self-start">
                    <FontAwesomeIcon icon={faWrench} className="text-xs" />
                    <span>Panel de Operaciones de Campo</span>
                  </div>
                  <h1 className="text-xl md:text-3xl font-bold tracking-tight leading-tight">
                    Hola, {profile?.full_name || 'Técnico de Campo'}
                  </h1>
                  <p className="text-xs md:text-sm text-blue-100/90 leading-relaxed font-normal">
                    Desde aquí puedes gestionar tickets asignados, reportar estado de atención en cuadrilla y cerrar incidencias resueltas con los planteles educativos.
                  </p>
                </div>

                <div className="flex items-center gap-2 bg-white/10 p-3 rounded-xl border border-white/20 self-start md:self-center">
                  <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center text-white font-bold text-lg">
                    {kpis.activos}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-bold leading-tight">Casos Asignados</span>
                    <span className="text-[11px] text-blue-100">Pendientes en campo</span>
                  </div>
                </div>
              </div>

              {/* STATS RÁPIDOS */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/15">
                <div className="flex flex-col">
                  <span className="text-base md:text-lg font-bold tracking-tight">
                    {kpis.pendientes}
                  </span>
                  <span className="text-[11px] text-blue-200/80 font-medium">Por iniciar</span>
                </div>
                <div className="flex flex-col sm:border-l sm:border-white/15 sm:pl-4">
                  <span className="text-base md:text-lg font-bold tracking-tight">
                    {kpis.enProceso}
                  </span>
                  <span className="text-[11px] text-blue-200/80 font-medium">En camino / En sitio</span>
                </div>
                <div className="flex flex-col sm:border-l sm:border-white/15 sm:pl-4">
                  <span className="text-base md:text-lg font-bold tracking-tight">
                    {kpis.programados}
                  </span>
                  <span className="text-[11px] text-blue-200/80 font-medium">Programados</span>
                </div>
                <div className="flex flex-col sm:border-l sm:border-white/15 sm:pl-4">
                  <span className="text-base md:text-lg font-bold tracking-tight">
                    {kpis.resueltos}
                  </span>
                  <span className="text-[11px] text-blue-200/80 font-medium">Resueltos</span>
                </div>
              </div>
            </div>
          </div>

          {/* TARJETAS KPI DE OPERACIÓN */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-4 shadow-sm flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Por Iniciar</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-900">
                  Asignados
                </span>
              </div>
              <div>
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 tracking-tight leading-none mb-1">
                  {kpis.pendientes}
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Requieren revisión o salida
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-4 shadow-sm flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">En Curso</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-900">
                  En ruta
                </span>
              </div>
              <div>
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 tracking-tight leading-none mb-1">
                  {kpis.enProceso}
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Cuadrilla en camino / trabajando
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-4 shadow-sm flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Programados</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-900">
                  Agenda
                </span>
              </div>
              <div>
                <div className="text-2xl font-bold text-sky-600 dark:text-sky-400 tracking-tight leading-none mb-1">
                  {kpis.programados}
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Visitas con fecha asignada
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-4 shadow-sm flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Resueltos</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900">
                  Éxito
                </span>
              </div>
              <div>
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight leading-none mb-1">
                  {kpis.resueltos}
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Incidencias concluidas
                </div>
              </div>
            </div>
          </section>

          {/* AVISO DESTACADO DE CASOS ASIGNADOS POR EL ADMIN */}
          {misCasosPendientes.length > 0 && (
            <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50/90 dark:bg-blue-950/40 p-4 shadow-xs flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#0066cc] text-white flex items-center justify-center shrink-0">
                    <FontAwesomeIcon icon={faBell} className="text-xs" />
                  </div>
                  <div>
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      Tienes {misCasosPendientes.length} {misCasosPendientes.length === 1 ? 'caso asignado' : 'casos asignados'} para atender
                    </h2>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      El administrador te asignó estos folios. Actualiza el avance o márcalos como resueltos al concluir.
                    </p>
                  </div>
                </div>
                {filtroEstado !== 'pendientes' && (
                  <button
                    onClick={() => setFiltroEstado('pendientes')}
                    className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-[#0066cc] hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Ver pendientes
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {misCasosPendientes.slice(0, 5).map((t) => {
                  const inst = t.institucion_id ? instituciones[t.institucion_id] : null
                  return (
                    <Link
                      key={t.id}
                      href={`/tecnico/tickets/${t.id}`}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-700 hover:border-blue-400 text-left text-xs transition-all shadow-2xs flex items-center gap-2"
                    >
                      <span className="font-mono font-bold text-[#0066cc] dark:text-blue-300">{t.folio}</span>
                      <span className="text-slate-700 dark:text-slate-200 font-medium truncate max-w-[180px]">
                        {inst?.nombre || t.titulo}
                      </span>
                    </Link>
                  )
                })}
              </div>
            </div>
          )}

          {/* VISTA 2 COLUMNAS: RUTA EN CAMPO + CENTRO DE ACCIONES */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-5 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Próximas Visitas y Ruta en Campo
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Accesos rápidos a navegación GPS y estado de tus folios activos
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-[#0066cc] dark:text-blue-300 border border-blue-200/70 dark:border-blue-800">
                  {visitasProximas.length} activos
                </span>
              </div>

              {visitasProximas.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-6 px-4 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/50 text-center">
                  <FontAwesomeIcon icon={faCheckCircle} className="text-2xl text-emerald-500 mb-2" />
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Sin visitas técnicas pendientes en ruta
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Cuando el NOC te asigne un folio aparecerá aquí con su enlace directo a Google Maps.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {visitasProximas.map((t) => {
                    const inst = t.institucion_id ? instituciones[t.institucion_id] : null
                    const mapsUrl =
                      inst?.latitude != null && inst?.longitude != null
                        ? `https://www.google.com/maps/dir/?api=1&destination=${inst.latitude},${inst.longitude}`
                        : inst?.domicilio
                        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${inst.nombre} ${inst.domicilio}`)}`
                        : null
                    return (
                      <div
                        key={t.id}
                        className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] font-bold text-[#0066cc] dark:text-blue-300 block">
                              {t.folio}
                            </span>
                            <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {inst?.nombre || 'Plantel no especificado'}
                            </h3>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shrink-0">
                            {t.estado.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-1">
                          {t.titulo}
                        </p>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 space-y-0.5">
                          <div className="truncate flex items-center gap-1.5">
                            <FontAwesomeIcon icon={faMapMarkerAlt} className="text-slate-400 shrink-0" />
                            <span className="truncate">{inst?.domicilio || 'Sin dirección registrada'}</span>
                          </div>
                          {inst?.telefono && (
                            <div className="flex items-center gap-1.5">
                              <FontAwesomeIcon icon={faPhone} className="text-slate-400 shrink-0" />
                              <span>{inst.telefono}</span>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                          {mapsUrl ? (
                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
                            >
                              <FontAwesomeIcon icon={faMapMarkerAlt} className="text-[10px]" />
                              Cómo llegar
                            </a>
                          ) : (
                            <span className="text-[10px] text-slate-400">Sin coordenadas</span>
                          )}
                          <Link
                            href={`/tecnico/tickets/${t.id}`}
                            className="gpon-btn-outline-blue px-2.5 py-1 text-[11px]"
                          >
                            Actualizar
                          </Link>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Centro de Acciones de Campo
                </h2>
                <div className="grid grid-cols-1 gap-2">
                  <Link
                    href="/tecnico/validar-acceso"
                    className="gpon-btn-outline-emerald w-full justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <FontAwesomeIcon icon={faKey} className="text-xs" />
                      Validar Pase QR / OTP
                    </span>
                    <span className="text-[10px] opacity-80">En plantel →</span>
                  </Link>
                  <Link
                    href="/admin/mapa"
                    className="gpon-btn-outline-blue w-full justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <FontAwesomeIcon icon={faMapMarkedAlt} className="text-xs" />
                      Ver Mapa de Planteles
                    </span>
                    <span className="text-[10px] opacity-80">GIS →</span>
                  </Link>
                  <Link
                    href="/admin/instituciones"
                    className="gpon-btn-secondary w-full justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <FontAwesomeIcon icon={faBuilding} className="text-xs" />
                      Directorio de Escuelas
                    </span>
                    <span className="text-[10px] opacity-80">Consultar →</span>
                  </Link>
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-700 pt-3">
                <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-2">
                  Protocolo en sitio
                </p>
                <ol className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  <li className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-blue-50 dark:bg-blue-950 text-[#0066cc] dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold text-[10px] flex items-center justify-center shrink-0">1</span>
                    <span>Valida el código OTP/QR al ingresar a la escuela.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-blue-50 dark:bg-blue-950 text-[#0066cc] dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold text-[10px] flex items-center justify-center shrink-0">2</span>
                    <span>Cambia el folio a <strong>En sitio</strong> mientras diagnosticas.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-blue-50 dark:bg-blue-950 text-[#0066cc] dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold text-[10px] flex items-center justify-center shrink-0">3</span>
                    <span>Adjunta foto de potencia/ONT al marcar como resuelto.</span>
                  </li>
                </ol>
              </div>
            </div>
          </section>

          {/* LISTADO DE TICKETS DE CAMPO */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 p-4 md:p-6 shadow-sm flex flex-col gap-5">
            {/* ENCABEZADO Y FILTROS */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-700">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Tickets de Operación Técnica
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-900">
                    {ticketsFiltrados.length} en vista
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Actualiza el estado de tus tickets asignados y márcalos como resueltos al finalizar el servicio.
                </p>
              </div>

              {/* TABS DE FILTRO */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => {
                    setFiltroEstado('pendientes')
                    setPaginaActual(1)
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                    filtroEstado === 'pendientes'
                      ? 'border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  Pendientes ({kpis.activos})
                </button>
                <button
                  onClick={() => {
                    setFiltroEstado('en_curso')
                    setPaginaActual(1)
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                    filtroEstado === 'en_curso'
                      ? 'border-[#0066cc]/45 bg-blue-50/70 dark:bg-blue-950/40 text-[#0066cc] dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  En Ruta / Sitio ({kpis.enProceso})
                </button>
                <button
                  onClick={() => {
                    setFiltroEstado('resueltos')
                    setPaginaActual(1)
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                    filtroEstado === 'resueltos'
                      ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  Resueltos ({kpis.resueltos})
                </button>
                <button
                  onClick={() => {
                    setFiltroEstado('todos')
                    setPaginaActual(1)
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                    filtroEstado === 'todos'
                      ? 'border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  Todos mis casos ({kpis.total})
                </button>
              </div>
            </div>

            {/* TABLA DE TICKETS */}
            {ticketsFiltrados.length === 0 ? (
              <div className="text-center py-12 bg-slate-50 dark:bg-slate-700/20 rounded-xl border border-slate-200/80 dark:border-slate-700">
                <FontAwesomeIcon icon={faCheckCircle} className="text-3xl text-emerald-500 mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No hay tickets que coincidan con el filtro
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                  Todos los tickets en este segmento se encuentran atendidos.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-700">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200/80 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-semibold">
                    <tr>
                      <th className="py-3 px-4 font-medium">Folio</th>
                      <th className="py-3 px-4 font-medium">Institución / Plantel</th>
                      <th className="py-3 px-4 font-medium">Problema</th>
                      <th className="py-3 px-4 font-medium">Prioridad</th>
                      <th className="py-3 px-4 font-medium">Cuadrilla Asignada</th>
                      <th className="py-3 px-4 font-medium">Estado</th>
                      <th className="py-3 px-4 font-medium text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700 bg-white dark:bg-slate-800">
                    {ticketsPaginados.map((t) => {
                      const inst = t.institucion_id ? instituciones[t.institucion_id] : null
                      return (
                        <tr
                          key={t.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-700/40 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                            {t.folio}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {inst?.nombre || 'Plantel no especificado'}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                              {inst?.cct || 'Sin CCT'} · {inst?.domicilio || 'Sin ubicación'}
                            </div>
                          </td>
                          <td className="py-3 px-4 max-w-[240px]">
                            <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                              {t.titulo}
                            </div>
                            <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                              {t.descripcion || 'Sin descripción detallada'}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                t.prioridad === 'critica'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : t.prioridad === 'alta'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-sky-50 text-sky-700 border-sky-200'
                              }`}
                            >
                              {t.prioridad.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                            {t.cuadrilla ? (
                              <span className="font-medium">{t.cuadrilla}</span>
                            ) : (
                              <span className="text-slate-400 italic">Sin cuadrilla</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                                t.estado === 'resuelto'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : t.estado === 'en_proceso'
                                  ? 'bg-cyan-50 text-cyan-700 border-cyan-200'
                                  : t.estado === 'en_camino'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : t.estado === 'programado'
                                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  t.estado === 'resuelto'
                                    ? 'bg-emerald-500'
                                    : t.estado === 'en_proceso'
                                    ? 'bg-cyan-500'
                                    : t.estado === 'en_camino'
                                    ? 'bg-blue-500'
                                    : 'bg-amber-500'
                                }`}
                              />
                              {t.estado.replace('_', ' ').toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Link
                              href={`/tecnico/tickets/${t.id}`}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-xs inline-flex items-center gap-1.5"
                            >
                              <FontAwesomeIcon icon={faWrench} className="text-[10px]" />
                              <span>Actualizar</span>
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {ticketsFiltrados.length > POR_PAGINA && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Mostrando {(paginaSegura - 1) * POR_PAGINA + 1}–
                  {Math.min(paginaSegura * POR_PAGINA, ticketsFiltrados.length)} de{' '}
                  {ticketsFiltrados.length} tickets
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

        <footer className="mt-auto border-t border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 md:px-8 py-4 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">GPON Telecom S.A. de C.V.</span>
            <span>•</span>
            <span>Sistema de Monitoreo Escolar de Banda Ancha</span>
          </div>
          <div className="font-mono text-[11px] mt-2 sm:mt-0">Soporte 24/7: 800-4766-NOC</div>
        </footer>
      </div>
    </div>
  )
}

