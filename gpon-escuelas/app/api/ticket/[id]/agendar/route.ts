import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { enviarActualizacionTicketEscuela } from '@/lib/email'

export async function POST(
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

    const { data: perfil } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (!perfil || perfil.role !== 'admin') {
      return NextResponse.json(
        { error: 'Solo un administrador puede programar visitas.' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { descripcion, programado_para, cuadrilla } = body

    if (!programado_para) {
      return NextResponse.json(
        { error: 'La fecha y hora programada es obligatoria.' },
        { status: 400 }
      )
    }

    const update: Record<string, unknown> = {
      estado: 'programado',
      programado_para,
      updated_at: new Date().toISOString(),
    }

    if (cuadrilla !== undefined && String(cuadrilla).trim() !== '') {
      update.cuadrilla = String(cuadrilla).trim()
    }

    const { data: ticketActualizado, error } = await supabase
      .from('tickets')
      .update(update)
      .eq('id', ticketId)
      .select()
      .single()

    if (error) {
      console.error('[api/ticket agendar] Error update:', error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const fechaLegible = new Date(programado_para).toLocaleString('es-MX', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })

    const detalles = [
      `Visita técnica programada para el ${fechaLegible}`,
      cuadrilla && String(cuadrilla).trim() ? `Cuadrilla asignada: ${String(cuadrilla).trim()}` : null,
      descripcion && String(descripcion).trim() ? `Indicaciones: ${String(descripcion).trim()}` : null,
    ]
      .filter(Boolean)
      .join(' · ')

    await supabase.from('ticket_comentarios').insert({
      ticket_id: ticketId,
      autor_id: user.id,
      autor_rol: perfil.role,
      contenido: detalles,
      es_interno: false,
    })

    try {
      if (ticketActualizado?.institucion_id) {
        const { data: inst } = await supabaseAdmin
          .from('instituciones')
          .select('nombre, correo, profile_id')
          .eq('id', ticketActualizado.institucion_id)
          .maybeSingle()

        let correoDest = inst?.correo ? String(inst.correo).trim() : ''
        if (!correoDest && inst?.profile_id) {
          const { data: profEsc } = await supabaseAdmin
            .from('profiles')
            .select('email')
            .eq('id', inst.profile_id)
            .maybeSingle()
          correoDest = profEsc?.email || ''
        }

        if (correoDest) {
          await enviarActualizacionTicketEscuela({
            destinatario: correoDest,
            nombreInstitucion: inst?.nombre || 'Plantel Escolar',
            folio: ticketActualizado.folio,
            titulo: ticketActualizado.titulo,
            nuevoEstado: 'programado',
            programadoPara: ticketActualizado.programado_para,
            comentario: descripcion ? String(descripcion).trim() : null,
          })
        }
      }
    } catch (errMail) {
      console.warn('[api/ticket agendar] Aviso por correo omitido:', errMail)
    }

    return NextResponse.json({ ok: true, ticket: ticketActualizado })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/ticket agendar] Error:', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
