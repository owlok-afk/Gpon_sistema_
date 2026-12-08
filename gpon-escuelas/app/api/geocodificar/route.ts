import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { geocodificarDireccion } from '@/lib/geocoding'

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServer()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const body = await request.json()
    const { direccion } = body

    if (!direccion || String(direccion).trim() === '') {
      return NextResponse.json({ error: 'La dirección está vacía.' }, { status: 400 })
    }

    let resultados
    try {
      resultados = await geocodificarDireccion(String(direccion), 6)
    } catch {
      return NextResponse.json(
        { error: 'Error al consultar el servicio de geocodificación.' },
        { status: 502 }
      )
    }

    if (resultados.length === 0) {
      return NextResponse.json(
        { error: 'No se encontró la ubicación. Intenta agregar el municipio o el estado.' },
        { status: 404 }
      )
    }

    return NextResponse.json({ ok: true, resultados })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno del servidor'
    console.error('[geocodificar] Error:', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
