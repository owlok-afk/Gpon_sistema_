'use client'

import { useEffect, useState, useRef } from 'react'
import { MapContainer, TileLayer, Marker, useMap, Popup, useMapEvents } from 'react-leaflet'
import L, { LatLngExpression } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { supabase } from '@/lib/supabase'
import { useSystemAlert } from '@/components/ui/AlertProvider'

// Font Awesome
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { 
  faPlus, 
  faMinus, 
  faCrosshairs, 
  faLocationDot, 
  faSearch, 
  faXmark, 
  faEdit, 
  faTrash, 
  faSave, 
  faTimes, 
  faSchool,
  faUser,
  faPhone,
  faEnvelope,
  faInfoCircle,
  faExclamationTriangle,
  faHome,
  faArrowsUpDown,
  faMapPin,
  faGlobe
} from '@fortawesome/free-solid-svg-icons'

// Fix para los iconos de Leaflet
if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as any)._getIconUrl
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  })
}

type Escuela = {
  id: number
  nombre: string
  domicilio: string | null
  director: string | null
  telefono: string | null
  correo: string | null
  matricula: number | null
  cct: string | null
  latitude: number | null
  longitude: number | null
  created_at: string
}

// ====================== COMPONENTE DE MAPA CON ARRASTRE ======================

function MapaConArrastre({ 
  posicion, 
  setPosicion,
  setCoordenadas
}: { 
  posicion: { lat: number; lng: number } | null
  setPosicion: (pos: { lat: number; lng: number } | null) => void
  setCoordenadas: (lat: number, lng: number) => void
}) {
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const [center, setCenter] = useState<LatLngExpression>([19.95, -99.65])

  useEffect(() => {
    if (posicion) {
      setCenter([posicion.lat, posicion.lng])
      if (mapRef.current) {
        mapRef.current.setView([posicion.lat, posicion.lng], 15)
      }
    }
  }, [posicion])

  // Componente para manejar eventos del mapa
  function MapEvents() {
    useMapEvents({
      click(e) {
        const { lat, lng } = e.latlng
        setPosicion({ lat, lng })
        setCoordenadas(lat, lng)
      }
    })
    return null
  }

  // Componente para marcador arrastrable
  function DraggableMarker() {
    const map = useMap()
    
    useEffect(() => {
      if (!posicion) return

      // Crear icono personalizado más grande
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
        icon: icon
      }).addTo(map)

      marker.on('dragend', function(e) {
        const newPos = marker.getLatLng()
        setPosicion({ lat: newPos.lat, lng: newPos.lng })
        setCoordenadas(newPos.lat, newPos.lng)
      })

      // Abrir popup al crear
      marker.bindPopup('Arrastra el marcador para ajustar la ubicación').openPopup()

      markerRef.current = marker

      return () => {
        if (markerRef.current) {
          map.removeLayer(markerRef.current)
        }
      }
    }, [posicion, map, setPosicion, setCoordenadas])

    return null
  }

  return (
    <div className="relative w-full h-[400px] rounded-xl overflow-hidden border-2 border-gray-300">
      <MapContainer
        center={center}
        zoom={posicion ? 15 : 10}
        style={{ height: '100%', width: '100%' }}
        zoomControl={false}
        ref={mapRef}
        className="z-0"
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager_labels_under/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, &copy; <a href="https://carto.com/">CARTO</a>'
          maxZoom={20}
        />

        <MapEvents />
        <DraggableMarker />

        {/* Controles de zoom */}
        <div className="absolute bottom-4 right-4 z-[1000] flex flex-col gap-2">
          <button
            onClick={() => mapRef.current?.zoomIn()}
            className="bg-white w-9 h-9 rounded-full shadow-md hover:bg-gray-50 flex items-center justify-center border border-gray-200 text-lg font-bold"
          >
            +
          </button>
          <button
            onClick={() => mapRef.current?.zoomOut()}
            className="bg-white w-9 h-9 rounded-full shadow-md hover:bg-gray-50 flex items-center justify-center border border-gray-200 text-lg font-bold"
          >
            −
          </button>
          <button
            onClick={() => {
              if (mapRef.current) {
                mapRef.current.setView([19.95, -99.65], 10)
              }
            }}
            className="bg-blue-600 w-9 h-9 rounded-full shadow-md hover:bg-blue-700 flex items-center justify-center text-white border border-blue-700"
          >
            <FontAwesomeIcon icon={faHome} className="text-xs" />
          </button>
        </div>

        {/* Instrucciones */}
        <div className="absolute bottom-4 left-4 z-[1000] bg-white/90 backdrop-blur-sm px-3 py-2 rounded-full shadow text-xs text-gray-600 flex items-center gap-2">
          <FontAwesomeIcon icon={faArrowsUpDown} className="text-blue-500 text-xs" />
          <span>Arrastra el marcador <span className="text-gray-300">|</span> <FontAwesomeIcon icon={faCrosshairs} className="text-blue-500 text-xs" /> Click para ubicar</span>
        </div>
      </MapContainer>
    </div>
  )
}

