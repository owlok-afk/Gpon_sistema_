'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

type Tab = 'login' | 'solicitud'

export default function LoginPage() {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('login')
  const [loading, setLoading] = useState(false)
  const [verPassword, setVerPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [mostrarAyuda, setMostrarAyuda] = useState(false)

  // Login
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // Solicitud — datos principales
  const [solNombre, setSolNombre] = useState('')
  const [solCCT, setSolCCT] = useState('')
  const [solCorreo, setSolCorreo] = useState('')
  const [solDirector, setSolDirector] = useState('')
  const [solTelefono, setSolTelefono] = useState('')
  const [solDomicilio, setSolDomicilio] = useState('')
  const [solReferencias, setSolReferencias] = useState('')
  const [omitirUbicacion, setOmitirUbicacion] = useState(false)
  const [solMatricula, setSolMatricula] = useState('')
  const [solAñoEjecucion, setSolAñoEjecucion] = useState('2026')
  const [solPresidente, setSolPresidente] = useState('')
  const [solTelefonoAsoc, setSolTelefonoAsoc] = useState('')
  const [solCiclo, setSolCiclo] = useState('')
  const [solZona, setSolZona] = useState('')
  const [solTurno, setSolTurno] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('error') === 'cuenta_desactivada') {
      queueMicrotask(() => {
        setError('Tu cuenta ha sido desactivada. Contacta al administrador.')
      })
    }
  }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Ingresa tu correo electrónico y contraseña.')
      return
    }
    setLoading(true)
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) throw error

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, activo')
        .eq('id', data.user.id)
        .single()

      if (profile?.activo === false) {
        await supabase.auth.signOut()
        throw new Error('Tu cuenta ha sido desactivada. Contacta al administrador.')
      }

      const role = profile?.role
      if (role === 'admin') {
        router.push('/admin')
      } else if (role === 'tecnico') {
        router.push('/tecnico')
      } else {
        router.push('/escuela')
      }
      router.refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión')
    } finally {
      setLoading(false)
    }
  }

  async function handleSolicitud(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setOk(null)

    if (!solNombre.trim() || !solCCT.trim() || !solCorreo.trim()) {
      setError('Nombre, CCT y correo son obligatorios.')
      return
    }

    if (!omitirUbicacion && !solDomicilio.trim()) {
      setError('Ingresa el domicilio/ubicación de tu plantel o marca la opción de omitirlo por ahora.')
      return
    }

    const domicilioFinal = omitirUbicacion
      ? solReferencias.trim()
        ? `Ubicación pendiente (${solReferencias.trim()})`
        : null
      : [solDomicilio.trim(), solReferencias.trim()].filter(Boolean).join(' · Ref/Maps: ') || null

    setLoading(true)
    try {
      const res = await fetch('/api/solicitud', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre_institucion: solNombre,
          cct: solCCT,
          correo: solCorreo,
          director: solDirector || null,
          telefono: solTelefono || null,
          domicilio: domicilioFinal,
          matricula: solMatricula ? parseInt(solMatricula) : null,
          año_ejecucion: solAñoEjecucion ? parseInt(solAñoEjecucion) : null,
          presidente_asociacion: solPresidente || null,
          telefono_asociacion: solTelefonoAsoc || null,
          ciclo_escolar: solCiclo || null,
          zona_escolar: solZona || null,
          turno: solTurno || null,
        }),
      })

      const json = await res.json()

      if (!res.ok) {
        throw new Error(json.error || 'Error al enviar la solicitud')
      }

      setOk(
        'Solicitud enviada correctamente. Recibirás un correo cuando sea revisada y aprobada.'
      )

      // Limpiar formulario
      setSolNombre('')
      setSolCCT('')
      setSolCorreo('')
      setSolDirector('')
      setSolTelefono('')
      setSolDomicilio('')
      setSolReferencias('')
      setOmitirUbicacion(false)
      setSolMatricula('')
      setSolAñoEjecucion('2026')
      setSolPresidente('')
      setSolTelefonoAsoc('')
      setSolCiclo('')
      setSolZona('')
      setSolTurno('')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al enviar la solicitud')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <style>{`
        .bg-gradient-custom {
          background: linear-gradient(135deg, #04123b 0%, #08296c 40%, #0b3d9c 100%);
        }
        .wave-line-1 {
          position: absolute;
          width: 1400px; height: 1400px;
          border-radius: 46%;
          border: 1px solid rgba(255,255,255,0.05);
          top: -300px; left: -500px;
          pointer-events: none;
        }
        .wave-line-2 {
          position: absolute;
          width: 1600px; height: 1600px;
          border-radius: 44%;
          border: 1px solid rgba(255,255,255,0.07);
          top: -450px; left: -400px;
          pointer-events: none;
        }
        .wave-glow {
          position: absolute;
          width: 600px; height: 600px;
          background: radial-gradient(circle, rgba(29,93,218,0.25) 0%, rgba(3,22,76,0) 70%);
          top: 20%; left: -10%;
          pointer-events: none;
        }
      `}</style>

      <div className="font-sans antialiased text-slate-800 bg-gradient-custom min-h-[100dvh] relative overflow-x-hidden select-none flex flex-col justify-center">
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="wave-line-1"></div>
          <div className="wave-line-2"></div>
          <div className="wave-glow"></div>
        </div>

        <main className="w-full flex items-center justify-center p-4 sm:p-6 lg:p-8 relative z-10">
          <div className="w-full max-w-[1240px] flex flex-col lg:flex-row items-center lg:items-center justify-between gap-6 lg:gap-10">

            {/* LEFT */}
            <section className="flex-1 flex flex-col justify-center text-white py-2">
              <div>
                {/* Logo institucional */}
                <div className="flex items-center gap-3 mb-4 lg:mb-5">
                  <div className="w-12 h-12 rounded-xl bg-white p-1.5 shadow-md flex items-center justify-center shrink-0 border border-white/20">
                    <img
                      src="/logo_gpon.png"
                      alt="GPON Telecom"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xl font-bold tracking-tight text-white leading-tight">
                      GPON Telecom
                    </span>
                    <span className="text-xs text-blue-200 font-medium tracking-wider">
                      S.A. DE C.V. · Conectividad Escolar
                    </span>
                  </div>
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold leading-[1.2] tracking-tight max-w-xl mb-3 lg:mb-4">
                  Sistema de Gestión de Servicios de Internet
                </h1>
                <p className="text-blue-100 text-sm sm:text-base leading-relaxed max-w-lg mb-5 opacity-90 font-normal">
                  Plataforma centralizada para la administracion y seguimiento de conectividad en instituciones educativas del Estado de Mexico.
                </p>

                <ul className="space-y-2.5 mb-6">
                  {[
                    'Gestion de instituciones educativas',
                    'Seguimiento de incidencias en tiempo real',
                    'Solicitudes de nuevas conexiones',
                    'Reportes y estadisticas del servicio',
                  ].map((t) => (
                    <li key={t} className="flex items-center space-x-3 text-sm sm:text-base font-normal text-white">
                      <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-700/60 border border-blue-400/40 text-blue-200 shrink-0 shadow-sm">
                        <svg className="w-3.5 h-3.5 stroke-current" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" viewBox="0 0 24 24">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="w-full max-w-lg h-[1px] bg-blue-400/25 mb-5"></div>

              <div className="grid grid-cols-3 max-w-lg gap-4">
                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">248</div>
                  <div className="text-xs sm:text-sm text-blue-200/80 mt-1 font-normal">Instituciones</div>
                </div>
                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">6</div>
                  <div className="text-xs sm:text-sm text-blue-200/80 mt-1 font-normal">Municipios</div>
                </div>
                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">231</div>
                  <div className="text-xs sm:text-sm text-blue-200/80 mt-1 font-normal">Servicios activos</div>
                </div>
              </div>
            </section>

            {/* RIGHT */}
            <section className="w-full lg:w-[500px] shrink-0">
              <div className="bg-white rounded-[22px] shadow-2xl overflow-hidden flex flex-col border border-white/20">

                {/* Tabs */}
                <div className="p-2 bg-slate-50 border-b border-slate-100" role="tablist">
                  <div className="grid grid-cols-2 bg-slate-200/60 p-1 rounded-xl gap-1">
                    <button
                      aria-selected={tab === 'login'}
                      role="tab"
                      type="button"
                      onClick={() => { setTab('login'); setError(null); setOk(null) }}
                      className={`py-2 text-center text-xs sm:text-sm rounded-lg transition-all cursor-pointer focus:outline-none ${
                        tab === 'login'
                          ? 'bg-white font-bold text-[#0066cc] shadow-xs'
                          : 'font-medium text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Iniciar sesión
                    </button>
                    <button
                      aria-selected={tab === 'solicitud'}
                      role="tab"
                      type="button"
                      onClick={() => { setTab('solicitud'); setError(null); setOk(null) }}
                      className={`py-2 text-center text-xs sm:text-sm rounded-lg transition-all cursor-pointer focus:outline-none ${
                        tab === 'solicitud'
                          ? 'bg-white font-bold text-[#0066cc] shadow-xs'
                          : 'font-medium text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Registro de institución
                    </button>
                  </div>
                </div>

                {/* Form Area */}
                <div className="px-6 sm:px-9 py-6 sm:py-7">
                  {tab === 'login' ? (
                    <>
                      <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight mb-1.5">
                        Bienvenido
                      </h2>
                      <p className="text-slate-500 text-xs sm:text-sm mb-6">
                        Ingresa tus credenciales para acceder a la plataforma GPON.
                      </p>

                      {error && (
                        <div className="mb-4 gpon-alert-error">
                          {error}
                        </div>
                      )}

                      <form onSubmit={handleLogin} noValidate className="space-y-4">
                        <div>
                          <label className="gpon-label" htmlFor="email">
                            Correo electrónico
                          </label>
                          <input
                            id="email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="usuario@gpon.mx"
                            className="gpon-input"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-semibold text-slate-700" htmlFor="password">
                              Contraseña
                            </label>
                            <Link href="/recuperar-password" className="text-xs font-semibold text-[#0066cc] hover:text-blue-700 transition-colors">
                              ¿Olvidaste tu contraseña?
                            </Link>
                          </div>
                          <div className="relative">
                            <input
                              id="password"
                              type={verPassword ? 'text' : 'password'}
                              required
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="••••••••"
                              className="gpon-input pr-10 font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => setVerPassword((v) => !v)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                              aria-label="Mostrar u ocultar contraseña"
                            >
                              {verPassword ? (
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                                </svg>
                              ) : (
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="pt-2">
                          <button
                            type="submit"
                            disabled={loading}
                            className="gpon-btn-primary w-full py-3 text-sm"
                          >
                            {loading ? 'Ingresando...' : 'Acceder al sistema'}
                          </button>
                        </div>
                      </form>
                    </>
                  ) : (
                    <>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-1">
                        Solicita tu acceso
                      </h2>
                      <p className="text-slate-500 text-xs sm:text-sm mb-4">
                        Registra tu plantel para recibir credenciales de acceso por correo una vez validado.
                      </p>

                      {error && (
                        <div className="mb-3 gpon-alert-error">
                          {error}
                        </div>
                      )}
                      {ok && (
                        <div className="mb-3 p-3 rounded-xl text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200">
                          {ok}
                        </div>
                      )}

                      <form onSubmit={handleSolicitud} noValidate className="space-y-4 max-h-[54vh] overflow-y-auto pr-1.5">
                        <div className="gpon-section">
                          <div className="gpon-section-title">1. Datos del plantel</div>
                          <div>
                            <label className="gpon-label">
                              Nombre de la institución <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={solNombre}
                              onChange={(e) => setSolNombre(e.target.value)}
                              placeholder="Escuela Primaria Benito Juárez"
                              className="gpon-input"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="gpon-label">
                                Clave CCT <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={solCCT}
                                onChange={(e) => setSolCCT(e.target.value.toUpperCase())}
                                placeholder="15DST0182J"
                                className="gpon-input font-mono uppercase"
                              />
                            </div>
                            <div>
                              <label className="gpon-label">Turno</label>
                              <select
                                value={solTurno}
                                onChange={(e) => setSolTurno(e.target.value)}
                                className="gpon-input"
                              >
                                <option value="">— Selecciona —</option>
                                <option value="MATUTINO">Matutino</option>
                                <option value="VESPERTINO">Vespertino</option>
                                <option value="NOCTURNO">Nocturno</option>
                                <option value="MIXTO">Mixto</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="gpon-label">
                              Correo electrónico (aquí recibirás tus credenciales) <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="email"
                              required
                              value={solCorreo}
                              onChange={(e) => setSolCorreo(e.target.value)}
                              placeholder="escuela@edomex.gob.mx"
                              className="gpon-input"
                            />
                          </div>
                        </div>

                        <div className="gpon-section">
                          <div className="gpon-section-title">2. Ubicación y contacto</div>
                          <div className="p-3 rounded-xl border border-amber-300/80 bg-amber-50/55 text-[11px] text-amber-900 leading-relaxed">
                            <strong>Importante para visitas técnicas:</strong> proporciona tu domicilio completo para que nuestro equipo pueda ubicar tu plantel y acudir si reportas una falla. Puedes omitirlo temporalmente si no cuentas con el dato exacto, aunque sin ubicación la visita en sitio podría demorar.
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="gpon-label">Director(a)</label>
                              <input
                                type="text"
                                value={solDirector}
                                onChange={(e) => setSolDirector(e.target.value)}
                                placeholder="Nombre completo"
                                className="gpon-input"
                              />
                            </div>
                            <div>
                              <label className="gpon-label">Teléfono</label>
                              <input
                                type="tel"
                                value={solTelefono}
                                onChange={(e) => setSolTelefono(e.target.value)}
                                placeholder="7121234567"
                                className="gpon-input font-mono"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="gpon-label">
                              Ubicación / Domicilio completo {!omitirUbicacion && <span className="text-rose-500">*</span>}
                            </label>
                            <input
                              type="text"
                              required={!omitirUbicacion}
                              disabled={omitirUbicacion}
                              value={solDomicilio}
                              onChange={(e) => setSolDomicilio(e.target.value)}
                              placeholder="Calle, número, comunidad/localidad, municipio"
                              className="gpon-input disabled:opacity-50"
                            />
                          </div>

                          <div>
                            <label className="gpon-label">
                              Referencias o enlace de Google Maps (Opcional)
                            </label>
                            <input
                              type="text"
                              value={solReferencias}
                              onChange={(e) => setSolReferencias(e.target.value)}
                              placeholder="Ej: Frente a la plaza cívica o https://maps.app.goo.gl/..."
                              className="gpon-input"
                            />
                          </div>

                          <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer select-none pt-0.5">
                            <input
                              type="checkbox"
                              checked={omitirUbicacion}
                              onChange={(e) => setOmitirUbicacion(e.target.checked)}
                              className="mt-0.5 rounded border-slate-300 text-[#0066cc] focus:ring-[#0066cc]"
                            />
                            <span>
                              Omitir ubicación exacta por ahora (se podrá completar después con el administrador; sin ella el técnico no tendrá punto de referencia).
                            </span>
                          </label>
                        </div>

                        <div className="gpon-section">
                          <div className="gpon-section-title">3. Información adicional (Opcional)</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="gpon-label">Matrícula</label>
                              <input
                                type="number"
                                value={solMatricula}
                                onChange={(e) => setSolMatricula(e.target.value)}
                                placeholder="Ej: 320"
                                className="gpon-input"
                              />
                            </div>
                            <div>
                              <label className="gpon-label">Año de ejecución</label>
                              <input
                                type="number"
                                value={solAñoEjecucion}
                                onChange={(e) => setSolAñoEjecucion(e.target.value)}
                                placeholder="2026"
                                className="gpon-input"
                              />
                            </div>
                            <div>
                              <label className="gpon-label">Presidente de asociación</label>
                              <input
                                type="text"
                                value={solPresidente}
                                onChange={(e) => setSolPresidente(e.target.value)}
                                className="gpon-input"
                              />
                            </div>
                            <div>
                              <label className="gpon-label">Teléfono asociación</label>
                              <input
                                type="tel"
                                value={solTelefonoAsoc}
                                onChange={(e) => setSolTelefonoAsoc(e.target.value)}
                                className="gpon-input font-mono"
                              />
                            </div>
                            <div>
                              <label className="gpon-label">Ciclo escolar</label>
                              <input
                                type="text"
                                value={solCiclo}
                                onChange={(e) => setSolCiclo(e.target.value)}
                                placeholder="2025-2026"
                                className="gpon-input"
                              />
                            </div>
                            <div>
                              <label className="gpon-label">Zona escolar</label>
                              <input
                                type="text"
                                value={solZona}
                                onChange={(e) => setSolZona(e.target.value)}
                                className="gpon-input"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="sticky bottom-0 bg-white pt-3 pb-1 border-t border-slate-100">
                          <button
                            type="submit"
                            disabled={loading}
                            className="gpon-btn-primary w-full py-3 text-sm"
                          >
                            {loading ? 'Enviando solicitud...' : 'Enviar solicitud'}
                          </button>
                        </div>
                      </form>
                    </>
                  )}
                </div>
              </div>
            </section>
          </div>
        </main>

        <aside aria-label="Ayuda" className="fixed bottom-4 right-4 z-30 flex flex-col items-end gap-2">
          {mostrarAyuda && (
            <div className="w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 text-xs text-slate-600 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-900">Soporte GPON Telecom</span>
                <button
                  type="button"
                  onClick={() => setMostrarAyuda(false)}
                  className="text-slate-400 hover:text-slate-600 font-bold px-1"
                  aria-label="Cerrar ayuda"
                >
                  ✕
                </button>
              </div>
              <p className="leading-relaxed">
                ¿Tu institución aún no tiene acceso? Cambia a la pestaña <strong className="text-slate-800">Registro de institución</strong> y envía tu solicitud.
              </p>
              <p className="leading-relaxed">
                Atención NOC 24/7: <strong className="font-mono text-blue-700">800-4766-NOC</strong>
              </p>
            </div>
          )}
          <button
            aria-label="Ayuda y soporte"
            type="button"
            onClick={() => setMostrarAyuda((prev) => !prev)}
            className="w-9 h-9 rounded-full bg-white text-gray-700 shadow-lg border border-gray-100 flex items-center justify-center font-bold text-sm hover:bg-gray-50 transition transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            ?
          </button>
        </aside>
      </div>
    </>
  )
}