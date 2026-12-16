'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faBuilding,
  faMap,
  faFileLines,
  faTicketAlt,
  faUsers,
  faXmark,
  faArrowRightFromBracket,
  faChartPie,
  faQrcode,
} from '@fortawesome/free-solid-svg-icons'
export type AdminProfileUser = {
  id?: string
  email?: string
  full_name?: string | null
  role?: string | null
  [key: string]: any
}

type AdminSidebarProps = {
  solicitudesPendientes?: number
  ticketsAbiertos?: number
  profile?: AdminProfileUser | null
  isOpenMobile?: boolean
  onCloseMobile?: () => void
}

export default function AdminSidebar({
  solicitudesPendientes: propSolicitudes,
  ticketsAbiertos: propTickets,
  profile: propProfile,
  isOpenMobile = false,
  onCloseMobile,
}: AdminSidebarProps) {
  const router = useRouter()
  const pathname = usePathname()

  const [fetchedProfile, setFetchedProfile] = useState<AdminProfileUser | null>(null)
  const [fetchedSolicitudes, setFetchedSolicitudes] = useState<number>(0)
  const [fetchedTickets, setFetchedTickets] = useState<number>(0)

  const localProfile = propProfile || fetchedProfile
  const solicitudesCount = propSolicitudes ?? fetchedSolicitudes
  const ticketsCount = propTickets ?? fetchedTickets

  // Cargar datos si no vienen por props
  useEffect(() => {
    let cancel = false

    async function cargarDatosSidebar() {
      try {
        let rolActual = propProfile?.role || null
        if (!propProfile) {
          const { data: { user } } = await supabase.auth.getUser()
          if (user) {
            const { data } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', user.id)
              .single()
            if (!cancel && data) {
              setFetchedProfile(data as AdminProfileUser)
              rolActual = data.role || null
            }
          }
        }

        if (rolActual !== 'tecnico' && propSolicitudes === undefined) {
          const { count } = await supabase
            .from('solicitudes')
            .select('*', { count: 'exact', head: true })
            .eq('estado', 'pendiente')
          if (!cancel && count !== null) setFetchedSolicitudes(count)
        }

        if (propTickets === undefined) {
          if (rolActual === 'tecnico') {
            const { data: { user: tecUser } } = await supabase.auth.getUser()
            if (tecUser) {
              const { data: tecProf } = await supabase
                .from('profiles')
                .select('full_name, email')
                .eq('id', tecUser.id)
                .single()
              const { data: tksTec } = await supabase
                .from('tickets')
                .select('cuadrilla, creado_por, estado')
                .not('estado', 'in', '("resuelto","cancelado")')
              if (!cancel && tksTec) {
                const fn = (tecProf?.full_name || '').toLowerCase()
                const em = (tecProf?.email || '').toLowerCase()
                const propios = tksTec.filter((t) => {
                  const c = (t.cuadrilla || '').toLowerCase()
                  const matchCuadrilla = Boolean(c && ((fn && c.includes(fn)) || (em && c.includes(em))))
                  return matchCuadrilla || t.creado_por === tecUser.id
                }).length
                setFetchedTickets(propios)
              }
            }
          } else {
            const { count } = await supabase
              .from('tickets')
              .select('*', { count: 'exact', head: true })
              .eq('estado', 'abierto')
            if (!cancel && count !== null) setFetchedTickets(count)
          }
        }
      } catch (err) {
        console.error('Error cargando datos del sidebar:', err)
      }
    }

    cargarDatosSidebar()
    return () => {
      cancel = true
    }
  }, [propProfile, propSolicitudes, propTickets])

  async function cerrarSesion() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const iniciales = (localProfile?.full_name || localProfile?.email || 'AD')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const esTecnico = localProfile?.role === 'tecnico'

  const navItems = [
    {
      seccion: 'General',
      items: [
        {
          nombre: 'Panel principal',
          href: esTecnico ? '/tecnico' : '/admin',
          exact: true,
          icon: (
            <svg
              className="w-4 h-4 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
              />
            </svg>
          ),
          badge: null,
        },
      ],
    },
    {
      seccion: 'Administración',
      items: [
        {
          nombre: 'Instituciones',
          href: '/admin/instituciones',
          exact: false,
          icon: <FontAwesomeIcon icon={faBuilding} className="w-4 h-4 flex-shrink-0" />,
          badge: null,
        },
        {
          nombre: 'Mapa',
          href: '/admin/mapa',
          exact: false,
          icon: <FontAwesomeIcon icon={faMap} className="w-4 h-4 flex-shrink-0" />,
          badge: null,
        },
        ...(!esTecnico
          ? [
              {
                nombre: 'Solicitudes',
                href: '/admin/solicitudes',
                exact: false,
                icon: <FontAwesomeIcon icon={faFileLines} className="w-4 h-4 flex-shrink-0" />,
                badge: solicitudesCount > 0 ? solicitudesCount : null,
              },
              {
                nombre: 'Reportes Semestrales',
                href: '/admin/reportes',
                exact: false,
                icon: <FontAwesomeIcon icon={faChartPie} className="w-4 h-4 flex-shrink-0" />,
                badge: null,
              },
            ]
          : []),
      ],
    },
    {
      seccion: 'Soporte',
      items: [
        {
          nombre: esTecnico ? 'Mis Tickets' : 'Tickets',
          href: '/admin/tickets',
          exact: false,
          icon: <FontAwesomeIcon icon={faTicketAlt} className="w-4 h-4 flex-shrink-0" />,
          badge: ticketsCount > 0 ? ticketsCount : null,
        },
        ...(esTecnico
          ? [
              {
                nombre: 'Validar Pase QR / OTP',
                href: '/tecnico/validar-acceso',
                exact: false,
                icon: <FontAwesomeIcon icon={faQrcode} className="w-4 h-4 flex-shrink-0" />,
                badge: null,
              },
            ]
          : []),
      ],
    },
    ...(!esTecnico
      ? [
          {
            seccion: 'Sistema',
            items: [
              {
                nombre: 'Usuarios',
                href: '/admin/usuarios',
                exact: false,
                icon: <FontAwesomeIcon icon={faUsers} className="w-4 h-4 flex-shrink-0" />,
                badge: null,
              },
            ],
          },
        ]
      : []),
  ]

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full bg-white dark:bg-slate-900 select-none text-slate-600 dark:text-slate-400">
      <div className="flex flex-col overflow-y-auto">
        {/* LOGO */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100 dark:border-slate-800">
          <Link href={esTecnico ? '/tecnico' : '/admin'} className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 p-1 flex items-center justify-center shadow-xs flex-shrink-0 overflow-hidden">
              <img
                src="/logo_gpon.png"
                alt="GPON Telecom"
                className="w-full h-full object-contain"
                onError={(e) => {
                  // Fallback si la imagen no carga
                  const target = e.currentTarget
                  target.style.display = 'none'
                  if (target.nextElementSibling) {
                    (target.nextElementSibling as HTMLElement).style.display = 'flex'
                  }
                }}
              />
              <div className="hidden w-full h-full rounded-lg bg-[#0066cc] items-center justify-center text-white font-bold text-xs">
                G
              </div>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold text-slate-900 dark:text-white tracking-tight leading-tight group-hover:text-[#0066cc] transition-colors">
                GPON Telecom
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium tracking-wide">
                S.A. DE C.V.
              </span>
            </div>
          </Link>

          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* NAVEGACIÓN */}
        <nav className="flex flex-col gap-5 px-3.5 py-4 text-xs">
          {navItems.map((seccion) => (
            <div key={seccion.seccion} className="flex flex-col gap-1">
              <span className="px-2.5 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                {seccion.seccion}
              </span>
              {seccion.items.map((item) => {
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(item.href + '/')

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => onCloseMobile?.()}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl transition-all ${
                      isActive
                        ? 'bg-blue-50/70 dark:bg-blue-950/35 text-[#0066cc] dark:text-blue-400 font-semibold border border-[#0066cc]/20 dark:border-blue-800/70 border-l-3 border-l-[#0066cc]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50/90 dark:hover:bg-slate-800 font-medium border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={isActive ? 'text-[#0066cc] dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}>
                        {item.icon}
                      </span>
                      <span>{item.nombre}</span>
                    </span>
                    {item.badge !== null && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* FOOTER PROFILE */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col gap-3.5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-[#0066cc]/25 text-[#0066cc] dark:text-blue-300 font-bold text-xs flex items-center justify-center flex-shrink-0">
            {iniciales}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate leading-tight">
              {localProfile?.full_name || 'Administrador'}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-normal capitalize">
              {localProfile?.role || 'admin'}
            </span>
          </div>
        </div>
        <button
          onClick={cerrarSesion}
          className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
        >
          <FontAwesomeIcon icon={faArrowRightFromBracket} className="w-3.5 h-3.5 text-slate-400" />
          Cerrar sesión
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* SIDEBAR ESCRITORIO */}
      <aside className="hidden lg:flex flex-col justify-between h-screen w-64 fixed left-0 top-0 z-50 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 select-none">
        {sidebarContent}
      </aside>

      {/* DRAWER MÓVIL */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white dark:bg-slate-900 shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  )
}
