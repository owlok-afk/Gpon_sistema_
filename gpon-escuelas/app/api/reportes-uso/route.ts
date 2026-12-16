import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

const DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i
const MAX_FOTOS = 8
const MAX_FOTO_CHARS = 3_000_000

// GET: Obtener reportes de uso semestral
export async function GET(request: Request) {
  try {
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

    if (!perfil || perfil.activo === false || !['admin', 'escuela'].includes(perfil.role)) {
      return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 })
    }

    const url = new URL(request.url)
    const ciclo = url.searchParams.get('ciclo')
    const periodo = url.searchParams.get('periodo')

    let query = supabaseAdmin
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
          telefono
        )
      `)
      .order('created_at', { ascending: false })

    if (ciclo) query = query.eq('ciclo_escolar', ciclo)
    if (periodo) query = query.eq('periodo', periodo)

    if (perfil.role === 'escuela') {
      const { data: inst } = await supabaseAdmin
        .from('instituciones')
        .select('id')
        .eq('profile_id', user.id)
        .maybeSingle()

      if (inst) {
        query = query.or(`created_by.eq.${user.id},institucion_id.eq.${inst.id}`)
      } else {
        query = query.eq('created_by', user.id)
      }
    }

    const { data, error } = await query

    if (error) {
      console.error('Error al obtener reportes_uso:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ reportes: data || [] })
  } catch (err: unknown) {
    console.error('Error inesperado en GET reportes_uso:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error del servidor' },
      { status: 500 }
    )
  }
}

// POST: Crear nuevo reporte semestral de uso
export async function POST(request: Request) {
  try {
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

    if (!perfil || perfil.activo === false || !['admin', 'escuela'].includes(perfil.role)) {
      return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 })
    }

    const body = await request.json()

    // Para escuela, forzar SIEMPRE su propia institución vinculada
    let institucionId: number | null = null
    if (perfil.role === 'escuela') {
      const { data: inst } = await supabaseAdmin
        .from('instituciones')
        .select('id')
        .eq('profile_id', user.id)
        .maybeSingle()
      if (!inst) {
        return NextResponse.json(
          { error: 'Tu usuario no tiene una institución vinculada.' },
          { status: 403 }
        )
      }
      institucionId = inst.id
    } else if (body.institucion_id) {
      institucionId = Number(body.institucion_id) || null
    }

    if (!body.ciclo_escolar || !body.periodo || !body.responsable_nombre || !body.reporte_texto) {
      return NextResponse.json(
        { error: 'Faltan campos obligatorios (ciclo escolar, periodo, nombre del responsable o redacción del reporte).' },
        { status: 400 }
      )
    }

    // Validar imágenes adjuntas
    let fotosValidadas: string[] = []
    if (Array.isArray(body.fotos)) {
      if (body.fotos.length > MAX_FOTOS) {
        return NextResponse.json(
          { error: `Máximo ${MAX_FOTOS} fotografías permitidas por reporte.` },
          { status: 400 }
        )
      }
      for (const item of body.fotos) {
        if (typeof item !== 'string' || !DATA_IMAGE_RE.test(item) || item.length > MAX_FOTO_CHARS) {
          return NextResponse.json(
            { error: 'Una o más imágenes tienen formato no válido o exceden el tamaño permitido.' },
            { status: 400 }
          )
        }
      }
      fotosValidadas = body.fotos
    }

    const nuevoReporte = {
      institucion_id: institucionId,
      created_by: user.id,
      ciclo_escolar: String(body.ciclo_escolar).trim(),
      periodo: String(body.periodo).trim(),
      reporte_texto: String(body.reporte_texto).trim(),
      fotos: fotosValidadas,
      calidad_servicio: ['excelente', 'buena', 'regular', 'deficiente'].includes(body.calidad_servicio)
        ? body.calidad_servicio
        : 'buena',
      estabilidad: ['sin_interrupciones', 'interrupciones_leves', 'frecuentes'].includes(body.estabilidad)
        ? body.estabilidad
        : 'sin_interrupciones',
      velocidad_suficiente: ['si', 'parcial', 'no'].includes(body.velocidad_suficiente)
        ? body.velocidad_suficiente
        : 'si',
      usuarios_concurrentes: Number(body.usuarios_concurrentes) || 0,
      dispositivos_laboratorio: Number(body.dispositivos_laboratorio) || 0,
      dispositivos_administrativos: Number(body.dispositivos_administrativos) || 0,
      dispositivos_aulas: Number(body.dispositivos_aulas) || 0,
      dispositivos_moviles: Number(body.dispositivos_moviles) || 0,
      ampliacion_cobertura: Boolean(body.ampliacion_cobertura),
      areas_mejora: body.areas_mejora ? String(body.areas_mejora).trim() : null,
      observaciones: body.observaciones ? String(body.observaciones).trim() : null,
      responsable_nombre: String(body.responsable_nombre).trim(),
      responsable_cargo: body.responsable_cargo ? String(body.responsable_cargo).trim() : 'Director(a) del Plantel',
      estado: 'enviado',
    }

    const { data, error } = await supabaseAdmin
      .from('reportes_uso')
      .insert([nuevoReporte])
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
      console.error('Error al insertar reporte_uso:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ reporte: data, ok: true })
  } catch (err: unknown) {
    console.error('Error inesperado en POST reportes_uso:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error del servidor' },
      { status: 500 }
    )
  }
}
