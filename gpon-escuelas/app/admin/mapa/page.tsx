'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { supabase } from '@/lib/supabase'
import AdminSidebar from '@/components/admin/AdminSidebar'
import AdminHeader from '@/components/admin/AdminHeader'

import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faSearch,
  faMap,
  faTable,
  faLocationDot,
  faRoute,
  faBuilding,
  faCheckCircle,
  faHourglassHalf,
  faXmarkCircle,
  faInfoCircle,
  faArrowLeft,
  faPlus,
  faUser,
  faPhone,
  faTimes,
  faList,
} from '@fortawesome/free-solid-svg-icons'

type EstadoVinculacion = 'no_vinculada' | 'en_proceso' | 'vinculada' | 'rechazada'

type Institucion = {
  id: number
  nombre: string
  cct: string | null
  domicilio: string | null
  director: string | null
  telefono: string | null
  estado_vinculacion: EstadoVinculacion
  latitude: number | null
  longitude: number | null
}

type Profile = {
  id: string
  email: string
  full_name: string | null
  role: 'admin' | 'tecnico' | 'escuela'
}

const MapaInstituciones = dynamic(() => import('./MapaInstituciones'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-center min-h-[500px]">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
        <p className="text-xs text-slate-500">Cargando mapa...</p>
      </div>
    </div>
  ),
})

