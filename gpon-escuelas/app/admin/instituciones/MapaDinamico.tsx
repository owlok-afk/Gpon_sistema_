'use client'

import { useEffect, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet'
import L, { LatLngExpression } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import SmartScrollZoom from '@/components/SmartScrollZoom'
import {
  faHome,
  faSearch,
  faMapPin,
  faExclamationTriangle,
  faCheckCircle,
  faSpinner,
  faLink,
  faCrosshairs,
  faSatellite,
  faMap,
  faExpand,
  faCompress,
} from '@fortawesome/free-solid-svg-icons'

if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  })
}

type Props = {
  posicion: { lat: number; lng: number } | null
  setPosicion: (pos: { lat: number; lng: number } | null) => void
  setCoordenadas: (lat: number, lng: number) => void
  direccion?: string
  municipio?: string
}

type ResultadoGeo = {
  lat: number
  lng: number
  displayName: string
  tipo: string
  importancia: number
}

type LayerType = 'satellite_hd' | 'satellite' | 'streets'

export default function MapaDinamico({
  posicion,
  setPosicion,
  setCoordenadas,
  direccion,
  municipio,
}: Props) {
  const mapRef = useRef<L.Map | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const [center, setCenter] = useState<LatLngExpression>([19.95, -99.65])
  const [layer, setLayer] = useState<LayerType>('satellite_hd')
  const [isFullscreen, setIsFullscreen] = useState(false)

  const [terminoBusqueda, setTerminoBusqueda] = useState('')
  const [linkMaps, setLinkMaps] = useState('')

  const [buscandoPorDireccion, setBuscandoPorDireccion] = useState(false)
  const [extrayendoLink, setExtrayendoLink] = useState(false)
  const [resultados, setResultados] = useState<ResultadoGeo[] | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [exitoMsg, setExitoMsg] = useState<string | null>(null)

  useEffect(() => {
    if (posicion) {
      const nextLat = posicion.lat
      const nextLng = posicion.lng
      queueMicrotask(() => setCenter([nextLat, nextLng]))
      if (mapRef.current) {
        mapRef.current.setView([nextLat, nextLng], 16)
      }
    }
  }, [posicion])

  useEffect(() => {
    if (direccion && !terminoBusqueda) {
      const contexto = municipio ? `${direccion}, ${municipio}` : direccion
      queueMicrotask(() => setTerminoBusqueda(contexto))
    }
  }, [direccion, municipio, terminoBusqueda])

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  function toggleFullscreen() {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err) => {
        console.error('Error al entrar en pantalla completa:', err)
      })
    } else {
      document.exitFullscreen()
    }
  }

  async function buscarPorDireccion() {
    setErrorMsg(null)
    setExitoMsg(null)
    setResultados(null)

    if (!terminoBusqueda || terminoBusqueda.trim() === '') {
      setErrorMsg('Escribe una dirección, colonia o municipio para buscar.')
      return
    }

    setBuscandoPorDireccion(true)
    try {
      const res = await fetch('/api/geocodificar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ direccion: terminoBusqueda.trim() }),
      })

      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'No se pudo encontrar la ubicación')

      const encontrados: ResultadoGeo[] = json.resultados

      if (encontrados.length === 1) {
        aplicarResultado(encontrados[0])
        setExitoMsg('Ubicación encontrada correctamente.')
        return
      }

      setResultados(encontrados)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al buscar la ubicación'
      setErrorMsg(message)
    } finally {
      setBuscandoPorDireccion(false)
    }
  }

  async function extraerDeLink() {
    setErrorMsg(null)
    setExitoMsg(null)
    setResultados(null)

    if (!linkMaps || linkMaps.trim() === '') {
      setErrorMsg('Pega un link de Google Maps.')
      return
    }

    setExtrayendoLink(true)
    try {
      const res = await fetch('/api/parsear-maps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: linkMaps.trim() }),
      })

      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'No se pudieron extraer las coordenadas')

      const { lat, lng } = json
      setPosicion({ lat, lng })
      setCoordenadas(lat, lng)
      if (mapRef.current) {
        mapRef.current.flyTo([lat, lng], 17, { duration: 1 })
      }
      setLinkMaps('')
      setExitoMsg(`Coordenadas aplicadas: ${lat.toFixed(6)}, ${lng.toFixed(6)}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al procesar el link'
      setErrorMsg(message)
    } finally {
      setExtrayendoLink(false)
    }
  }

  function aplicarResultado(r: ResultadoGeo) {
    setPosicion({ lat: r.lat, lng: r.lng })
    setCoordenadas(r.lat, r.lng)
    if (mapRef.current) {
      mapRef.current.flyTo([r.lat, r.lng], 16, { duration: 1 })
    }
    setResultados(null)
    setExitoMsg(`Ubicación aplicada: ${r.displayName.split(',').slice(0, 2).join(',')}`)
  }

  function MapEvents() {
    useMapEvents({
      click(e) {
        const { lat, lng } = e.latlng
        setPosicion({ lat, lng })
        setCoordenadas(lat, lng)
        setExitoMsg(null)
        setErrorMsg(null)
      },
    })
    return null
  }

  function DraggableMarker() {
    const map = useMap()

    useEffect(() => {
      if (!posicion) return

      const icon = new L.Icon({
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
        iconSize: [30, 45],
        iconAnchor: [15, 45],
        popupAnchor: [0, -35],
      })

      const marker = L.marker([posicion.lat, posicion.lng], {
        draggable: true,
        icon,
      }).addTo(map)

      marker.on('dragend', function () {
        const newPos = marker.getLatLng()
        setPosicion({ lat: newPos.lat, lng: newPos.lng })
        setCoordenadas(newPos.lat, newPos.lng)
        setExitoMsg(null)
      })

      markerRef.current = marker

      return () => {
        if (markerRef.current) map.removeLayer(markerRef.current)
      }
    }, [posicion, map, setPosicion, setCoordenadas])

    return null
  }

  return (
    <div className="space-y-3">
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
        <label className="block text-[11px] font-semibold text-emerald-900 mb-1.5 flex items-center gap-1.5">
          <FontAwesomeIcon icon={faLink} className="text-emerald-600" />
          Opción 1: Pegar link de Google Maps (recomendado)
        </label>
        <p className="text-[10px] text-emerald-700 mb-2">
          Abre Google Maps, busca la escuela, toca Compartir y Copiar vínculo, luego pégalo aquí.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={linkMaps}
            onChange={(e) => setLinkMaps(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                extraerDeLink()
              }
            }}
            placeholder="https://maps.app.goo.gl/..."
            className="flex-1 px-3 py-2 border border-emerald-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:border-transparent bg-white"
          />
          <button
            type="button"
            onClick={extraerDeLink}
            disabled={extrayendoLink || !linkMaps.trim()}
            className="gpon-btn-outline-emerald disabled:cursor-not-allowed whitespace-nowrap"
          >
            {extrayendoLink ? (
              <>
                <FontAwesomeIcon icon={faSpinner} spin className="text-xs" />
                Extrayendo...
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faCrosshairs} className="text-xs" />
                Ubicar
              </>
            )}
          </button>
        </div>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
        <label className="block text-[11px] font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
          <FontAwesomeIcon icon={faSearch} className="text-slate-500" />
          Opción 2: Buscar por dirección
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={terminoBusqueda}
            onChange={(e) => setTerminoBusqueda(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                buscarPorDireccion()
              }
            }}
            placeholder="Ej: San Felipe del Progreso, Estado de México"
            className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
          />
          <button
            type="button"
            onClick={buscarPorDireccion}
            disabled={buscandoPorDireccion || !terminoBusqueda.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-xs font-semibold shadow-sm whitespace-nowrap"
          >
            {buscandoPorDireccion ? (
              <>
                <FontAwesomeIcon icon={faSpinner} spin className="text-xs" />
                Buscando...
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faSearch} className="text-xs" />
                Buscar
              </>
            )}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-start gap-2">
          <FontAwesomeIcon icon={faExclamationTriangle} className="mt-0.5 text-red-500" />
          <span>{errorMsg}</span>
        </div>
      )}

      {exitoMsg && !errorMsg && (
        <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-start gap-2">
          <FontAwesomeIcon icon={faCheckCircle} className="mt-0.5 text-emerald-600" />
          <span className="line-clamp-2">{exitoMsg}</span>
        </div>
      )}

      {resultados && resultados.length > 1 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
          <p className="text-xs font-semibold text-amber-800 mb-2">
            Se encontraron {resultados.length} ubicaciones. Selecciona la correcta:
          </p>
          <div className="space-y-1.5 max-h-44 overflow-y-auto">
            {resultados.map((r, i) => (
              <button
                key={i}
                type="button"
                onClick={() => aplicarResultado(r)}
                className="w-full text-left text-[11px] bg-white hover:bg-amber-100 border border-amber-200 rounded-md px-2.5 py-2 transition-colors flex items-start gap-2"
              >
                <FontAwesomeIcon icon={faMapPin} className="text-amber-600 mt-0.5 flex-shrink-0" />
                <div className="min-w-0">
                  <span className="text-slate-700 leading-tight block">{r.displayName}</span>
                  <span className="text-[9px] font-mono text-slate-400 mt-0.5 block">
                    {r.lat.toFixed(5)}, {r.lng.toFixed(5)}
                  </span>
                </div>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setResultados(null)}
            className="mt-2 text-[10px] text-amber-700 hover:underline"
          >
            Cancelar
          </button>
        </div>
      )}

      <div
        ref={containerRef}
        className="relative w-full h-[320px] sm:h-[420px] rounded-xl overflow-hidden border-2 border-slate-300"
      >
        <MapContainer
          center={center}
          zoom={posicion ? 16 : 10}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
          zoomControl={false}
          ref={mapRef}
          className="z-0"
        >
          <SmartScrollZoom />
          {layer === 'satellite_hd' && (
            <TileLayer
              url="https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
              subdomains={['mt0', 'mt1', 'mt2', 'mt3']}
              attribution='&copy; Google Maps'
              maxZoom={21}
            />
          )}

          {layer === 'satellite' && (
            <>
              <TileLayer
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                attribution='&copy; Esri, Maxar, Earthstar Geographics'
                maxZoom={19}
              />
              <TileLayer
                url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                attribution='&copy; Esri'
                maxZoom={19}
              />
            </>
          )}

          {layer === 'streets' && (
            <TileLayer
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              maxZoom={19}
            />
          )}

          <MapEvents />
          <DraggableMarker />

          <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-[1000] flex flex-col items-end gap-1.5 sm:gap-2">
            <div className="bg-white/95 backdrop-blur-xs rounded-lg shadow-md border border-slate-200 overflow-hidden flex">
              <button
                type="button"
                onClick={() => setLayer('satellite_hd')}
                className={`px-2 sm:px-3 h-8 sm:h-9 text-[10px] sm:text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  layer === 'satellite_hd'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
                title="Satélite HD"
              >
                <FontAwesomeIcon icon={faSatellite} className="text-[10px] sm:text-[11px]" />
                <span>HD</span>
              </button>
              <div className="w-px bg-slate-200" />
              <button
                type="button"
                onClick={() => setLayer('satellite')}
                className={`px-2 sm:px-3 h-8 sm:h-9 text-[10px] sm:text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  layer === 'satellite'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
                title="Satélite Esri"
              >
                <FontAwesomeIcon icon={faSatellite} className="text-[10px] sm:text-[11px]" />
                <span className="hidden xs:inline">Satélite</span>
              </button>
              <div className="w-px bg-slate-200" />
              <button
                type="button"
                onClick={() => setLayer('streets')}
                className={`px-2 sm:px-3 h-8 sm:h-9 text-[10px] sm:text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  layer === 'streets'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
                title="Calles"
              >
                <FontAwesomeIcon icon={faMap} className="text-[10px] sm:text-[11px]" />
                <span>Calles</span>
              </button>
            </div>

            <div className="bg-white/95 backdrop-blur-xs rounded-lg shadow-md border border-slate-200 overflow-hidden flex flex-col">
              <button
                type="button"
                onClick={() => mapRef.current?.zoomIn()}
                className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors border-b border-slate-200 touch-manipulation"
                title="Acercar"
              >
                <span className="text-base sm:text-lg font-light leading-none">+</span>
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.zoomOut()}
                className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors border-b border-slate-200 touch-manipulation"
                title="Alejar"
              >
                <span className="text-base sm:text-lg font-light leading-none">−</span>
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.setView([19.95, -99.65], 10)}
                className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors border-b border-slate-200 touch-manipulation"
                title="Centrar en la región"
              >
                <FontAwesomeIcon icon={faHome} className="text-xs sm:text-sm" />
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors touch-manipulation"
                title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              >
                <FontAwesomeIcon icon={isFullscreen ? faCompress : faExpand} className="text-xs sm:text-sm" />
              </button>
            </div>
          </div>

          <div className="absolute bottom-2.5 left-2.5 sm:bottom-4 sm:left-4 z-[1000] bg-white/90 backdrop-blur-xs px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-full shadow text-[10px] sm:text-xs text-gray-600 flex items-center gap-1.5 sm:gap-2">
            <FontAwesomeIcon icon={faMapPin} className="text-blue-500 text-[9px] sm:text-[10px]" />
            <span>Toca o arrastra el marcador</span>
          </div>
        </MapContainer>
      </div>
    </div>
  )
}