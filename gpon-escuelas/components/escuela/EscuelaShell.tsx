'use client'

import { useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faBars,
  faClipboardList,
  faExclamationTriangle,
  faFileAlt,
  faLock,
  faQrcode,
  faSearch,
  faSignOutAlt,
  faTimes,
} from '@fortawesome/free-solid-svg-icons'

type EscuelaShellProps = {
  children: ReactNode
  profileName?: string | null
  profileEmail?: string | null
  institucionNombre?: string | null
  ticketsAbiertos?: number
  reportesCount?: number
  reportesRechazados?: number
  searchValue?: string
  onSearchChange?: (val: string) => void
  searchPlaceholder?: string
  actionButton?: ReactNode
}

export default function EscuelaShell({
  children,
  profileName,
  profileEmail,
  institucionNombre,
  ticketsAbiertos = 0,
  reportesCount = 0,
  reportesRechazados = 0,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Buscar folio, reporte...',
  actionButton,
}: EscuelaShellProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  async function cerrarSesion() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const iniciales = (profileName || profileEmail || 'ES')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const isActivo = (href: string, exact = false) => {
    if (exact) return pathname === href
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const linkClass = (activo: boolean) =>
    `flex items-center justify-between px-3 py-2 rounded-xl font-medium transition-all ${
      activo
        ? 'bg-blue-50/70 text-[#0066cc] font-semibold border border-[#0066cc]/20 border-l-3 border-l-[#0066cc]'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
    }`

  return (
    <div className="min-h-screen font-sans text-slate-800 bg-[#f8fafc] antialiased flex selection:bg-sky-100 selection:text-sky-900">
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      <aside
        className={`flex flex-col justify-between h-screen w-64 fixed left-0 top-0 z-50 bg-white border-r border-slate-200 select-none text-slate-600 transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col overflow-y-auto">
          <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100 bg-white">
            <Link href="/escuela" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/80 p-1 flex items-center justify-center shadow-xs flex-shrink-0 overflow-hidden">
                <img
                  src="/logo_gpon.png"
                  alt="GPON Telecom"
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    const target = e.currentTarget
                    target.style.display = 'none'
                    if (target.nextElementSibling) {
                      (target.nextElementSibling as HTMLElement).style.display = 'flex'
                    }
                  }}
                />
                <div className="hidden w-full h-full rounded-lg bg-[#2563EB] items-center justify-center text-white font-bold text-xs">
                  G
                </div>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                  GPON Telecom
                </span>
                <span className="text-[10px] text-slate-500 font-medium tracking-wide">
                  Portal Escolar
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Cerrar menú"
            >
              <FontAwesomeIcon icon={faTimes} />
            </button>
          </div>

          <nav className="flex flex-col gap-5 px-3.5 py-4 text-xs">
            <div className="flex flex-col gap-1">
              <span className="px-2.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                General
              </span>
              <Link
                href="/escuela"
                onClick={() => setMobileMenuOpen(false)}
                className={linkClass(isActivo('/escuela', true))}
              >
                <span className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                    />
                  </svg>
                  Panel del Plantel
                </span>
              </Link>
            </div>

            <div className="flex flex-col gap-1">
              <span className="px-2.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Servicios y Soporte
              </span>
              <Link
                href="/escuela/reportar"
                onClick={() => setMobileMenuOpen(false)}
                className={linkClass(isActivo('/escuela/reportar'))}
              >
                <span className="flex items-center gap-2.5">
                  <FontAwesomeIcon icon={faExclamationTriangle} className="w-4 h-4 text-amber-500" />
                  Reportar Falla
                </span>
              </Link>

              <Link
                href="/escuela/tickets"
                onClick={() => setMobileMenuOpen(false)}
                className={linkClass(isActivo('/escuela/tickets'))}
              >
                <span className="flex items-center gap-2.5">
                  <FontAwesomeIcon icon={faClipboardList} className="w-4 h-4 text-slate-400" />
                  Mis Tickets
                </span>
                {ticketsAbiertos > 0 && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                    {ticketsAbiertos}
                  </span>
                )}
              </Link>

              <Link
                href="/escuela/acceso-tecnico"
                onClick={() => setMobileMenuOpen(false)}
                className={linkClass(isActivo('/escuela/acceso-tecnico'))}
              >
                <span className="flex items-center gap-2.5">
                  <FontAwesomeIcon icon={faQrcode} className="w-4 h-4 text-[#0066cc]" />
                  Acceso Técnico (QR/OTP)
                </span>
              </Link>

              <Link
                href="/escuela/reportes-uso"
                onClick={() => setMobileMenuOpen(false)}
                className={linkClass(isActivo('/escuela/reportes-uso'))}
              >
                <span className="flex items-center gap-2.5">
                  <FontAwesomeIcon icon={faFileAlt} className="w-4 h-4 text-[#0066cc]" />
                  Reportes Semestrales
                </span>
                {reportesRechazados > 0 ? (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                    {reportesRechazados} !
                  </span>
                ) : reportesCount > 0 ? (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                    {reportesCount}
                  </span>
                ) : null}
              </Link>
            </div>
          </nav>
        </div>

        <div className="p-4 border-t border-slate-100 bg-white flex flex-col gap-2.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-blue-50 border border-[#0066cc]/25 text-[#0066cc] font-bold text-xs flex items-center justify-center flex-shrink-0">
              {iniciales}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-slate-900 truncate leading-tight">
                {profileName || 'Escuela'}
              </span>
              <span className="text-[11px] text-slate-500 font-normal truncate">
                {institucionNombre || 'Sin institución'}
              </span>
            </div>
          </div>
          <Link
            href="/escuela/cuenta"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-xl text-xs font-medium text-[#0066cc] hover:bg-blue-50/70 border border-[#0066cc]/25 transition-all"
          >
            <FontAwesomeIcon icon={faLock} className="w-3.5 h-3.5" />
            Mi cuenta y contraseña
          </Link>
          <button
            type="button"
            onClick={cerrarSesion}
            className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200 transition-all cursor-pointer"
          >
            <FontAwesomeIcon icon={faSignOutAlt} className="w-3.5 h-3.5 text-slate-400" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen w-full min-w-0">
        <header className="min-h-16 h-auto px-3 sm:px-6 lg:px-8 py-2 sm:py-0 sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/70 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              title="Abrir menú"
            >
              <FontAwesomeIcon icon={faBars} className="text-base" />
            </button>

            {onSearchChange ? (
              <div className="relative w-full">
                <input
                  type="search"
                  value={searchValue || ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full pl-3.5 pr-9 py-2 bg-slate-50/80 border border-slate-200/80 border-b-[1.5px] border-b-slate-300/80 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0066cc] focus:border-b-[#0066cc] focus:ring-3 focus:ring-[#0066cc]/10 transition-all"
                />
                {searchValue ? (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                    aria-label="Limpiar búsqueda"
                  >
                    <FontAwesomeIcon icon={faTimes} />
                  </button>
                ) : (
                  <FontAwesomeIcon
                    icon={faSearch}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-[11px] pointer-events-none"
                  />
                )}
              </div>
            ) : (
              <span className="text-xs font-semibold text-slate-600 truncate hidden sm:inline">
                {institucionNombre || 'Portal Escolar GPON'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {actionButton}
            <div className="h-5 w-px bg-slate-200 mx-0.5 sm:mx-1 hidden xs:block"></div>
            <Link
              href="/escuela/cuenta"
              className="flex items-center gap-2.5 pl-0.5 sm:pl-1 py-1 pr-2 rounded-xl hover:bg-slate-50 transition-colors"
              title="Mi cuenta y contraseña"
            >
              <div className="w-8 h-8 rounded-full bg-blue-50 border border-[#0066cc]/25 flex items-center justify-center font-semibold text-xs text-[#0066cc] flex-shrink-0">
                {iniciales}
              </div>
              <div className="hidden md:flex flex-col text-left">
                <span className="text-xs font-semibold text-slate-900 leading-tight">
                  {profileName || 'Escuela'}
                </span>
                <span className="text-[10px] text-slate-500 font-medium truncate max-w-[150px]">
                  {institucionNombre || 'Sin institución'}
                </span>
              </div>
            </Link>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6 flex-1">
          {children}
        </main>

        <footer className="mt-auto border-t border-slate-200/70 bg-white px-4 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">GPON Telecom S.A. de C.V.</span>
            <span>•</span>
            <span>Portal de Conectividad Escolar</span>
          </div>
          <div className="font-mono text-[11px] mt-1 sm:mt-0">Soporte 24/7: 800-4766-NOC</div>
        </footer>
      </div>
    </div>
  )
}
