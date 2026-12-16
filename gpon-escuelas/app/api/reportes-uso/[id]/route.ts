import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import {
  encodeObservacionesConRechazo,
  normalizarEstadoReporte,
  stripMotivoRechazo,
} from '@/lib/reporteHelpers'

const ESTADOS_REPORTE_VALIDOS = [
  'enviado',
  'en_revision',
  'aprobado',
  'rechazado',
  'revisado',
  'observado',
] as const

const DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i
const MAX_FOTOS = 8
const MAX_FOTO_CHARS = 3_000_000

// GET: Detalle de un reporte específico (con validación de pertenencia)
export async function GET(
  _request: Request,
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
    } else if (perfil.role !== 'admin') {
      return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 })
    }

    return NextResponse.json({ reporte: data })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error del servidor' },
      { status: 500 }
    )
  }
}

// PATCH: Flujo de revisión del administrador (Enviado -> En revisión -> Aprobado / Rechazado)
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

    if (!perfil || perfil.activo === false || perfil.role !== 'admin') {
      return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 })
    }

    const body = await request.json()
    const { estado, motivo_rechazo } = body as {
      estado?: string
      motivo_rechazo?: string
    }

    if (!estado || !ESTADOS_REPORTE_VALIDOS.includes(estado as (typeof ESTADOS_REPORTE_VALIDOS)[number])) {
      return NextResponse.json({ error: 'Estado de reporte inválido.' }, { status: 400 })
    }

    const { data: actual, error: errActual } = await supabaseAdmin
      .from('reportes_uso')
      .select('id, observaciones')
      .eq('id', id)
      .single()

    if (errActual || !actual) {
      return NextResponse.json({ error: 'Reporte no encontrado.' }, { status: 404 })
    }

    const faseNormalizada = normalizarEstadoReporte(estado)
    let observacionesFinal = actual.observaciones

    if (faseNormalizada === 'rechazado') {
      const motivo = String(motivo_rechazo || '').trim()
      if (motivo.length < 5) {
        return NextResponse.json(
          { error: 'Indica el motivo del rechazo (mínimo 5 caracteres) para que la escuela sepa qué corregir.' },
          { status: 400 }
        )
      }
      observacionesFinal = encodeObservacionesConRechazo(actual.observaciones, motivo) || null
    } else {
      observacionesFinal = stripMotivoRechazo(actual.observaciones) || null
    }

    const { data, error } = await supabaseAdmin
      .from('reportes_uso')
      .update({
        estado: faseNormalizada,
        observaciones: observacionesFinal,
        revisado_por_admin: faseNormalizada === 'aprobado',
        updated_at: new Date().toISOString(),
      })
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
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error del servidor' },
      { status: 500 }
    )
  }
}

// PUT: Permite a la escuela corregir y volver a enviar un reporte rechazado
export async function PUT(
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

    if (!perfil || perfil.activo === false || !['escuela', 'admin'].includes(perfil.role)) {
      return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 })
    }

    const { data: actual, error: errActual } = await supabaseAdmin
      .from('reportes_uso')
      .select(`
        *,
        institucion:instituciones (profile_id)
      `)
      .eq('id', id)
      .single()

    if (errActual || !actual) {
      return NextResponse.json({ error: 'Reporte no encontrado.' }, { status: 404 })
    }

    if (perfil.role === 'escuela') {
      const instRel = Array.isArray(actual.institucion) ? actual.institucion[0] : actual.institucion
      const esPropietario = actual.created_by === user.id || instRel?.profile_id === user.id
      if (!esPropietario) {
        return NextResponse.json({ error: 'No tienes permiso para modificar este reporte.' }, { status: 403 })
      }
    }

    if (normalizarEstadoReporte(actual.estado) !== 'rechazado' && perfil.role !== 'admin') {
      return NextResponse.json(
        { error: 'Solo los reportes rechazados pueden editarse y reenviarse.' },
        { status: 400 }
      )
    }

    const body = await request.json()
    if (!body.ciclo_escolar || !body.periodo || !body.responsable_nombre || !body.reporte_texto) {
      return NextResponse.json(
        { error: 'Faltan campos obligatorios (ciclo escolar, periodo, responsable o redacción).' },
        { status: 400 }
      )
    }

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

    const actualizaciones = {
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
      observaciones: body.observaciones ? stripMotivoRechazo(String(body.observaciones)) || null : null,
      responsable_nombre: String(body.responsable_nombre).trim(),
      responsable_cargo: body.responsable_cargo
        ? String(body.responsable_cargo).trim()
        : 'Director(a) del Plantel',
      estado: 'enviado',
      revisado_por_admin: false,
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabaseAdmin
      .from('reportes_uso')
      .update(actualizaciones)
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
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error del servidor' },
      { status: 500 }
    )
  }
}
