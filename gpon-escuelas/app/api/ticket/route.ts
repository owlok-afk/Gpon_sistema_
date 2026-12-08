import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { encodeCommentWithPhoto } from '@/lib/ticketMedia'

export async function POST(request: Request) {
  try {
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

    if (!perfil || perfil.activo === false) {
      return NextResponse.json({ error: 'Cuenta desactivada o sin perfil.' }, { status: 403 })
    }

    const body = await request.json()
    const { titulo, descripcion, categoria, prioridad, institucion_id, foto } = body

    if (!titulo || String(titulo).trim() === '') {
      return NextResponse.json({ error: 'El título es obligatorio.' }, { status: 400 })
    }

    let comentarioFotoInicial: string | null = null
    if (foto) {
      try {
        comentarioFotoInicial = encodeCommentWithPhoto('Evidencia adjunta al reportar la falla:', String(foto))
      } catch (e) {
        return NextResponse.json(
          { error: e instanceof Error ? e.message : 'Imagen no válida.' },
          { status: 400 }
        )
      }
    }

    // Flujo para usuario escuela: utiliza su propia institución mediante RPC
    if (perfil.role === 'escuela') {
      const { data, error } = await supabase.rpc('crear_incidencia', {
        p_titulo: String(titulo).trim(),
        p_descripcion: descripcion ? String(descripcion).trim() : null,
        p_categoria: categoria || null,
        p_prioridad: prioridad || 'media',
      })

      if (error) {
        console.error('[api/ticket POST] Error RPC:', error)
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      const ticketCreadoId =
        data && typeof data === 'object' && 'id' in data ? Number((data as { id: number }).id) : null
      if (comentarioFotoInicial && ticketCreadoId) {
        await supabaseAdmin.from('ticket_comentarios').insert({
          ticket_id: ticketCreadoId,
          autor_id: user.id,
          autor_rol: 'escuela',
          contenido: comentarioFotoInicial,
          es_interno: false,
        })
      }

      return NextResponse.json({ ok: true, ticket: data }, { status: 201 })
    }

    // Flujo para admin o técnico: requiere seleccionar la institución
    if (!['admin', 'tecnico'].includes(perfil.role)) {
      return NextResponse.json({ error: 'Permisos insuficientes.' }, { status: 403 })
    }

    const instId = institucion_id ? Number(institucion_id) : null
    if (!instId || isNaN(instId)) {
      return NextResponse.json(
        { error: 'Debes seleccionar una institución educativa para el ticket.' },
        { status: 400 }
      )
    }

    const { data: inst } = await supabaseAdmin
      .from('instituciones')
      .select('id')
      .eq('id', instId)
      .maybeSingle()

    if (!inst) {
      return NextResponse.json({ error: 'Institución no encontrada.' }, { status: 404 })
    }

    const year = new Date().getFullYear()
    const { data: ultimos } = await supabaseAdmin
      .from('tickets')
      .select('folio')
      .ilike('folio', `%-${year}-%`)
      .order('id', { ascending: false })
      .limit(20)

    let maxSeq = 0
    for (const row of ultimos || []) {
      const parts = String(row.folio || '').split('-')
      const seq = parseInt(parts[parts.length - 1] || '0', 10)
      if (!isNaN(seq) && seq > maxSeq) maxSeq = seq
    }
    const folio = `INC-${year}-${String(maxSeq + 1).padStart(4, '0')}`

    const { data: ticketNuevo, error: errInsert } = await supabaseAdmin
      .from('tickets')
      .insert({
        folio,
        tipo: 'incidencia',
        institucion_id: instId,
        creado_por: user.id,
        titulo: String(titulo).trim(),
        descripcion: descripcion ? String(descripcion).trim() : null,
        categoria: categoria || null,
        prioridad: ['baja', 'media', 'alta', 'critica'].includes(prioridad) ? prioridad : 'media',
        estado: 'abierto',
        ...(perfil.role === 'tecnico'
          ? { cuadrilla: perfil.full_name || perfil.email || null }
          : {}),
      })
      .select()
      .single()

    if (errInsert) {
      console.error('[api/ticket POST] Error insert admin:', errInsert)
      return NextResponse.json({ error: errInsert.message }, { status: 400 })
    }

    if (comentarioFotoInicial && ticketNuevo?.id) {
      await supabaseAdmin.from('ticket_comentarios').insert({
        ticket_id: ticketNuevo.id,
        autor_id: user.id,
        autor_rol: perfil.role,
        contenido: comentarioFotoInicial,
        es_interno: false,
      })
    }

    return NextResponse.json({ ok: true, ticket: ticketNuevo }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/ticket POST] Error:', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
