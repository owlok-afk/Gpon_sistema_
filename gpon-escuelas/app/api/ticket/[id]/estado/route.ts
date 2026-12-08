import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { encodeCommentWithPhoto } from '@/lib/ticketMedia'
import {
  enviarActualizacionTicketEscuela,
  enviarAvisoAsignacionTicket,
} from '@/lib/email'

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
    const { estado, cuadrilla, comentario, programado_para, foto } = body

    if (!estado || !ESTADOS_VALIDOS.includes(estado)) {
      return NextResponse.json({ error: 'Estado inválido.' }, { status: 400 })
    }

    let comentarioFinal = ''
    if (comentario || foto) {
      try {
        comentarioFinal = encodeCommentWithPhoto(comentario || '', foto ? String(foto) : null)
      } catch (e) {
        return NextResponse.json(
          { error: e instanceof Error ? e.message : 'Imagen no válida.' },
          { status: 400 }
        )
      }
    }

    const { data: ticketExistente } = await supabaseAdmin
      .from('tickets')
      .select('id, folio, titulo, prioridad, estado, cuadrilla, creado_por, institucion_id')
      .eq('id', ticketId)
      .maybeSingle()

    if (!ticketExistente) {
      return NextResponse.json({ error: 'Ticket no encontrado.' }, { status: 404 })
    }

    if (perfil.role === 'tecnico') {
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

    if (comentarioFinal) {
      await supabase.from('ticket_comentarios').insert({
        ticket_id: ticketId,
        autor_id: user.id,
        autor_rol: perfil.role,
        contenido: comentarioFinal,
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

    // Notificaciones por correo sin bloquear respuesta si SMTP falla
    try {
      const instData = ticketActual.institucion_id
        ? (
            await supabaseAdmin
              .from('instituciones')
              .select('nombre, correo, profile_id')
              .eq('id', ticketActual.institucion_id)
              .maybeSingle()
          ).data
        : null

      const nuevaCuadrilla = String(ticketActual.cuadrilla || '').trim()
      if (
        perfil.role === 'admin' &&
        nuevaCuadrilla &&
        nuevaCuadrilla !== String(ticketExistente.cuadrilla || '').trim()
      ) {
        const { data: tecnicos } = await supabaseAdmin
          .from('profiles')
          .select('full_name, email')
          .eq('role', 'tecnico')
          .eq('activo', true)

        const qLower = nuevaCuadrilla.toLowerCase()
        const tecDestino = (tecnicos || []).find(
          (t) =>
            (t.full_name && qLower.includes(t.full_name.toLowerCase())) ||
            (t.email && qLower.includes(t.email.toLowerCase()))
        )
        if (tecDestino?.email) {
          await enviarAvisoAsignacionTicket({
            destinatario: tecDestino.email,
            nombreTecnico: tecDestino.full_name || tecDestino.email,
            folio: ticketActual.folio,
            titulo: ticketActual.titulo,
            plantel: instData?.nombre || 'Plantel educativo',
            prioridad: ticketActual.prioridad,
          })
        }
      }

      if (
        estado !== ticketExistente.estado &&
        ['programado', 'resuelto'].includes(estado) &&
        instData
      ) {
        let correoEscuela = instData.correo ? String(instData.correo).trim() : ''
        if (!correoEscuela && instData.profile_id) {
          const { data: profEsc } = await supabaseAdmin
            .from('profiles')
            .select('email')
            .eq('id', instData.profile_id)
            .maybeSingle()
          correoEscuela = profEsc?.email || ''
        }
        if (correoEscuela) {
          await enviarActualizacionTicketEscuela({
            destinatario: correoEscuela,
            nombreInstitucion: instData.nombre || 'Plantel Escolar',
            folio: ticketActual.folio,
            titulo: ticketActual.titulo,
            nuevoEstado: estado,
            programadoPara: ticketActual.programado_para,
            comentario: comentario ? String(comentario).trim() : null,
          })
        }
      }
    } catch (errMail) {
      console.warn('[api/ticket estado] Aviso por correo omitido:', errMail)
    }

    return NextResponse.json({ ok: true, ticket: ticketActual })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/ticket estado] Error:', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}