'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L, { LatLngExpression } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { FontAwesomeIcon } from '@/components/ui/OutlineIcons'
import SmartScrollZoom from '@/components/SmartScrollZoom'
import {
  faSearch,
  faLocationDot,
  faRoute,
  faExpand,
  faCompress,
  faRotateRight,
  faList,
  faTimes,
  faMapLocationDot,
} from '@fortawesome/free-solid-svg-icons'

export type EstadoVinculacion = 'no_vinculada' | 'en_proceso' | 'vinculada' | 'rechazada'

export type InstitucionItem = {
  id: number
  nombre: string
  cct: string | null
  domicilio: string | null
  estado_vinculacion: EstadoVinculacion
  latitude?: number | null
  longitude?: number | null
}

type InstitucionGeolocalizada = InstitucionItem & {
  lat: number
  lng: number
}

// Crea iconos SVG vectoriales por estado de vinculación
function crearIconoEdomex(estado: EstadoVinculacion, seleccionado = false) {
  let color = '#64748b' // Sin vincular
  if (estado === 'vinculada') color = '#10b981' // Verde esmeralda activa
  else if (estado === 'en_proceso') color = '#f59e0b' // Ámbar
  else if (estado === 'rechazada') color = '#ef4444' // Rojo peligro

  const pinSize = seleccionado ? 36 : 28
  const ring = seleccionado ? 'stroke="#ffffff" stroke-width="2.5"' : 'stroke="#ffffff" stroke-width="1.8"'

  return new L.DivIcon({
    className: 'custom-edomex-pin',
    html: `
      <div style="width: ${pinSize}px; height: ${pinSize}px; position: relative; display: flex; align-items: center; justify-content: center; cursor: pointer; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.25)); transform: ${seleccionado ? 'scale(1.15)' : 'scale(1)'}; transition: transform 0.2s ease;">
        <svg viewBox="0 0 24 24" width="${pinSize}" height="${pinSize}" fill="${color}" ${ring}>
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
          <circle cx="12" cy="9" r="3.2" fill="#ffffff" />
        </svg>
      </div>
    `,
    iconSize: [pinSize, pinSize],
    iconAnchor: [pinSize / 2, pinSize],
    popupAnchor: [0, -pinSize],
  })
}

// Controlador para centrar en una escuela o ajustar la vista a todos los marcadores reales
function ControladorVistaMapa({
  centerTarget,
  escuelas,
  resetSignal,
}: {
  centerTarget: [number, number] | null
  escuelas: InstitucionGeolocalizada[]
  resetSignal: number
}) {
  const map = useMap()
  const inicializado = useRef(false)

  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 150)
    return () => clearTimeout(t)
  }, [map])

  useEffect(() => {
    if (centerTarget) {
      map.flyTo(centerTarget, 15, { duration: 0.9 })
    }
  }, [centerTarget, map])

  useEffect(() => {
    if (escuelas.length === 0) return
    if (inicializado.current && resetSignal === 0) return
    inicializado.current = true

    if (escuelas.length === 1) {
      map.flyTo([escuelas[0].lat, escuelas[0].lng], 14, { duration: 0.8 })
      return
    }

    const bounds = L.latLngBounds(escuelas.map((e) => [e.lat, e.lng] as [number, number]))
    map.fitBounds(bounds, { padding: [45, 45], maxZoom: 14 })
  }, [escuelas, resetSignal, map])

  return null
}

