'use client'

import { useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import EscuelaShell from '@/components/escuela/EscuelaShell'
import { useEscuelaContext } from '@/lib/useEscuelaContext'
import { useSystemAlert } from '@/components/ui/AlertProvider'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import { faArrowLeft, faCheck, faEye, faEyeSlash, faLock, faUser } from '@fortawesome/free-solid-svg-icons'

export default function EscuelaCuentaPage() {
  const { showAlert } = useSystemAlert()
  const { loading, profile, institucion, ticketsAbiertos, reportesUso, reportesRechazados } =
    useEscuelaContext()

  const [password, setPassword] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [ver, setVer] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('La contraseña nueva debe tener al menos 8 caracteres.')
      return
    }
    if (password !== confirmar) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setGuardando(true)
    try {
      const { error: err } = await supabase.auth.updateUser({ password })
      if (err) throw err
      showAlert('Tu contraseña se actualizó correctamente.', 'success', 'Contraseña actualizada')
      setPassword('')
      setConfirmar('')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar la contraseña.')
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
        <Link href="/escuela" className="gpon-btn-secondary">
          <FontAwesomeIcon icon={faArrowLeft} className="text-xs" />
          <span>Panel del Plantel</span>
        </Link>
      }
    >
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-6">
        <div className="flex flex-col gap-1 pb-3 border-b border-slate-200/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-[#0066cc]/20 text-[#0066cc] flex items-center justify-center shrink-0">
              <FontAwesomeIcon icon={faLock} className="text-sm" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Mi Cuenta y Seguridad
              </h1>
              <p className="text-xs text-slate-500">
                Consulta los datos de tu sesión y actualiza tu contraseña de acceso.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <FontAwesomeIcon icon={faUser} className="text-[#0066cc]" />
            Información de la Cuenta
          </h2>
          <div className="gpon-section text-xs space-y-2.5">
            <div>
              <span className="text-[10px] uppercase text-slate-400 block">Nombre / Enlace</span>
              <span className="font-semibold text-slate-900">{profile?.full_name || 'Sin especificar'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-slate-400 block">Correo de acceso</span>
              <span className="font-mono text-slate-800">{profile?.email}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-slate-400 block">Plantel vinculado</span>
              <span className="font-semibold text-slate-900">{institucion?.nombre || 'Sin institución'}</span>
              {institucion?.cct && (
                <span className="block font-mono text-[11px] text-[#0066cc] mt-0.5">
                  CCT: {institucion.cct}
                </span>
              )}
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
          <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
            <FontAwesomeIcon icon={faLock} className="text-[#0066cc]" />
            Cambiar Contraseña
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="gpon-alert-error">{error}</div>}
            <div>
              <label className="gpon-label">Nueva contraseña (mínimo 8 caracteres)</label>
              <div className="relative">
                <input
                  type={ver ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="gpon-input pr-10 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setVer((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <FontAwesomeIcon icon={ver ? faEyeSlash : faEye} className="text-xs" />
                </button>
              </div>
            </div>
            <div>
              <label className="gpon-label">Confirmar nueva contraseña</label>
              <input
                type={ver ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
                placeholder="••••••••"
                className="gpon-input font-mono"
              />
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button type="submit" disabled={guardando} className="gpon-btn-primary">
                <FontAwesomeIcon icon={faCheck} className="text-xs" />
                {guardando ? 'Guardando...' : 'Actualizar contraseña'}
              </button>
            </div>
          </form>
        </section>
        </div>
      </div>
    </EscuelaShell>
  )
}
