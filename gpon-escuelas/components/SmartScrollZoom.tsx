'use client'

import { useEffect, useRef, useState } from 'react'
import { useMap } from 'react-leaflet'

/**
 * Permite hacer scroll normal en la página aunque el cursor pase sobre el mapa.
 * Para hacer zoom con el mouse sobre el mapa basta mantener Ctrl (o ⌘) + rueda,
 * o activar el modo pantalla completa.
 */
export default function SmartScrollZoom() {
  const map = useMap()
  const [mostrarAviso, setMostrarAviso] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastZoomAtRef = useRef<number>(0)

  useEffect(() => {
    map.scrollWheelZoom.disable()
    const container = map.getContainer()

    const handleWheel = (e: WheelEvent) => {
      const enPantallaCompleta = Boolean(document.fullscreenElement)

      if (e.ctrlKey || e.metaKey || enPantallaCompleta) {
        // Evitar que Chrome/Edge aplique zoom a toda la pestaña al presionar Ctrl + rueda
        e.preventDefault()

        const ahora = Date.now()
        if (ahora - lastZoomAtRef.current < 90) return
        lastZoomAtRef.current = ahora

        const direccion = e.deltaY < 0 ? 1 : -1
        const zoomActual = map.getZoom()
        const minZoom = map.getMinZoom() ?? 1
        const maxZoom = map.getMaxZoom() ?? 21
        const siguienteZoom = Math.min(maxZoom, Math.max(minZoom, zoomActual + direccion))

        if (siguienteZoom !== zoomActual) {
          const punto = map.mouseEventToContainerPoint(e)
          map.setZoomAround(punto, siguienteZoom)
        }
        setMostrarAviso(false)
        return
      }

      // Scroll normal: no interceptar el evento para que la página siga bajando/subiendo,
      // solo mostrar brevemente la indicación visual.
      setMostrarAviso(true)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setMostrarAviso(false), 1600)
    }

    container.addEventListener('wheel', handleWheel, { passive: false })

    return () => {
      container.removeEventListener('wheel', handleWheel)
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [map])

  if (!mostrarAviso) return null

  return (
    <div className="pointer-events-none absolute inset-0 z-[1100] flex items-center justify-center bg-slate-950/20 backdrop-blur-[1px] transition-opacity">
      <div className="px-4 py-2 rounded-xl bg-slate-900/88 text-white text-xs font-medium shadow-lg border border-white/15 text-center mx-4">
        Mantén <kbd className="px-1.5 py-0.5 mx-0.5 rounded bg-white/15 font-mono text-[11px]">Ctrl</kbd> + rueda del mouse para hacer zoom en el mapa
      </div>
    </div>
  )
}