// ====================== COMPONENTE FORMULARIO ======================

function FormularioEscuela({ 
  escuela, 
  onSave, 
  onCancel,
  posicion,
  setPosicion
}: {
  escuela: Escuela | null
  onSave: (data: Partial<Escuela>) => void
  onCancel: () => void
  posicion: { lat: number; lng: number } | null
  setPosicion: (pos: { lat: number; lng: number } | null) => void
}) {
  const [formData, setFormData] = useState<Partial<Escuela>>({
    nombre: '',
    domicilio: '',
    director: '',
    telefono: '',
    correo: '',
    matricula: null,
    cct: '',
  })
  const [lat, setLat] = useState<string>('')
  const [lng, setLng] = useState<string>('')
  const { showAlert } = useSystemAlert()

  useEffect(() => {
    if (escuela) {
      setFormData({
        nombre: escuela.nombre || '',
        domicilio: escuela.domicilio || '',
        director: escuela.director || '',
        telefono: escuela.telefono || '',
        correo: escuela.correo || '',
        matricula: escuela.matricula || null,
        cct: escuela.cct || '',
      })
      if (escuela.latitude && escuela.longitude) {
        setPosicion({ lat: escuela.latitude, lng: escuela.longitude })
        setLat(escuela.latitude.toString())
        setLng(escuela.longitude.toString())
      }
    } else {
      setFormData({
        nombre: '',
        domicilio: '',
        director: '',
        telefono: '',
        correo: '',
        matricula: null,
        cct: '',
      })
      setPosicion(null)
      setLat('')
      setLng('')
    }
  }, [escuela, setPosicion])

  function handleCoordenadasChange(lat: string, lng: string) {
    setLat(lat)
    setLng(lng)
    const latNum = parseFloat(lat)
    const lngNum = parseFloat(lng)
    if (!isNaN(latNum) && !isNaN(lngNum)) {
      setPosicion({ lat: latNum, lng: lngNum })
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    
    if (!formData.nombre) {
      showAlert('El nombre de la escuela es obligatorio.', 'warning')
      return
    }

    if (!posicion) {
      showAlert('Debes seleccionar una ubicación en el mapa.', 'warning')
      return
    }

    onSave({
      ...formData,
      latitude: posicion.lat,
      longitude: posicion.lng,
    })
  }

  return (
    <div className="bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden max-h-[95vh] overflow-y-auto">
      <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between sticky top-0 bg-gray-50 z-10">
        <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <FontAwesomeIcon icon={faSchool} className="text-blue-600" />
          {escuela ? 'Editar escuela' : 'Nueva escuela'}
        </h2>
        <button
          onClick={onCancel}
          className="text-gray-400 hover:text-gray-600 transition-colors"
        >
          <FontAwesomeIcon icon={faTimes} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nombre de la escuela *
            </label>
            <input
              type="text"
              value={formData.nombre || ''}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Domicilio
            </label>
            <input
              type="text"
              value={formData.domicilio || ''}
              onChange={(e) => setFormData({ ...formData, domicilio: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Director
            </label>
            <input
              type="text"
              value={formData.director || ''}
              onChange={(e) => setFormData({ ...formData, director: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Teléfono
            </label>
            <input
              type="text"
              value={formData.telefono || ''}
              onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Correo electrónico
            </label>
            <input
              type="email"
              value={formData.correo || ''}
              onChange={(e) => setFormData({ ...formData, correo: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Matrícula
            </label>
            <input
              type="number"
              value={formData.matricula || ''}
              onChange={(e) => setFormData({ ...formData, matricula: e.target.value ? parseInt(e.target.value) : null })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              CCT
            </label>
            <input
              type="text"
              value={formData.cct || ''}
              onChange={(e) => setFormData({ ...formData, cct: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>
        </div>

        {/* Ubicación */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-gray-700">
              Ubicación en el mapa *
            </label>
            <span className="text-xs text-blue-600 flex items-center gap-1">
              <FontAwesomeIcon icon={faArrowsUpDown} className="text-xs" />
              Arrastra el marcador
            </span>
          </div>
          
          <MapaConArrastre 
            posicion={posicion} 
            setPosicion={setPosicion}
            setCoordenadas={(lat, lng) => {
              setLat(lat.toString())
              setLng(lng.toString())
            }}
          />
          
          {/* Campos de coordenadas editables */}
          <div className="grid grid-cols-2 gap-3 mt-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                <FontAwesomeIcon icon={faGlobe} className="text-gray-400 mr-1" />
                Latitud
              </label>
              <input
                type="text"
                value={lat}
                onChange={(e) => handleCoordenadasChange(e.target.value, lng)}
                placeholder="Ej: 19.666611"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                <FontAwesomeIcon icon={faGlobe} className="text-gray-400 mr-1" />
                Longitud
              </label>
              <input
                type="text"
                value={lng}
                onChange={(e) => handleCoordenadasChange(lat, e.target.value)}
                placeholder="Ej: -100.142917"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-mono"
              />
            </div>
          </div>
          {posicion && (
            <div className="mt-2 text-xs text-green-600 flex items-center gap-2">
              <FontAwesomeIcon icon={faMapPin} />
              Ubicación seleccionada: {posicion.lat.toFixed(6)}, {posicion.lng.toFixed(6)}
            </div>
          )}
        </div>

        {/* Botones */}
        <div className="flex gap-3 pt-4 border-t border-gray-200">
          <button
            type="submit"
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm"
          >
            <FontAwesomeIcon icon={faSave} />
            {escuela ? 'Actualizar' : 'Guardar'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  )
}

// ====================== COMPONENTE PRINCIPAL ADMIN ======================

export default function AdminEscuelas() {
  const { showAlert, confirmar } = useSystemAlert()
  const [escuelas, setEscuelas] = useState<Escuela[]>([])
  const [loading, setLoading] = useState(true)
  const [escuelaSeleccionada, setEscuelaSeleccionada] = useState<Escuela | null>(null)
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [posicion, setPosicion] = useState<{ lat: number; lng: number } | null>(null)
  const [busqueda, setBusqueda] = useState('')

  useEffect(() => {
    cargarEscuelas()
  }, [])

  async function cargarEscuelas() {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('instituciones')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      setEscuelas(data || [])
    } catch (error) {
      console.error('Error:', error)
      showAlert('Error al cargar las escuelas.', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function guardarEscuela(data: Partial<Escuela>) {
    try {
      if (escuelaSeleccionada) {
        const { error } = await supabase
          .from('instituciones')
          .update(data)
          .eq('id', escuelaSeleccionada.id)

        if (error) throw error
        showAlert('Escuela actualizada correctamente.', 'success')
      } else {
        const { error } = await supabase
          .from('instituciones')
          .insert([data])

        if (error) throw error
        showAlert('Escuela creada correctamente.', 'success')
      }

      await cargarEscuelas()
      cancelarFormulario()
    } catch (error) {
      console.error('Error:', error)
      showAlert('Error al guardar la escuela.', 'error')
    }
  }

  async function eliminarEscuela(id: number) {
    const ok = await confirmar({
      title: '¿Eliminar escuela?',
      message: '¿Estás seguro de eliminar esta escuela del registro?',
      confirmText: 'Sí, eliminar',
      variant: 'danger',
    })
    if (!ok) return

    try {
      const { error } = await supabase
        .from('instituciones')
        .delete()
        .eq('id', id)

      if (error) throw error
      showAlert('Escuela eliminada correctamente.', 'success')
      await cargarEscuelas()
    } catch (error) {
      console.error('Error:', error)
      showAlert('Error al eliminar la escuela.', 'error')
    }
  }

  function editarEscuela(escuela: Escuela) {
    setEscuelaSeleccionada(escuela)
    setPosicion(escuela.latitude && escuela.longitude ? { lat: escuela.latitude, lng: escuela.longitude } : null)
    setMostrarFormulario(true)
  }

  function nuevaEscuela() {
    setEscuelaSeleccionada(null)
    setPosicion(null)
    setMostrarFormulario(true)
  }

  function cancelarFormulario() {
    setEscuelaSeleccionada(null)
    setPosicion(null)
    setMostrarFormulario(false)
  }

  const escuelasFiltradas = escuelas.filter(e => 
    e.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    (e.domicilio && e.domicilio.toLowerCase().includes(busqueda.toLowerCase()))
  )

  const escuelasConUbicacion = escuelas.filter(e => e.latitude && e.longitude)

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-gray-500 text-sm">Cargando escuelas...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-3 sm:p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              <FontAwesomeIcon icon={faSchool} className="text-blue-600" />
              Administrar Escuelas
              <span className="text-sm font-normal text-gray-400 ml-2">
                ({escuelasConUbicacion.length} ubicadas)
              </span>
            </h1>
          </div>
          <button
            onClick={nuevaEscuela}
            className="px-4 py-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors flex items-center gap-2 text-sm"
          >
            <FontAwesomeIcon icon={faPlus} />
            Nueva escuela
          </button>
        </div>

        {/* Buscador */}
        <div className="mb-4">
          <div className="relative max-w-sm">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <FontAwesomeIcon icon={faSearch} className="text-sm" />
            </div>
            <input
              type="text"
              placeholder="Buscar escuelas..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm rounded-full border border-gray-300 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
            />
          </div>
        </div>

        {/* Grid de escuelas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {escuelasFiltradas.map((escuela) => (
            <div
              key={escuela.id}
              className="bg-white rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow overflow-hidden"
            >
              <div className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-800 text-sm truncate">
                      {escuela.nombre}
                    </h3>
                    {escuela.domicilio && (
                      <p className="text-xs text-gray-500 truncate mt-0.5">
                        <FontAwesomeIcon icon={faLocationDot} className="text-gray-400 mr-1 text-[10px]" />
                        {escuela.domicilio}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <button
                      onClick={() => editarEscuela(escuela)}
                      className="p-1.5 text-gray-400 hover:text-blue-600 transition-colors rounded-full hover:bg-blue-50"
                      title="Editar"
                    >
                      <FontAwesomeIcon icon={faEdit} className="text-sm" />
                    </button>
                    <button
                      onClick={() => eliminarEscuela(escuela.id)}
                      className="p-1.5 text-gray-400 hover:text-red-600 transition-colors rounded-full hover:bg-red-50"
                      title="Eliminar"
                    >
                      <FontAwesomeIcon icon={faTrash} className="text-sm" />
                    </button>
                  </div>
                </div>

                <div className="mt-1.5 space-y-0.5 text-xs text-gray-500">
                  {escuela.director && (
                    <div className="flex items-center gap-1">
                      <FontAwesomeIcon icon={faUser} className="text-gray-400 text-[10px]" />
                      {escuela.director}
                    </div>
                  )}
                  {escuela.telefono && (
                    <div className="flex items-center gap-1">
                      <FontAwesomeIcon icon={faPhone} className="text-gray-400 text-[10px]" />
                      {escuela.telefono}
                    </div>
                  )}
                  {escuela.correo && (
                    <div className="flex items-center gap-1 truncate">
                      <FontAwesomeIcon icon={faEnvelope} className="text-gray-400 text-[10px]" />
                      <span className="truncate">{escuela.correo}</span>
                    </div>
                  )}
                </div>

                <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between">
                  {escuela.latitude && escuela.longitude ? (
                    <span className="text-xs text-green-600 flex items-center gap-1">
                      <FontAwesomeIcon icon={faLocationDot} className="text-[10px]" />
                      {escuela.latitude.toFixed(4)}, {escuela.longitude.toFixed(4)}
                    </span>
                  ) : (
                    <span className="text-xs text-amber-600 flex items-center gap-1">
                      <FontAwesomeIcon icon={faExclamationTriangle} className="text-[10px]" />
                      Sin ubicación
                    </span>
                  )}
                  <span className="text-xs text-gray-400">
                    {escuela.cct || 'Sin CCT'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {escuelasFiltradas.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            {busqueda ? 'No se encontraron escuelas' : 'No hay escuelas registradas'}
          </div>
        )}

        {/* Modal de formulario */}
        {mostrarFormulario && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[2000] p-3 overflow-y-auto">
            <div className="w-full max-w-4xl max-h-[95vh] overflow-y-auto">
              <FormularioEscuela
                escuela={escuelaSeleccionada}
                onSave={guardarEscuela}
                onCancel={cancelarFormulario}
                posicion={posicion}
                setPosicion={setPosicion}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}