'use client'

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faCheckCircle,
  faExclamationTriangle,
  faInfoCircle,
  faTimes,
  faXmarkCircle,
} from '@fortawesome/free-solid-svg-icons'

export type SystemAlertVariant = 'info' | 'success' | 'warning' | 'error'

export type ConfirmOptions = {
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: 'danger' | 'warning' | 'primary'
}

type ToastItem = {
  id: number
  title: string
  message: string
  variant: SystemAlertVariant
}

type SystemAlertContextValue = {
  showAlert: (message: string, variant?: SystemAlertVariant, title?: string) => void
  confirmar: (options: ConfirmOptions | string) => Promise<boolean>
}

const SystemAlertContext = createContext<SystemAlertContextValue | null>(null)

const DEFAULT_TITLES: Record<SystemAlertVariant, string> = {
  info: 'Aviso del sistema',
  success: 'Acción completada',
  warning: 'Atención',
  error: 'No se pudo completar',
}

const VARIANT_STYLES: Record<
  SystemAlertVariant,
  { card: string; iconBox: string; icon: typeof faInfoCircle }
> = {
  info: {
    card: 'border-[#0066cc]/40 bg-white dark:bg-slate-900 border-l-3 border-l-[#0066cc]',
    iconBox: 'bg-blue-50/70 dark:bg-blue-950/50 border-[#0066cc]/25 text-[#0066cc] dark:text-blue-400',
    icon: faInfoCircle,
  },
  success: {
    card: 'border-emerald-300 dark:border-emerald-700/80 bg-white dark:bg-slate-900 border-l-3 border-l-emerald-500',
    iconBox: 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400',
    icon: faCheckCircle,
  },
  warning: {
    card: 'border-amber-300 dark:border-amber-700/80 bg-white dark:bg-slate-900 border-l-3 border-l-amber-500',
    iconBox: 'bg-amber-50/80 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400',
    icon: faExclamationTriangle,
  },
  error: {
    card: 'border-rose-300 dark:border-rose-700/80 bg-white dark:bg-slate-900 border-l-3 border-l-rose-500',
    iconBox: 'bg-rose-50/80 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400',
    icon: faXmarkCircle,
  },
}

export function AlertProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions
    resolve: (value: boolean) => void
  } | null>(null)

  const nextIdRef = useRef(1)

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showAlert = useCallback(
    (message: string, variant: SystemAlertVariant = 'error', title?: string) => {
      const id = nextIdRef.current++
      const cleanMessage = String(message || '').trim()
      const inferredVariant: SystemAlertVariant =
        variant === 'error' && /^error:/i.test(cleanMessage)
          ? 'error'
          : variant

      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          title: title || DEFAULT_TITLES[inferredVariant],
          message: cleanMessage.replace(/^error:\s*/i, ''),
          variant: inferredVariant,
        },
      ])

      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, 5000)
    },
    []
  )

  const confirmar = useCallback((optionsOrMsg: ConfirmOptions | string): Promise<boolean> => {
    const options: ConfirmOptions =
      typeof optionsOrMsg === 'string'
        ? { message: optionsOrMsg }
        : optionsOrMsg

    return new Promise<boolean>((resolve) => {
      setConfirmState({ options, resolve })
    })
  }, [])

  const resolverConfirm = useCallback(
    (accepted: boolean) => {
      if (!confirmState) return
      confirmState.resolve(accepted)
      setConfirmState(null)
    },
    [confirmState]
  )

  useEffect(() => {
    if (!confirmState) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') resolverConfirm(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [confirmState, resolverConfirm])

  const confirmVariant = confirmState?.options.variant || 'danger'

  return (
    <SystemAlertContext.Provider value={{ showAlert, confirmar }}>
      {children}

      {/* Pila de notificaciones del sistema GPON */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-4 right-4 z-[3500] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
        >
          {toasts.map((toast) => {
            const style = VARIANT_STYLES[toast.variant]
            return (
              <div
                key={toast.id}
                role="alert"
                className={`pointer-events-auto rounded-2xl border p-3.5 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.22)] flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-150 ${style.card}`}
              >
                <div
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${style.iconBox}`}
                >
                  <FontAwesomeIcon icon={style.icon} className="text-xs" />
                </div>
                <div className="flex-1 min-w-0 pt-0.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                    {toast.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed break-words">
                    {toast.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  aria-label="Cerrar notificación"
                >
                  <FontAwesomeIcon icon={faTimes} className="text-[11px]" />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal de confirmación unificado del sistema */}
      {confirmState && (
        <div
          className="gpon-modal-overlay z-[3600]"
          onClick={() => resolverConfirm(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="gpon-modal-card max-w-md animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gpon-modal-header">
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                    confirmVariant === 'danger'
                      ? 'bg-rose-50/80 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                      : confirmVariant === 'warning'
                      ? 'bg-amber-50/80 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400'
                      : 'bg-blue-50/80 dark:bg-blue-950/50 border-[#0066cc]/25 text-[#0066cc] dark:text-blue-400'
                  }`}
                >
                  <FontAwesomeIcon icon={faExclamationTriangle} className="text-sm" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                    {confirmState.options.title || 'Confirmar acción'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Validación del sistema GPON Telecom
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => resolverConfirm(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                aria-label="Cancelar"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>

            <div className="p-5 space-y-5">
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {confirmState.options.message}
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => resolverConfirm(false)}
                  className="gpon-btn-secondary"
                >
                  {confirmState.options.cancelText || 'Cancelar'}
                </button>
                <button
                  type="button"
                  onClick={() => resolverConfirm(true)}
                  className={
                    confirmVariant === 'danger'
                      ? 'gpon-btn-outline-danger'
                      : confirmVariant === 'warning'
                      ? 'gpon-btn-outline-amber'
                      : 'gpon-btn-outline-blue'
                  }
                >
                  {confirmState.options.confirmText || 'Confirmar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </SystemAlertContext.Provider>
  )
}

export function useSystemAlert(): SystemAlertContextValue {
  const ctx = useContext(SystemAlertContext)
  if (!ctx) {
    throw new Error('useSystemAlert debe usarse dentro de AlertProvider')
  }
  return ctx
}
