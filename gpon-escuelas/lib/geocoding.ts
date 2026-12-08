export interface ResultadoGeocodificacion {
  lat: number
  lng: number
  displayName: string
  tipo: string
  importancia: number
}

/**
 * Consulta Nominatim (OpenStreetMap) restringido a México para convertir
 * una dirección textual en coordenadas aproximadas.
 */
export async function geocodificarDireccion(
  direccion: string,
  limit = 6
): Promise<ResultadoGeocodificacion[]> {
  let query = String(direccion || '').trim()
  if (!query) return []

  if (!/m[eé]xico/i.test(query)) {
    query += ', México'
  }

  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=${limit}&addressdetails=1&countrycodes=mx&q=${encodeURIComponent(query)}`

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'GPON-Escuelas/1.0 (soporte@gpontelecom.mx)',
      'Accept-Language': 'es',
    },
    signal: AbortSignal.timeout(4500),
    next: { revalidate: 3600 },
  })

  if (!res.ok) {
    throw new Error(`Nominatim respondió con estado ${res.status}`)
  }

  const data: unknown = await res.json()
  if (!Array.isArray(data) || data.length === 0) return []

  return data
    .map((raw) => {
      const r = raw as Record<string, unknown>
      return {
        lat: parseFloat(String(r.lat ?? '')),
        lng: parseFloat(String(r.lon ?? '')),
        displayName: String(r.display_name || ''),
        tipo: String(r.type || ''),
        importancia: Number(r.importance || 0),
      }
    })
    .filter((r) => !Number.isNaN(r.lat) && !Number.isNaN(r.lng))
}

/**
 * Intento tolerante a fallos para obtener el mejor punto GPS durante
 * procesos automáticos como la aprobación de solicitudes.
 */
export async function geocodificarMejorResultado(
  direccion: string | null | undefined
): Promise<ResultadoGeocodificacion | null> {
  if (!direccion || !String(direccion).trim()) return null
  const limpia = String(direccion).split('· Ref/Maps:')[0].trim()
  if (!limpia || /^Ubicaci[oó]n pendiente/i.test(limpia)) return null
  try {
    const resultados = await geocodificarDireccion(limpia, 1)
    return resultados[0] ?? null
  } catch (err) {
    console.warn('[geocoding] No se pudo geocodificar automáticamente:', err)
    return null
  }
}
