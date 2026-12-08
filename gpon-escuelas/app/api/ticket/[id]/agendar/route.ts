import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'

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

    if (!perfil || !['admin', 'tecnico'].includes(perfil.role)) {
      return NextResponse.json(
        { error: 'Solo admin o técnico pueden programar visitas.' },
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

    return NextResponse.json({ ok: true, ticket: ticketActualizado })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/ticket agendar] Error:', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
