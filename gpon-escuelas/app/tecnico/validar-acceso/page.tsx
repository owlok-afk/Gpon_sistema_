'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import AdminSidebar, { AdminProfileUser } from '@/components/admin/AdminSidebar'
import AdminHeader from '@/components/admin/AdminHeader'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faArrowLeft,
  faArrowRight,
  faBuilding,
  faCheckCircle,
  faKey,
  faMapMarkerAlt,
  faQrcode,
  faShieldHalved,
  faSpinner,
} from '@fortawesome/free-solid-svg-icons'

type ResultadoValidacion = {
  mensaje?: string
  institucion?: { nombre?: string; cct?: string | null; domicilio?: string | null }
  ticket?: { id?: number; folio?: string | null }
}

function ValidarAccesoTecnicoContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const codigoInicial = (searchParams.get('codigo') || '').replace(/\D/g, '').slice(0, 6)

  const [profile, setProfile] = useState<AdminProfileUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [codigo, setCodigo] = useState(codigoInicial)
  const [validando, setValidando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [exito, setExito] = useState<ResultadoValidacion | null>(null)

  useEffect(() => {
    async function cargarPerfil() {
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
        if (!prof || !['tecnico', 'admin'].includes(prof.role)) {
          router.push('/login')
          return
        }
        setProfile(prof as AdminProfileUser)
      } finally {
        setLoading(false)
      }
    }
    cargarPerfil()
  }, [router])

  async function handleValidar() {
    if (!codigo || codigo.length < 6) {
      setError('Por favor ingresa el código completo de 6 dígitos.')
      return
    }
    setValidando(true)
    setError(null)
    try {
      const res = await fetch('/api/acceso-tecnico/validar', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
        body: JSON.stringify({ codigo }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Código inválido o expirado.')
      setExito(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al validar el código.')
    } finally {
      setValidando(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f8fafc] dark:bg-slate-900">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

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
            <Link href="/tecnico" className="gpon-btn-secondary">
              <FontAwesomeIcon icon={faArrowLeft} className="text-xs" />
              <span>Volver al panel</span>
            </Link>
          }
        />

        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6 flex-1">
          <div className="w-full max-w-4xl mx-auto flex flex-col gap-6">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <FontAwesomeIcon icon={faQrcode} className="text-sm" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Validar Pase de Acceso al Plantel
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registra tu llegada en sitio ingresando el código de 6 dígitos generado por la escuela.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
            <div className="md:col-span-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-6 shadow-sm">
              {exito ? (
                <div className="flex flex-col items-center text-center space-y-4 py-2">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-3xl">
                    <FontAwesomeIcon icon={faCheckCircle} />
                  </div>
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 inline-block mb-1">
                      Acceso Autorizado
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      ¡Bienvenido al Plantel Escolar!
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {exito.mensaje || 'La dirección escolar autorizó tu ingreso y el folio pasó a En sitio.'}
                    </p>
                  </div>

                  <div className="w-full bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-left space-y-2 text-xs">
                    <div className="flex items-start gap-2">
                      <FontAwesomeIcon icon={faBuilding} className="text-[#0066cc] mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white block">
                          {exito.institucion?.nombre || 'Escuela'}
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          CCT: {exito.institucion?.cct || 'S/N'}
                        </span>
                      </div>
                    </div>
                    {exito.institucion?.domicilio && (
                      <div className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        <FontAwesomeIcon icon={faMapMarkerAlt} className="text-slate-400 mt-0.5" />
                        <span>{exito.institucion.domicilio}</span>
                      </div>
                    )}
                    {exito.ticket && (
                      <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#0066cc] font-mono">
                          Folio: {exito.ticket.folio}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                          En Sitio
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5 w-full pt-2">
                    {exito.ticket?.id && (
                      <Link href={`/tecnico/tickets/${exito.ticket.id}`} className="gpon-btn-primary">
                        Ir a actualizar folio {exito.ticket.folio}
                        <FontAwesomeIcon icon={faArrowRight} className="text-xs" />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setExito(null)
                        setCodigo('')
                      }}
                      className="gpon-btn-secondary"
                    >
                      Validar otro código
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <FontAwesomeIcon icon={faShieldHalved} className="text-[#0066cc]" />
                      Ingresa el código de 6 dígitos
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Solicita el código PIN al personal de la escuela o escanea directamente el QR con tu celular.
                    </p>
                  </div>

                  {error && <div className="gpon-alert-error">{error}</div>}

                  <div className="flex flex-col items-center py-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      autoFocus
                      placeholder="000000"
                      value={codigo}
                      onChange={(e) => {
                        setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))
                        if (error) setError(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && codigo.length === 6 && !validando) {
                          e.preventDefault()
                          handleValidar()
                        }
                      }}
                      className="w-full max-w-[280px] py-3.5 text-center text-3xl font-black font-mono tracking-[0.35em] bg-blue-50/50 dark:bg-slate-900 border-2 border-[#0066cc] rounded-2xl text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-blue-500/20"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-700">
                    <Link href="/tecnico" className="gpon-btn-secondary">
                      Cancelar
                    </Link>
                    <button
                      type="button"
                      onClick={handleValidar}
                      disabled={validando || codigo.length < 6}
                      className="gpon-btn-primary"
                    >
                      {validando ? (
                        <>
                          <FontAwesomeIcon icon={faSpinner} className="animate-spin text-xs" />
                          Validando...
                        </>
                      ) : (
                        <>
                          <FontAwesomeIcon icon={faKey} className="text-xs" />
                          Validar Acceso
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="md:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-5 shadow-sm h-fit space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                ¿Cómo funciona?
              </h3>
              <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#0066cc] dark:text-blue-300 border border-blue-200 font-bold text-[10px] flex items-center justify-center shrink-0">1</span>
                  <span>La escuela abre <strong>Acceso Técnico (QR/OTP)</strong> en su portal al recibirte.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#0066cc] dark:text-blue-300 border border-blue-200 font-bold text-[10px] flex items-center justify-center shrink-0">2</span>
                  <span>Captura aquí los 6 dígitos o escanea el QR con la cámara de tu teléfono.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#0066cc] dark:text-blue-300 border border-blue-200 font-bold text-[10px] flex items-center justify-center shrink-0">3</span>
                  <span>El ticket vinculado pasa automáticamente a <strong>En sitio</strong> con registro de tu hora de ingreso.</span>
                </li>
              </ol>
            </div>
          </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default function TecnicoValidarAccesoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen bg-[#f8fafc] dark:bg-slate-900">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ValidarAccesoTecnicoContent />
    </Suspense>
  )
}
