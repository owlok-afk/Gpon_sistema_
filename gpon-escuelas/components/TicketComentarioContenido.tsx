'use client'

import { useState } from 'react'
import { parseCommentContent } from '@/lib/ticketMedia'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import { faTimes } from '@fortawesome/free-solid-svg-icons'

export default function TicketComentarioContenido({ contenido }: { contenido: string }) {
  const { texto, fotos } = parseCommentContent(contenido)
  const [zoomSrc, setZoomSrc] = useState<string | null>(null)

  return (
    <div className="space-y-2">
      {texto && <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{texto}</p>}

      {fotos.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {fotos.map((src, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setZoomSrc(src)}
              className="group relative w-24 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 cursor-pointer"
              title="Ampliar evidencia"
            >
              <img
                src={src}
                alt={`Evidencia ${idx + 1}`}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
            </button>
          ))}
        </div>
      )}

      {zoomSrc && (
        <div
          onClick={() => setZoomSrc(null)}
          className="fixed inset-0 z-[3700] bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-3xl max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
            <img
              src={zoomSrc}
              alt="Evidencia ampliada"
              className="max-w-full max-h-[80vh] rounded-xl shadow-2xl object-contain"
            />
            <button
              type="button"
              onClick={() => setZoomSrc(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-slate-800 border border-slate-200 flex items-center justify-center shadow-lg cursor-pointer"
              aria-label="Cerrar imagen"
            >
              <FontAwesomeIcon icon={faTimes} className="text-xs" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
