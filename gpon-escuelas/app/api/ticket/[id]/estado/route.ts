import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

const ESTADOS_VALIDOS = [
  'abierto',
  'en_revision',
  'programado',
  'en_camino',
  'en_proceso',
  'resuelto',
  'cancelado',
] as const

const ESTADOS_PERMITIDOS_TECNICO = [
  'en_revision',
  'programado',
  'en_camino',
  'en_proceso',
  'resuelto',
] as const

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const ticketId = parseInt(id, 10)
    if (isNaN(ticketId)) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
    }

    const supabase = await getSupabaseServer()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const { data: perfil } = await supabaseAdmin
      .from('profiles')
      .select('role, activo, full_name, email')
      .eq('id', user.id)
      .single()

    if (!perfil || perfil.activo === false || !['admin', 'tecnico'].includes(perfil.role)) {
      return NextResponse.json(
        { error: 'Solo admin o técnico activo pueden cambiar el estado.' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { estado, cuadrilla, comentario, programado_para } = body

    if (!estado || !ESTADOS_VALIDOS.includes(estado)) {
      return NextResponse.json({ error: 'Estado inválido.' }, { status: 400 })
    }

    if (perfil.role === 'tecnico') {
      const { data: ticketExistente } = await supabaseAdmin
        .from('tickets')
        .select('id, cuadrilla, creado_por')
        .eq('id', ticketId)
        .maybeSingle()

      if (!ticketExistente) {
        return NextResponse.json({ error: 'Ticket no encontrado.' }, { status: 404 })
      }

      const c = (ticketExistente.cuadrilla || '').toLowerCase()
      const matchNombre = perfil.full_name ? c.includes(perfil.full_name.toLowerCase()) : false
      const matchEmail = perfil.email ? c.includes(perfil.email.toLowerCase()) : false
      const esPropio = ticketExistente.creado_por === user.id
      if ((!c || (!matchNombre && !matchEmail)) && !esPropio) {
        return NextResponse.json(
          { error: 'Solo puedes actualizar casos asignados o creados por ti.' },
          { status: 403 }
        )
      }
    }

    if (
      perfil.role === 'tecnico' &&
      !ESTADOS_PERMITIDOS_TECNICO.includes(estado)
    ) {
      return NextResponse.json(
        { error: 'Un técnico no puede cancelar ni reabrir un folio a estado abierto.' },
        { status: 403 }
      )
    }

    const update: Record<string, unknown> = {
      estado,
      updated_at: new Date().toISOString(),
    }

    // Solo el administrador puede asignar o modificar la cuadrilla/técnico responsable
    if (perfil.role === 'admin' && cuadrilla !== undefined) {
      update.cuadrilla = cuadrilla || null
    }

    if (perfil.role === 'admin' && programado_para !== undefined) {
      update.programado_para = programado_para || null
    }

    if (estado === 'resuelto') {
      update.resuelto_en = new Date().toISOString()
    } else {
      update.resuelto_en = null
    }

    const { data: ticketActual, error: errUpd } = await supabase
      .from('tickets')
      .update(update)
      .eq('id', ticketId)
      .select()
      .single()

    if (errUpd) {
      console.error('[api/ticket estado] Error update:', errUpd)
      return NextResponse.json({ error: errUpd.message }, { status: 400 })
    }

    if (comentario && comentario.trim() !== '') {
      await supabase.from('ticket_comentarios').insert({
        ticket_id: ticketId,
        autor_id: user.id,
        autor_rol: perfil.role,
        contenido: comentario.trim(),
        es_interno: false,
      })
    }

    await supabase.from('ticket_comentarios').insert({
      ticket_id: ticketId,
      autor_id: user.id,
      autor_rol: perfil.role,
      contenido: `Estado cambiado a "${estado}"`,
      es_interno: true,
    })

    return NextResponse.json({ ok: true, ticket: ticketActual })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/ticket estado] Error:', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}