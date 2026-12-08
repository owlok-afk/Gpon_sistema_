import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { checkRateLimit, getClientIp } from '@/lib/rateLimit'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CCT_RE = /^[A-Z0-9-]{6,20}$/

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`solicitud:${ip}`, 6, 15 * 60 * 1000)
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Demasiadas solicitudes desde tu red. Intenta de nuevo en ${rl.retryAfterSeconds} segundos.`,
        },
        { status: 429 }
      )
    }

    const body = await request.json()

    const {
      nombre_institucion,
      cct,
      correo,
      director,
      telefono,
      domicilio,
      matricula,
      año_ejecucion,
      presidente_asociacion,
      telefono_asociacion,
      ciclo_escolar,
      zona_escolar,
      turno,
    } = body

    const nombreClean = String(nombre_institucion || '').trim()
    const cctClean = String(cct || '').trim().toUpperCase()
    const correoClean = String(correo || '').trim().toLowerCase()

    if (!nombreClean || !cctClean || !correoClean) {
      return NextResponse.json(
        { error: 'Faltan campos obligatorios: nombre, CCT y correo.' },
        { status: 400 }
      )
    }

    if (!EMAIL_RE.test(correoClean)) {
      return NextResponse.json(
        { error: 'Ingresa un correo electrónico válido.' },
        { status: 400 }
      )
    }

    if (!CCT_RE.test(cctClean)) {
      return NextResponse.json(
        { error: 'La clave CCT debe tener entre 6 y 20 caracteres alfanuméricos sin espacios.' },
        { status: 400 }
      )
    }

    // Evitar solicitudes duplicadas o planteles/cuentas ya vinculados
    const [{ data: pendienteExistente }, { data: cuentaExistente }, { data: instVinculada }] =
      await Promise.all([
        supabaseAdmin
          .from('solicitudes')
          .select('id')
          .eq('estado', 'pendiente')
          .or(`cct.eq.${cctClean},correo.eq.${correoClean}`)
          .limit(1)
          .maybeSingle(),
        supabaseAdmin
          .from('profiles')
          .select('id')
          .eq('email', correoClean)
          .limit(1)
          .maybeSingle(),
        supabaseAdmin
          .from('instituciones')
          .select('id, profile_id, estado_vinculacion')
          .eq('cct', cctClean)
          .limit(1)
          .maybeSingle(),
      ])

    if (pendienteExistente) {
      return NextResponse.json(
        { error: 'Ya existe una solicitud pendiente en revisión para este CCT o correo.' },
        { status: 409 }
      )
    }

    if (cuentaExistente) {
      return NextResponse.json(
        {
          error:
            'Este correo ya tiene una cuenta registrada. Si olvidaste tu acceso, utiliza Recuperar contraseña.',
        },
        { status: 409 }
      )
    }

    if (instVinculada && instVinculada.profile_id && instVinculada.estado_vinculacion === 'vinculada') {
      return NextResponse.json(
        {
          error:
            'Esta institución ya se encuentra vinculada al sistema. Inicia sesión o contacta al administrador.',
        },
        { status: 409 }
      )
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    const { data, error } = await supabase.rpc('crear_solicitud', {
      p_nombre_institucion: nombreClean,
      p_cct: cctClean,
      p_correo: correoClean,
      p_director: director ? String(director).trim() : null,
      p_telefono: telefono ? String(telefono).trim() : null,
      p_domicilio: domicilio ? String(domicilio).trim() : null,
      p_matricula: matricula ?? null,
      p_año_ejecucion: año_ejecucion ?? null,
      p_presidente_asociacion: presidente_asociacion ? String(presidente_asociacion).trim() : null,
      p_telefono_asociacion: telefono_asociacion ? String(telefono_asociacion).trim() : null,
      p_ciclo_escolar: ciclo_escolar ? String(ciclo_escolar).trim() : null,
      p_zona_escolar: zona_escolar ? String(zona_escolar).trim() : null,
      p_turno: turno ? String(turno).trim() : null,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ ok: true, solicitud: data }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno del servidor'
    console.error('[api/solicitud] Error:', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}