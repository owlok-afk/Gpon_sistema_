import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { enviarCredenciales } from '@/lib/email'
import { geocodificarMejorResultado } from '@/lib/geocoding'

function generarPasswordTemporal(): string {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const numeros = '23456789'
  const simbolos = '!@#$%'
  let pwd = ''
  for (let i = 0; i < 4; i++) pwd += letras[Math.floor(Math.random() * letras.length)]
  for (let i = 0; i < 3; i++) pwd += numeros[Math.floor(Math.random() * numeros.length)]
  for (let i = 0; i < 3; i++) pwd += letras[Math.floor(Math.random() * letras.length)].toLowerCase()
  pwd += simbolos[Math.floor(Math.random() * simbolos.length)]
  pwd += numeros[Math.floor(Math.random() * numeros.length)]
  return pwd
}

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

    if (!perfil || perfil.activo === false || perfil.role !== 'admin') {
      return NextResponse.json(
        { error: 'Solo un administrador activo puede aprobar solicitudes.' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { solicitudId, nota } = body

    if (!solicitudId) {
      return NextResponse.json({ error: 'Falta solicitudId' }, { status: 400 })
    }

    const { data: solicitud, error: errSol } = await supabaseAdmin
      .from('solicitudes')
      .select('*')
      .eq('id', solicitudId)
      .single()

    if (errSol || !solicitud) {
      return NextResponse.json({ error: 'Solicitud no encontrada' }, { status: 404 })
    }

    if (solicitud.estado !== 'pendiente') {
      return NextResponse.json(
        { error: `Esta solicitud ya fue ${solicitud.estado}.` },
        { status: 400 }
      )
    }

    const correoNormalizado = String(solicitud.correo || '').trim().toLowerCase()
    const cctNormalizado = String(solicitud.cct || '').trim().toUpperCase()

    const { data: perfilExistenteCorreo } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('email', correoNormalizado)
      .maybeSingle()

    if (perfilExistenteCorreo) {
      return NextResponse.json(
        { error: 'Ya existe una cuenta con ese correo en el sistema.' },
        { status: 400 }
      )
    }

    const { data: instExistente } = await supabaseAdmin
      .from('instituciones')
      .select('*')
      .eq('cct', cctNormalizado)
      .maybeSingle()

    if (instExistente && instExistente.profile_id) {
      return NextResponse.json(
        {
          error: `La institución con CCT ${cctNormalizado} ya está vinculada a otro usuario. Verifica en Instituciones antes de aprobar.`,
        },
        { status: 409 }
      )
    }

    const passwordTemporal = generarPasswordTemporal()

    const { data: authData, error: errAuth } = await supabaseAdmin.auth.admin.createUser({
      email: correoNormalizado,
      password: passwordTemporal,
      email_confirm: true,
      user_metadata: {
        full_name: solicitud.director || solicitud.nombre_institucion,
        role: 'escuela',
      },
    })

    if (errAuth) {
      console.error('[aprobar] Error creando usuario:', errAuth)
      const yaRegistrado = /already.*registered|already.*exists/i.test(errAuth.message)
      return NextResponse.json(
        {
          error: yaRegistrado
            ? 'Ya existe una cuenta con ese correo en el sistema.'
            : 'Error al crear el usuario: ' + errAuth.message,
        },
        { status: yaRegistrado ? 400 : 500 }
      )
    }

    const nuevoUserId = authData.user.id

    const { error: errPerfil } = await supabaseAdmin.from('profiles').upsert(
      {
        id: nuevoUserId,
        email: correoNormalizado,
        full_name: solicitud.director || solicitud.nombre_institucion,
        role: 'escuela',
        telefono: solicitud.telefono || null,
        activo: true,
      },
      { onConflict: 'id' }
    )

    if (errPerfil) {
      console.error('[aprobar] Error guardando perfil:', errPerfil)
      await supabaseAdmin.auth.admin.deleteUser(nuevoUserId)
      return NextResponse.json(
        { error: 'Error al crear el perfil de usuario: ' + errPerfil.message },
        { status: 500 }
      )
    }

    // Intentar obtener coordenadas GPS automáticamente si la escuela aún no las tiene
    const coordenadasAuto =
      (!instExistente?.latitude || !instExistente?.longitude) && solicitud.domicilio
        ? await geocodificarMejorResultado(solicitud.domicilio)
        : null

    let institucionId: number
    let geocodificada = Boolean(instExistente?.latitude && instExistente?.longitude)

    if (instExistente) {
      const updateInst: Record<string, unknown> = {
        profile_id: nuevoUserId,
        estado_vinculacion: 'vinculada',
        fecha_solicitud: solicitud.created_at,
        fecha_vinculacion: new Date().toISOString(),
        correo: correoNormalizado,
        nombre: instExistente.nombre || solicitud.nombre_institucion,
        domicilio: instExistente.domicilio || solicitud.domicilio || null,
        director: instExistente.director || solicitud.director || null,
        telefono: instExistente.telefono || solicitud.telefono || null,
        matricula: instExistente.matricula ?? solicitud.matricula ?? null,
        año_ejecucion: instExistente.año_ejecucion ?? solicitud.año_ejecucion ?? null,
        presidente_asociacion:
          instExistente.presidente_asociacion || solicitud.presidente_asociacion || null,
        telefono_asociacion:
          instExistente.telefono_asociacion || solicitud.telefono_asociacion || null,
        ciclo_escolar: instExistente.ciclo_escolar || solicitud.ciclo_escolar || null,
        zona_escolar: instExistente.zona_escolar || solicitud.zona_escolar || null,
        turno: instExistente.turno || solicitud.turno || null,
      }

      if (coordenadasAuto && (!instExistente.latitude || !instExistente.longitude)) {
        updateInst.latitude = coordenadasAuto.lat
        updateInst.longitude = coordenadasAuto.lng
        geocodificada = true
      }

      const { error: errUpd } = await supabaseAdmin
        .from('instituciones')
        .update(updateInst)
        .eq('id', instExistente.id)

      if (errUpd) {
        console.error('[aprobar] Error actualizando institución:', errUpd)
        await supabaseAdmin.auth.admin.deleteUser(nuevoUserId)
        return NextResponse.json(
          { error: 'Error al vincular la institución existente: ' + errUpd.message },
          { status: 500 }
        )
      }
      institucionId = instExistente.id
    } else {
      if (coordenadasAuto) geocodificada = true

      const { data: instNueva, error: errIns } = await supabaseAdmin
        .from('instituciones')
        .insert({
          nombre: solicitud.nombre_institucion,
          domicilio: solicitud.domicilio,
          matricula: solicitud.matricula,
          cct: cctNormalizado,
          director: solicitud.director,
          telefono: solicitud.telefono,
          correo: correoNormalizado,
          año_ejecucion: solicitud.año_ejecucion,
          presidente_asociacion: solicitud.presidente_asociacion,
          telefono_asociacion: solicitud.telefono_asociacion,
          ciclo_escolar: solicitud.ciclo_escolar,
          zona_escolar: solicitud.zona_escolar,
          turno: solicitud.turno,
          latitude: coordenadasAuto?.lat ?? null,
          longitude: coordenadasAuto?.lng ?? null,
          profile_id: nuevoUserId,
          estado_vinculacion: 'vinculada',
          fecha_solicitud: solicitud.created_at,
          fecha_vinculacion: new Date().toISOString(),
        })
        .select()
        .single()

      if (errIns) {
        console.error('[aprobar] Error creando institución:', errIns)
        await supabaseAdmin.auth.admin.deleteUser(nuevoUserId)
        return NextResponse.json(
          { error: 'Error al crear la institución: ' + errIns.message },
          { status: 500 }
        )
      }
      institucionId = instNueva.id
    }

    await supabaseAdmin
      .from('solicitudes')
      .update({
        estado: 'aprobada',
        notas_admin: nota || null,
        aprobada_por: user.id,
        aprobada_en: new Date().toISOString(),
        institucion_id: institucionId,
        profile_id_creado: nuevoUserId,
      })
      .eq('id', solicitudId)

    try {
      await enviarCredenciales({
        destinatario: correoNormalizado,
        nombreInstitucion: solicitud.nombre_institucion,
        correoAcceso: correoNormalizado,
        passwordTemporal,
      })
    } catch (errCorreo) {
      console.error('[aprobar] Error enviando correo:', errCorreo)
      return NextResponse.json({
        ok: true,
        aviso:
          'La solicitud fue aprobada, pero no se pudo enviar el correo. Entrega las credenciales manualmente o revisa SMTP.',
        correoAcceso: correoNormalizado,
        passwordTemporal,
        institucionId,
        geocodificada,
      })
    }

    return NextResponse.json({
      ok: true,
      correoAcceso: correoNormalizado,
      passwordTemporal,
      institucionId,
      geocodificada,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno'
    console.error('[aprobar] Error general:', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}