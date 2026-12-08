import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

const ESTADOS_REPORTE_VALIDOS = ['enviado', 'revisado', 'observado'] as const

// GET: Detalle de un reporte específico (con validación de pertenencia)
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabaseUser = await getSupabaseServer()
    const {
      data: { user },
    } = await supabaseUser.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const { data: perfil } = await supabaseAdmin
      .from('profiles')
      .select('role, activo')
      .eq('id', user.id)
      .single()

    if (!perfil || perfil.activo === false) {
      return NextResponse.json({ error: 'Cuenta desactivada o sin perfil' }, { status: 403 })
    }

    const { data, error } = await supabaseAdmin
      .from('reportes_uso')
      .select(`
        *,
        institucion:instituciones (
          id,
          nombre,
          cct,
          turno,
          domicilio,
          director,
          telefono,
          profile_id
        )
      `)
      .eq('id', id)
      .single()

    if (error || !data) {
      return NextResponse.json({ error: 'Reporte no encontrado' }, { status: 404 })
    }

    if (perfil.role === 'escuela') {
      const instRel = Array.isArray(data.institucion) ? data.institucion[0] : data.institucion
      const esPropietario = data.created_by === user.id || instRel?.profile_id === user.id
      if (!esPropietario) {
        return NextResponse.json({ error: 'No tienes permiso para ver este reporte.' }, { status: 403 })
      }
    } else if (!['admin', 'tecnico'].includes(perfil.role)) {
      return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 })
    }

    return NextResponse.json({ reporte: data })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error del servidor' }, { status: 500 })
  }
}

// PATCH: Actualizar estado de un reporte (ej. 'revisado')
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabaseUser = await getSupabaseServer()
    const {
      data: { user },
    } = await supabaseUser.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const { data: perfil } = await supabaseAdmin
      .from('profiles')
      .select('role, activo')
      .eq('id', user.id)
      .single()

    if (!perfil || perfil.activo === false || !['admin', 'tecnico'].includes(perfil.role)) {
      return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 })
    }

    const body = await request.json()
    const { estado } = body

    if (!estado || !ESTADOS_REPORTE_VALIDOS.includes(estado)) {
      return NextResponse.json({ error: 'Estado de reporte inválido.' }, { status: 400 })
    }

    const { data, error } = await supabaseAdmin
      .from('reportes_uso')
      .update({ estado, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select(`
        *,
        institucion:instituciones (
          id,
          nombre,
          cct,
          turno,
          domicilio,
          director,
          telefono
        )
      `)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ reporte: data, ok: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error del servidor' }, { status: 500 })
  }
}
