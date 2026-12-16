'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '@/lib/supabase'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import {
  faTimes,
  faKey,
  faEye,
  faEyeSlash,
  faCheckCircle,
} from '@fortawesome/free-solid-svg-icons'
import { useSystemAlert } from '@/components/ui/AlertProvider'

type ModalCambiarPasswordProps = {
  email?: string | null
  nombre?: string | null
  rol?: string | null
  onClose: () => void
}

export default function ModalCambiarPassword({
  email,
  nombre,
  rol,
  onClose,
}: ModalCambiarPasswordProps) {
  const { showAlert } = useSystemAlert()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [verPass, setVerPass] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (password.length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres.')
      return
    }

    if (password !== confirm) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setGuardando(true)
    try {
      const { error: errUpd } = await supabase.auth.updateUser({ password })
      if (errUpd) throw errUpd

      showAlert('Tu contraseña ha sido actualizada correctamente.', 'success')
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar la contraseña.')
    } finally {
      setGuardando(false)
    }
  }

  const contenidoModal = (
    <div className="gpon-modal-overlay z-[3500]" onClick={onClose}>
      <div
        className="gpon-modal-card max-w-md animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="gpon-modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <div className="gpon-modal-icon">
              <FontAwesomeIcon icon={faKey} className="text-sm" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Mi Cuenta y Contraseña
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {email || nombre || 'Usuario GPON'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
          <div className="gpon-section">
            <div className="gpon-section-title">Información de sesión</div>
            <div className="grid grid-cols-1 gap-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Nombre:</span>
                <span className="font-semibold text-slate-900 dark:text-white truncate">
                  {nombre || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Correo:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                  {email || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Perfil:</span>
                <span className="capitalize font-semibold text-[#0066cc] dark:text-blue-400">
                  {rol || 'usuario'}
                </span>
              </div>
            </div>
          </div>

          {error && <div className="gpon-alert-error">{error}</div>}

          <div className="gpon-section">
            <div className="gpon-section-title">Actualizar contraseña</div>
            <div>
              <label className="gpon-label" htmlFor="mi-nueva-pass">
                Nueva contraseña
              </label>
              <div className="relative">
                <input
                  id="mi-nueva-pass"
                  type={verPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="gpon-input pr-10 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setVerPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Mostrar contraseña"
                >
                  <FontAwesomeIcon icon={verPass ? faEyeSlash : faEye} className="text-xs" />
                </button>
              </div>
            </div>

            <div>
              <label className="gpon-label" htmlFor="mi-confirm-pass">
                Confirmar nueva contraseña
              </label>
              <input
                id="mi-confirm-pass"
                type={verPass ? 'text' : 'password'}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repite la contraseña"
                className="gpon-input font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={onClose} className="gpon-btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={guardando} className="gpon-btn-primary">
              <FontAwesomeIcon icon={faCheckCircle} className="text-xs" />
              {guardando ? 'Guardando...' : 'Actualizar contraseña'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )

  if (typeof document !== 'undefined') {
    return createPortal(contenidoModal, document.body)
  }

  return contenidoModal
}