function ChipEstado({ estado }: { estado: EstadoVinculacion }) {
  const config: Record<
    EstadoVinculacion,
    { label: string; bg: string; text: string; border: string; icon: any }
  > = {
    no_vinculada: {
      label: 'No vinculada',
      bg: 'bg-slate-50',
      text: 'text-slate-600',
      border: 'border-slate-200',
      icon: faInfoCircle,
    },
    en_proceso: {
      label: 'En proceso',
      bg: 'bg-amber-50',
      text: 'text-amber-700',
      border: 'border-amber-100',
      icon: faHourglassHalf,
    },
    vinculada: {
      label: 'Vinculada',
      bg: 'bg-emerald-50',
      text: 'text-emerald-600',
      border: 'border-emerald-100',
      icon: faCheckCircle,
    },
    rechazada: {
      label: 'Rechazada',
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      border: 'border-rose-100',
      icon: faXmarkCircle,
    },
  }
  const c = config[estado]
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${c.bg} ${c.text} ${c.border}`}
    >
      <FontAwesomeIcon icon={c.icon} className="text-[8px]" />
      {c.label}
    </span>
  )
}

function abrirGoogleMaps(lat: number, lng: number) {
  window.open(
    `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`,
    '_blank'
  )
}

export default function AdminMapa() {
  const router = useRouter()
  const [instituciones, setInstituciones] = useState<Institucion[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState<EstadoVinculacion | 'todas'>('todas')
  const [seleccionadaId, setSeleccionadaId] = useState<number | null>(null)
  const [detalle, setDetalle] = useState<Institucion | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [vistaMovil, setVistaMovil] = useState<'mapa' | 'lista'>('mapa')

  useEffect(() => {
    cargar()
  }, [])

  async function cargar() {
    try {
      setLoading(true)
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
      setProfile(prof)

      const { data, error } = await supabase
        .from('instituciones')
        .select(
          'id, nombre, cct, domicilio, director, telefono, estado_vinculacion, latitude, longitude'
        )
        .order('nombre', { ascending: true })

      if (error) throw error
      setInstituciones(data || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function cerrarSesion() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const iniciales = (profile?.full_name || profile?.email || 'AD')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const conUbicacion = useMemo(
    () => instituciones.filter((i) => i.latitude != null && i.longitude != null),
    [instituciones]
  )

  const filtradas = useMemo(() => {
    return conUbicacion.filter((i) => {
      const q = busqueda.toLowerCase()
      const coincide =
        i.nombre.toLowerCase().includes(q) ||
        (i.cct && i.cct.toLowerCase().includes(q)) ||
        (i.domicilio && i.domicilio.toLowerCase().includes(q)) ||
        (i.director && i.director.toLowerCase().includes(q))
      const estadoOk = filtroEstado === 'todas' || i.estado_vinculacion === filtroEstado
      return coincide && estadoOk
    })
  }, [conUbicacion, busqueda, filtroEstado])

  const paraMapa = useMemo(
    () =>
      filtradas
        .filter((i): i is Institucion & { latitude: number; longitude: number } =>
          i.latitude != null && i.longitude != null
        )
        .map((i) => ({
          id: i.id,
          nombre: i.nombre,
          cct: i.cct,
          domicilio: i.domicilio,
          director: i.director,
          telefono: i.telefono,
          estado_vinculacion: i.estado_vinculacion,
          latitude: i.latitude,
          longitude: i.longitude,
        })),
    [filtradas]
  )

  const conteos = {
    total: instituciones.length,
    conUbicacion: conUbicacion.length,
    vinculada: conUbicacion.filter((i) => i.estado_vinculacion === 'vinculada').length,
    en_proceso: conUbicacion.filter((i) => i.estado_vinculacion === 'en_proceso').length,
    no_vinculada: conUbicacion.filter((i) => i.estado_vinculacion === 'no_vinculada').length,
    rechazada: conUbicacion.filter((i) => i.estado_vinculacion === 'rechazada').length,
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f8fafc]">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-slate-500 text-sm">Cargando mapa...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex font-sans text-slate-800 dark:text-slate-100 bg-[#f8fafc] dark:bg-slate-900 antialiased selection:bg-sky-100 selection:text-sky-900">
      {/* SIDEBAR */}
      <AdminSidebar
        profile={profile}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* MAIN */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen w-full min-w-0">
        <AdminHeader
          profile={profile}
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
          actionButton={
            <div className="flex items-center gap-2">
              <Link
                href="/admin/instituciones"
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-all shadow-xs"
              >
                <FontAwesomeIcon icon={faTable} className="text-slate-500 text-[10px]" />
                <span className="hidden sm:inline">Vista tabla</span>
              </Link>
              {profile?.role === 'admin' && (
                <Link
                  href="/admin/instituciones?nueva=1"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 md:px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#0066cc] hover:bg-blue-700 active:scale-[0.99] transition-all shadow-sm"
                >
                  <FontAwesomeIcon icon={faPlus} className="text-xs" />
                  <span>Añadir Escuela</span>
                </Link>
              )}
            </div>
          }
        >
          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/admin/instituciones"
              className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium transition-colors"
            >
              <FontAwesomeIcon icon={faArrowLeft} className="text-[10px]" />
              Instituciones
            </Link>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span className="font-semibold text-slate-900 dark:text-white">Mapa Satelital</span>
          </div>
        </AdminHeader>

        <main className="p-6 max-w-full w-full flex flex-col gap-5">
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 shadow-sm">
              <div className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase mb-1">Total</div>
              <div className="text-xl font-bold text-slate-900 dark:text-white">{conteos.total}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">En el padrón</div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 shadow-sm">
              <div className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase mb-1">Ubicadas</div>
              <div className="text-xl font-bold text-sky-700 dark:text-sky-300">{conteos.conUbicacion}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Con coordenadas</div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-emerald-200 dark:border-emerald-800 p-3 shadow-sm">
              <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase mb-1">Vinculadas</div>
              <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{conteos.vinculada}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">En línea</div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-amber-200 dark:border-amber-800 p-3 shadow-sm">
              <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 uppercase mb-1">En proceso</div>
              <div className="text-xl font-bold text-amber-700 dark:text-amber-300">{conteos.en_proceso}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Pendientes</div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 shadow-sm">
              <div className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase mb-1">Sin vincular</div>
              <div className="text-xl font-bold text-slate-700 dark:text-slate-300">{conteos.no_vinculada}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Sin cuenta</div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-rose-200 dark:border-rose-800 p-3 shadow-sm">
              <div className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 uppercase mb-1">Rechazadas</div>
              <div className="text-xl font-bold text-rose-700 dark:text-rose-300">{conteos.rechazada}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Cerradas</div>
            </div>
          </section>

          {/* Pestañas de vista para Móvil */}
          <div className="flex lg:hidden bg-white dark:bg-slate-800 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs mb-1">
            <button
              type="button"
              onClick={() => setVistaMovil('mapa')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${
                vistaMovil === 'mapa'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <FontAwesomeIcon icon={faMap} />
              <span>Ver Mapa</span>
            </button>
            <button
              type="button"
              onClick={() => setVistaMovil('lista')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${
                vistaMovil === 'lista'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <FontAwesomeIcon icon={faList} />
              <span>Lista ({paraMapa.length})</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
            {/* Lista lateral de escuelas */}
            <div
              className={`bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col overflow-hidden h-[500px] lg:h-[calc(100vh-280px)] ${
                vistaMovil === 'mapa' ? 'hidden lg:flex' : 'flex'
              }`}
            >
              <div className="p-3 sm:p-4 border-b border-slate-100 dark:border-slate-700">
                <div className="relative">
                  <FontAwesomeIcon
                    icon={faSearch}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"
                  />
                  <input
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar por nombre, CCT o domicilio..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-700 focus:ring-1 focus:ring-blue-400 transition-all"
                  />
                </div>

                <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto pb-1">
                  <button
                    onClick={() => setFiltroEstado('todas')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap transition-all ${
                      filtroEstado === 'todas'
                        ? 'bg-[#0066cc] text-white'
                        : 'bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    Todas ({conteos.conUbicacion})
                  </button>
                  <button
                    onClick={() => setFiltroEstado('vinculada')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                      filtroEstado === 'vinculada'
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-700/80 dark:text-emerald-300/80 hover:bg-emerald-50/40'
                    }`}
                  >
                    Vinculadas ({conteos.vinculada})
                  </button>
                  <button
                    onClick={() => setFiltroEstado('en_proceso')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                      filtroEstado === 'en_proceso'
                        ? 'border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-amber-700/80 dark:text-amber-300/80 hover:bg-amber-50/40'
                    }`}
                  >
                    En proceso ({conteos.en_proceso})
                  </button>
                  <button
                    onClick={() => setFiltroEstado('no_vinculada')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                      filtroEstado === 'no_vinculada'
                        ? 'border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Sin vinc. ({conteos.no_vinculada})
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                {paraMapa.length === 0 ? (
                  <div className="text-center py-12 px-4 text-slate-500 dark:text-slate-400">
                    <FontAwesomeIcon icon={faLocationDot} className="text-3xl text-slate-300 dark:text-slate-600 mb-2" />
                    <p className="text-xs font-medium">Sin instituciones ubicadas</p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Ve a Instituciones → Editar → y arrastra el marcador para ubicar.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {paraMapa.map((i) => (
                      <button
                        key={i.id}
                        onClick={() => {
                          setSeleccionadaId(i.id)
                          setVistaMovil('mapa')
                        }}
                        className={`w-full text-left p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors ${
                          seleccionadaId === i.id ? 'bg-sky-50 dark:bg-sky-950/40 border-l-2 border-sky-500' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">
                              {i.nombre}
                            </div>
                            {i.cct && (
                              <div className="text-[10px] font-mono text-sky-700 dark:text-sky-300 mt-0.5">
                                {i.cct}
                              </div>
                            )}
                            {i.domicilio && (
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                                <FontAwesomeIcon icon={faLocationDot} className="mr-1 text-[9px]" />
                                {i.domicilio}
                              </div>
                            )}
                            <div className="mt-1.5 flex items-center justify-between">
                              <ChipEstado estado={i.estado_vinculacion} />
                              <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 lg:hidden">
                                Ver en mapa →
                              </span>
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-3 border-t border-slate-100 dark:border-slate-700 text-[10px] text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
                <span>{paraMapa.length} de {conteos.conUbicacion} ubicadas</span>
                <button
                  type="button"
                  onClick={() => setVistaMovil('mapa')}
                  className="lg:hidden text-blue-600 font-bold hover:underline"
                >
                  Ir al mapa
                </button>
              </div>
            </div>

            {/* Contenedor del Mapa */}
            <div
              className={`h-[520px] sm:h-[580px] lg:h-[calc(100vh-280px)] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 ${
                vistaMovil === 'lista' ? 'hidden lg:block' : 'block'
              }`}
            >
              <MapaInstituciones
                instituciones={paraMapa}
                seleccionadaId={seleccionadaId}
                onSelectDetalle={(inst) => {
                  setDetalle({
                    id: inst.id,
                    nombre: inst.nombre,
                    cct: inst.cct,
                    domicilio: inst.domicilio,
                    director: inst.director,
                    telefono: inst.telefono,
                    estado_vinculacion: inst.estado_vinculacion,
                    latitude: inst.latitude,
                    longitude: inst.longitude,
                  })
                }}
              />
            </div>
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

      {detalle && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[2000] p-3 overflow-y-auto">
          <div className="w-full max-w-md my-8 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FontAwesomeIcon icon={faBuilding} className="text-blue-600 dark:text-blue-400" />
                Detalle del plantel
              </h2>
              <button
                onClick={() => setDetalle(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug mb-1">
                  {detalle.nombre}
                </div>
                {detalle.cct && (
                  <div className="font-mono text-[11px] text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border border-sky-100 dark:border-sky-800 inline-block px-2 py-0.5 rounded-md mb-2">
                    {detalle.cct}
                  </div>
                )}
                <div className="mt-1">
                  <ChipEstado estado={detalle.estado_vinculacion} />
                </div>
              </div>

              <div className="space-y-2 text-xs">
                {detalle.domicilio && (
                  <div className="flex items-start gap-2">
                    <FontAwesomeIcon icon={faLocationDot} className="text-slate-400 mt-0.5" />
                    <span className="text-slate-700 dark:text-slate-300">{detalle.domicilio}</span>
                  </div>
                )}
                {detalle.director && (
                  <div className="flex items-start gap-2">
                    <FontAwesomeIcon icon={faUser} className="text-slate-400 mt-0.5 text-xs w-4" />
                    <span className="text-slate-700 dark:text-slate-300">{detalle.director}</span>
                  </div>
                )}
                {detalle.telefono && (
                  <div className="flex items-start gap-2">
                    <FontAwesomeIcon icon={faPhone} className="text-slate-400 mt-0.5 text-xs w-4" />
                    <span className="text-slate-700 dark:text-slate-300 font-mono">{detalle.telefono}</span>
                  </div>
                )}
                {detalle.latitude && detalle.longitude && (
                  <div className="flex items-start gap-2">
                    <FontAwesomeIcon icon={faMap} className="text-slate-400 mt-0.5" />
                    <span className="text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                      {detalle.latitude.toFixed(6)}, {detalle.longitude.toFixed(6)}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                {detalle.latitude && detalle.longitude && (
                  <button
                    onClick={() => abrirGoogleMaps(detalle.latitude!, detalle.longitude!)}
                    className="gpon-btn-outline-emerald flex-1"
                  >
                    <FontAwesomeIcon icon={faRoute} className="text-xs" />
                    Cómo llegar
                  </button>
                )}
                {profile?.role === 'admin' && (
                  <a
                    href="/admin/instituciones"
                    className="flex-1 px-4 py-2 bg-[#0066cc] text-white rounded-lg hover:bg-blue-700 text-xs font-semibold text-center shadow-sm"
                  >
                    Editar en tabla
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}