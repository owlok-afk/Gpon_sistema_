import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-900 flex items-center justify-center p-6">
      <div className="gpon-modal-card max-w-md p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-blue-50/70 dark:bg-blue-950/50 border border-[#0066cc]/20 text-[#0066cc] dark:text-blue-400 flex items-center justify-center mx-auto font-mono font-bold text-lg">
          404
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Página no encontrada
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            La ruta que intentas abrir no existe o fue movida dentro del sistema GPON Telecom.
          </p>
        </div>
        <div className="pt-2">
          <Link href="/login" className="gpon-btn-primary">
            Volver al inicio
          </Link>
        </div>
      </div>
    </div>
  )
}