export default function MapaDashboardEdomex({
  instituciones,
}: {
  instituciones: InstitucionItem[]
}) {
  const mapRef = useRef<L.Map | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const [filtroEstado, setFiltroEstado] = useState<string>('todos')
  const [busqueda, setBusqueda] = useState('')
  const [escuelaSeleccionada, setEscuelaSeleccionada] = useState<InstitucionGeolocalizada | null>(null)
  const [centerTarget, setCenterTarget] = useState<[number, number] | null>(null)
  const [resetSignal, setResetSignal] = useState(0)
  const [mostrarLista, setMostrarLista] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const centroDefault: LatLngExpression = [19.713, -99.953]

  // Filtrar estrictamente instituciones con coordenadas reales guardadas en BD
  const escuelasConCoords = useMemo<InstitucionGeolocalizada[]>(() => {
    return instituciones
      .filter((inst) => {
        if (inst.latitude == null || inst.longitude == null) return false
        const lat = Number(inst.latitude)
        const lng = Number(inst.longitude)
        return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0
      })
      .map((inst) => ({
        ...inst,
        lat: Number(inst.latitude),
        lng: Number(inst.longitude),
      }))
  }, [instituciones])

  const sinUbicacion = instituciones.length - escuelasConCoords.length

  // Filtrado reactivo sobre las escuelas geolocalizadas
  const escuelasFiltradas = useMemo(() => {
    return escuelasConCoords.filter((inst) => {
      if (filtroEstado !== 'todos' && inst.estado_vinculacion !== filtroEstado) {
        return false
      }

      if (busqueda.trim()) {
        const q = busqueda.toLowerCase()
        const matchNombre = inst.nombre.toLowerCase().includes(q)
        const matchCCT = (inst.cct || '').toLowerCase().includes(q)
        const matchDom = (inst.domicilio || '').toLowerCase().includes(q)
        return matchNombre || matchCCT || matchDom
      }

      return true
    })
  }, [escuelasConCoords, filtroEstado, busqueda])

  // Conteo real de escuelas ubicadas en el mapa
  const stats = useMemo(() => {
    const vinculadas = escuelasConCoords.filter((i) => i.estado_vinculacion === 'vinculada').length
    const enProceso = escuelasConCoords.filter((i) => i.estado_vinculacion === 'en_proceso').length
    const noVinculadas = escuelasConCoords.filter((i) => i.estado_vinculacion === 'no_vinculada').length
    const rechazadas = escuelasConCoords.filter((i) => i.estado_vinculacion === 'rechazada').length
    return { vinculadas, enProceso, noVinculadas, rechazadas, ubicadas: escuelasConCoords.length }
  }, [escuelasConCoords])

  useEffect(() => {
    function handleFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement))
      setTimeout(() => mapRef.current?.invalidateSize(), 150)
    }
    document.addEventListener('fullscreenchange', handleFsChange)
    return () => document.removeEventListener('fullscreenchange', handleFsChange)
  }, [])

  function handleSeleccionarEscuela(inst: InstitucionGeolocalizada) {
    setEscuelaSeleccionada(inst)
    setCenterTarget([inst.lat, inst.lng])
  }

  function toggleFullscreen() {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {})
    } else {
      document.exitFullscreen().catch(() => {})
    }
  }

  function resetVista() {
    setEscuelaSeleccionada(null)
    setCenterTarget(null)
    setResetSignal((n) => n + 1)
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Barra Superior de Control y Filtros */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base md:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Mapa de Cobertura Escolar
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-[#0066cc] dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              {escuelasFiltradas.length} {escuelasFiltradas.length === 1 ? 'ubicada' : 'ubicadas'} en mapa
            </span>
            {sinUbicacion > 0 && (
              <Link
                href="/admin/instituciones"
                className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 transition-colors"
                title="Asignar coordenadas GPS en el padrón de instituciones"
              >
                {sinUbicacion} sin coordenadas GPS
              </Link>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Ubicaciones GPS reales registradas en el padrón de instituciones educativas ({stats.ubicadas} de {instituciones.length} geolocalizadas).
          </p>
        </div>

        {/* Buscador Rápido y Botones de Acción */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar escuela o CCT..."
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <FontAwesomeIcon
              icon={faSearch}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[11px]"
            />
            {busqueda && (
              <button
                onClick={() => setBusqueda('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            )}
          </div>

          <button
            onClick={() => setMostrarLista(!mostrarLista)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all ${
              mostrarLista
                ? 'bg-blue-50 dark:bg-blue-950/50 text-[#0066cc] border-blue-300 dark:border-blue-700'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
            title="Alternar lista de escuelas geolocalizadas"
          >
            <FontAwesomeIcon icon={faList} />
            <span className="hidden sm:inline">Directorio</span>
          </button>

          <button
            onClick={resetVista}
            className="p-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-all"
            title="Ajustar vista a todas las escuelas ubicadas"
          >
            <FontAwesomeIcon icon={faRotateRight} />
          </button>

          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-all"
            title="Pantalla completa"
          >
            <FontAwesomeIcon icon={isFullscreen ? faCompress : faExpand} />
          </button>
        </div>
      </div>

      {/* Pills de Filtrado Rápido */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 select-none">
        <span className="text-[11px] font-medium text-slate-400 shrink-0">Filtrar:</span>
        <button
          onClick={() => setFiltroEstado('todos')}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer border ${
            filtroEstado === 'todos'
              ? 'border-[#0066cc]/45 bg-blue-50/70 dark:bg-blue-950/40 text-[#0066cc] dark:text-blue-300'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
          }`}
        >
          Ubicadas ({stats.ubicadas})
        </button>

        <button
          onClick={() => setFiltroEstado('vinculada')}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 border ${
            filtroEstado === 'vinculada'
              ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-700/80 dark:text-emerald-300/80 hover:bg-emerald-50/40'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Vinculadas ({stats.vinculadas})
        </button>

        <button
          onClick={() => setFiltroEstado('en_proceso')}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 border ${
            filtroEstado === 'en_proceso'
              ? 'border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-amber-700/80 dark:text-amber-300/80 hover:bg-amber-50/40'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
          En proceso ({stats.enProceso})
        </button>

        <button
          onClick={() => setFiltroEstado('no_vinculada')}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 border ${
            filtroEstado === 'no_vinculada'
              ? 'border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
          Sin vincular ({stats.noVinculadas})
        </button>
      </div>

      {/* Contenedor Principal del Mapa y Sidebar Opcional */}
      <div
        ref={containerRef}
        className="relative w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 min-h-[500px] h-[520px] flex shadow-xs"
      >
        {/* Mapa Leaflet */}
        <div className="flex-1 h-full w-full relative z-0">
          <MapContainer
            center={centroDefault}
            zoom={10}
            scrollWheelZoom={false}
            style={{ width: '100%', height: '100%' }}
            zoomControl={true}
            ref={mapRef}
            className="z-0"
          >
            <SmartScrollZoom />
            <TileLayer
              url="https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"
              subdomains={['mt0', 'mt1', 'mt2', 'mt3']}
              attribution='&copy; Google Maps'
              maxZoom={20}
            />

            <ControladorVistaMapa
              centerTarget={centerTarget}
              escuelas={escuelasConCoords}
              resetSignal={resetSignal}
            />

            {/* Marcadores únicamente de escuelas con coordenadas reales en BD */}
            {escuelasFiltradas.map((inst) => {
              const esSeleccionada = escuelaSeleccionada?.id === inst.id
              const icono = crearIconoEdomex(inst.estado_vinculacion, esSeleccionada)

              return (
                <Marker
                  key={inst.id}
                  position={[inst.lat, inst.lng]}
                  icon={icono}
                  eventHandlers={{
                    click: () => handleSeleccionarEscuela(inst),
                  }}
                >
                  <Popup className="custom-school-popup">
                    <div className="p-1 min-w-[220px] max-w-xs font-sans text-slate-800">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-[#0066cc] border border-blue-200">
                          CCT: {inst.cct || 'En trámite'}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            inst.estado_vinculacion === 'vinculada'
                              ? 'bg-emerald-50 text-emerald-700'
                              : inst.estado_vinculacion === 'en_proceso'
                              ? 'bg-amber-50 text-amber-700'
                              : inst.estado_vinculacion === 'rechazada'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {inst.estado_vinculacion === 'vinculada'
                            ? 'Activa'
                            : inst.estado_vinculacion === 'en_proceso'
                            ? 'En proceso'
                            : inst.estado_vinculacion === 'rechazada'
                            ? 'Rechazada'
                            : 'Sin vincular'}
                        </span>
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                        {inst.nombre}
                      </h4>

                      {inst.domicilio && (
                        <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                          <FontAwesomeIcon icon={faLocationDot} className="text-[9px] text-[#0066cc] shrink-0" />
                          <span>{inst.domicilio}</span>
                        </p>
                      )}

                      <p className="text-[10px] font-mono text-slate-400 mt-1">
                        {inst.lat.toFixed(6)}, {inst.lng.toFixed(6)}
                      </p>

                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${inst.lat},${inst.lng}&travelmode=driving`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-semibold text-[#0066cc] hover:underline flex items-center gap-1"
                        >
                          <FontAwesomeIcon icon={faRoute} className="text-[10px]" />
                          Cómo llegar
                        </a>

                        <Link
                          href={`/admin/instituciones?buscar=${encodeURIComponent(inst.cct || inst.nombre)}`}
                          className="px-2 py-1 rounded-md bg-slate-900 text-white text-[10px] font-semibold hover:bg-slate-800 transition-colors"
                        >
                          Ver ficha →
                        </Link>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              )
            })}
          </MapContainer>

          {/* Aviso cuando ninguna escuela cumple con coordenadas o filtro */}
          {escuelasConCoords.length === 0 && (
            <div className="absolute inset-0 z-10 bg-slate-900/20 backdrop-blur-[1px] flex items-center justify-center p-4 pointer-events-none">
              <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-lg p-5 max-w-sm text-center pointer-events-auto">
                <FontAwesomeIcon icon={faMapLocationDot} className="text-2xl text-blue-600 mb-2" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Sin ubicaciones GPS registradas
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-3">
                  Asigna coordenadas reales a las instituciones para visualizarlas en el mapa.
                </p>
                <Link
                  href="/admin/instituciones"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0066cc] text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
                >
                  Ir a Instituciones
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Panel Lateral Desplegable: Directorio de Escuelas Geolocalizadas */}
        {mostrarLista && (
          <div className="w-80 h-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-l border-slate-200 dark:border-slate-700 flex flex-col z-20 shadow-xl transition-all">
            <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Escuelas en mapa ({escuelasFiltradas.length})
              </span>
              <button
                onClick={() => setMostrarLista(false)}
                className="text-slate-400 hover:text-slate-600 p-1 text-xs"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {escuelasFiltradas.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  No hay escuelas con ubicación GPS que coincidan con el filtro.
                </div>
              ) : (
                escuelasFiltradas.map((inst) => {
                  const esActiva = escuelaSeleccionada?.id === inst.id
                  return (
                    <button
                      key={inst.id}
                      onClick={() => handleSeleccionarEscuela(inst)}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                        esActiva
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 text-[#0066cc] shadow-xs'
                          : 'bg-white dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-mono text-[10px] font-bold text-slate-500">
                          {inst.cct || 'Sin CCT'}
                        </span>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            inst.estado_vinculacion === 'vinculada'
                              ? 'bg-emerald-500'
                              : inst.estado_vinculacion === 'en_proceso'
                              ? 'bg-amber-400'
                              : inst.estado_vinculacion === 'rechazada'
                              ? 'bg-rose-500'
                              : 'bg-slate-400'
                          }`}
                        ></span>
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {inst.nombre}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {inst.domicilio || `${inst.lat.toFixed(4)}, ${inst.lng.toFixed(4)}`}
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* Tarjeta Flotante Inferior Izquierda: Leyenda Rápida */}
        <div className="absolute left-3.5 bottom-3.5 z-10 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md rounded-xl p-3 border border-slate-200/80 dark:border-slate-700 shadow-md flex items-center gap-4 text-xs select-none flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            <span className="text-slate-600 dark:text-slate-300 text-[11px]">Vinculada ({stats.vinculadas})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
            <span className="text-slate-600 dark:text-slate-300 text-[11px]">En Proceso ({stats.enProceso})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500"></span>
            <span className="text-slate-600 dark:text-slate-300 text-[11px]">Sin Vincular ({stats.noVinculadas})</span>
          </div>
        </div>
      </div>
    </div>
  )
}
