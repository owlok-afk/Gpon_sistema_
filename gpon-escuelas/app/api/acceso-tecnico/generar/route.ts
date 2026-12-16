import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

function generarCodigoAleatorio(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

export const dynamic = 'force-dynamic'
export const revalidate = 0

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

    if (!perfil || perfil.activo === false || !['escuela', 'admin', 'tecnico'].includes(perfil.role)) {
      return NextResponse.json({ error: 'Permisos insuficientes.' }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    let institucionId = body.institucion_id ? Number(body.institucion_id) : null
    let ticketId = body.ticket_id ? Number(body.ticket_id) : null

    // Si es escuela, forzar siempre su propia institución y validar pertenencia del ticket
    if (perfil.role === 'escuela') {
      const { data: inst } = await supabaseAdmin
        .from('instituciones')
        .select('id')
        .eq('profile_id', user.id)
        .maybeSingle()

      if (!inst) {
        return NextResponse.json(
          { error: 'No se encontró la institución vinculada para generar el código.' },
          { status: 403 }
        )
      }
      institucionId = inst.id

      if (ticketId) {
        const { data: tck } = await supabaseAdmin
          .from('tickets')
          .select('institucion_id')
          .eq('id', ticketId)
          .maybeSingle()

        if (!tck || tck.institucion_id !== institucionId) {
          return NextResponse.json(
            { error: 'No estás autorizado para generar pases sobre este reporte.' },
            { status: 403 }
          )
        }
      }
    } else if (!institucionId && ticketId) {
      const { data: tck } = await supabaseAdmin
        .from('tickets')
        .select('institucion_id')
        .eq('id', ticketId)
        .maybeSingle()

      if (tck && tck.institucion_id) institucionId = tck.institucion_id
    }

    if (!institucionId) {
      return NextResponse.json(
        { error: 'No se encontró la institución vinculada para generar el código.' },
        { status: 400 }
      )
    }

    if (!ticketId) {
      const { data: ticketActivo } = await supabaseAdmin
        .from('tickets')
        .select('id')
        .eq('institucion_id', institucionId)
        .in('estado', ['abierto', 'programado', 'en_camino', 'en_revision'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (ticketActivo) {
        ticketId = ticketActivo.id
      }
    }

    if (!ticketId) {
      return NextResponse.json(
        { error: 'El pase QR/OTP debe estar vinculado a un reporte activo.' },
        { status: 400 }
      )
    }

    // Cancelar cualquier código anterior pendiente del ticket (y pendientes vencidos del plantel)
    const nowIso = new Date().toISOString()
    await supabaseAdmin
      .from('codigos_acceso_tecnico')
      .update({ estado: 'cancelado', updated_at: nowIso })
      .eq('ticket_id', ticketId)
      .eq('estado', 'pendiente')

    await supabaseAdmin
      .from('codigos_acceso_tecnico')
      .update({ estado: 'expirado', updated_at: nowIso })
      .eq('institucion_id', institucionId)
      .eq('estado', 'pendiente')
      .lte('expira_en', nowIso)

    let codigo = generarCodigoAleatorio()
    let intentos = 0
    while (intentos < 12) {
      const { data: existentes } = await supabaseAdmin
        .from('codigos_acceso_tecnico')
        .select('id')
        .eq('codigo', codigo)
        .in('estado', ['pendiente', 'validado'])
        .limit(1)

      if (!existentes || existentes.length === 0) break
      codigo = generarCodigoAleatorio()
      intentos++
    }

    const expiraEn = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString()

    const { data: nuevoCodigo, error: insertError } = await supabaseAdmin
      .from('codigos_acceso_tecnico')
      .insert([
        {
          codigo,
          institucion_id: institucionId,
          ticket_id: ticketId,
          creado_por: user.id,
          estado: 'pendiente',
          expira_en: expiraEn,
        },
      ])
      .select(`
        *,
        institucion:instituciones (id, nombre, cct),
        ticket:tickets (id, folio, titulo)
      `)
      .single()

    if (insertError) {
      console.error('Error insertando código de acceso:', insertError)
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    return NextResponse.json({
      ok: true,
      codigo: nuevoCodigo,
    })
  } catch (err: any) {
    console.error('Error inesperado en generar codigo acceso:', err)
    return NextResponse.json({ error: err.message || 'Error del servidor' }, { status: 500 })
  }
}
