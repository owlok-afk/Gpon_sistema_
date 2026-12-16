import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
}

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

    if (!perfil || perfil.activo === false || !['escuela', 'admin', 'tecnico'].includes(perfil.role)) {
      return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403, headers: NO_CACHE_HEADERS })
    }

    const url = new URL(request.url)
    const ticketIdParam = url.searchParams.get('ticket_id')
    const instIdParam = url.searchParams.get('institucion_id')

    let institucionId = instIdParam ? Number(instIdParam) : null
    const ticketId = ticketIdParam ? Number(ticketIdParam) : null

    // Si es escuela, forzar su propia institución y validar que el ticket le pertenezca
    if (perfil.role === 'escuela') {
      const { data: inst } = await supabaseAdmin
        .from('instituciones')
        .select('id')
        .eq('profile_id', user.id)
        .maybeSingle()

      if (!inst) {
        return NextResponse.json({ codigo: null, ok: true }, { headers: NO_CACHE_HEADERS })
      }
      institucionId = inst.id

      if (ticketId) {
        const { data: tck } = await supabaseAdmin
          .from('tickets')
          .select('institucion_id')
          .eq('id', ticketId)
          .maybeSingle()

        if (!tck || tck.institucion_id !== institucionId) {
          return NextResponse.json({ error: 'No autorizado para este ticket.' }, { status: 403, headers: NO_CACHE_HEADERS })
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

    if (!institucionId && !ticketId) {
      return NextResponse.json({ codigo: null, ok: true }, { headers: NO_CACHE_HEADERS })
    }

    const nowIso = new Date().toISOString()

    async function resolverCodigoVigente<
      T extends { id: number; estado: string; expira_en?: string | null }
    >(candidato: T | null): Promise<T | null> {
      if (!candidato) return null
      if (candidato.estado === 'pendiente' && candidato.expira_en && candidato.expira_en <= nowIso) {
        await supabaseAdmin
          .from('codigos_acceso_tecnico')
          .update({ estado: 'expirado', updated_at: nowIso })
          .eq('id', candidato.id)
          .eq('estado', 'pendiente')
        return null
      }
      return candidato
    }

    if (ticketId) {
      let qTicket = supabaseAdmin
        .from('codigos_acceso_tecnico')
        .select(`
          *,
          institucion:instituciones (id, nombre, cct),
          ticket:tickets (id, folio, titulo)
        `)
        .eq('ticket_id', ticketId)
        .in('estado', ['pendiente', 'validado', 'finalizado'])
        .order('created_at', { ascending: false })
        .limit(1)

      if (institucionId) {
        qTicket = qTicket.eq('institucion_id', institucionId)
      }

      const { data: dataTicket } = await qTicket
      if (dataTicket && dataTicket.length > 0) {
        const vigente = await resolverCodigoVigente(dataTicket[0])
        if (vigente) {
          return NextResponse.json({ codigo: vigente, ok: true }, { headers: NO_CACHE_HEADERS })
        }
      }
    }

    const { data, error } = await supabaseAdmin
      .from('codigos_acceso_tecnico')
      .select(`
        *,
        institucion:instituciones (id, nombre, cct),
        ticket:tickets (id, folio, titulo)
      `)
      .eq('institucion_id', institucionId!)
      .in('estado', ['pendiente', 'validado', 'finalizado'])
      .order('created_at', { ascending: false })
      .limit(1)

    if (error) {
      console.error('Error buscando código activo:', error)
      return NextResponse.json({ error: error.message }, { status: 500, headers: NO_CACHE_HEADERS })
    }

    const codigo = data && data.length > 0 ? await resolverCodigoVigente(data[0]) : null

    return NextResponse.json({ codigo, ok: true }, { headers: NO_CACHE_HEADERS })
  } catch (err: any) {
    console.error('Error en GET /api/acceso-tecnico/activo:', err)
    return NextResponse.json({ error: err.message || 'Error del servidor' }, { status: 500, headers: NO_CACHE_HEADERS })
  }
}
