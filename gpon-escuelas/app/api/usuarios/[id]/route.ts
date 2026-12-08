import { NextResponse } from 'next/server'
import { getSupabaseServer } from '@/lib/supabaseServer'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// PATCH / PUT: Actualizar usuario (rol, nombre, teléfono, activo, contraseña)
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params

    if (!id) {
      return NextResponse.json({ error: 'Falta ID de usuario' }, { status: 400 })
    }

    const supabaseUser = await getSupabaseServer()
    const {
      data: { user },
    } = await supabaseUser.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const { data: perfil } = await supabaseUser
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (perfil?.role !== 'admin') {
      return NextResponse.json(
        { error: 'Solo un administrador puede modificar usuarios.' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { email, full_name, role, telefono, activo, password, institucionId } = body

    const updateFields: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    let correoNuevoNormalizado: string | null = null
    if (email !== undefined) {
      const correoLimpio = String(email).trim().toLowerCase()
      if (!correoLimpio || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) {
        return NextResponse.json(
          { error: 'El correo electrónico no tiene un formato válido.' },
          { status: 400 }
        )
      }

      const { data: usuarioActual } = await supabaseAdmin
        .from('profiles')
        .select('email')
        .eq('id', id)
        .single()

      if (usuarioActual && usuarioActual.email.toLowerCase() !== correoLimpio) {
        const { data: yaExiste } = await supabaseAdmin
          .from('profiles')
          .select('id')
          .eq('email', correoLimpio)
          .neq('id', id)
          .maybeSingle()

        if (yaExiste) {
          return NextResponse.json(
            { error: 'Ya existe otro usuario registrado con ese correo electrónico.' },
            { status: 400 }
          )
        }
        correoNuevoNormalizado = correoLimpio
        updateFields.email = correoLimpio
      }
    }

    if (full_name !== undefined) updateFields.full_name = full_name.trim()
    if (role !== undefined && ['admin', 'tecnico', 'escuela'].includes(role)) {
      updateFields.role = role
    }
    if (telefono !== undefined) {
      updateFields.telefono = telefono ? telefono.trim() : null
    }
    if (activo !== undefined) updateFields.activo = !!activo

    // Si cambió el correo, actualizar primero en Supabase Auth
    if (correoNuevoNormalizado) {
      const { error: errEmailAuth } = await supabaseAdmin.auth.admin.updateUserById(id, {
        email: correoNuevoNormalizado,
        email_confirm: true,
      })
      if (errEmailAuth) {
        console.error('[usuarios/[id] PATCH] Error actualizando correo en auth:', errEmailAuth)
        return NextResponse.json(
          { error: 'No se pudo actualizar el correo en autenticación: ' + errEmailAuth.message },
          { status: 400 }
        )
      }
    }

    // Actualizar en tabla profiles
    const { data: updatedProfile, error: errUpdate } = await supabaseAdmin
      .from('profiles')
      .update(updateFields)
      .eq('id', id)
      .select()
      .single()

    if (errUpdate) {
      console.error('[usuarios/[id] PATCH] Error actualizando perfil:', errUpdate)
      return NextResponse.json({ error: errUpdate.message }, { status: 500 })
    }

    // Si cambió el correo y tiene institución vinculada, sincronizar correo en instituciones
    if (correoNuevoNormalizado) {
      await supabaseAdmin
        .from('instituciones')
        .update({ correo: correoNuevoNormalizado, updated_at: new Date().toISOString() })
        .eq('profile_id', id)
    }

    // Si se especificó cambio de institución vinculada
    if (institucionId !== undefined) {
      // Desvincular previas
      await supabaseAdmin
        .from('instituciones')
        .update({ profile_id: null, estado_vinculacion: 'no_vinculada' })
        .eq('profile_id', id)

      if (institucionId) {
        await supabaseAdmin
          .from('instituciones')
          .update({
            profile_id: id,
            estado_vinculacion: 'vinculada',
            fecha_vinculacion: new Date().toISOString(),
          })
          .eq('id', institucionId)
      }
    }

    // Actualizar metadata o contraseña en auth si aplica
    const authUpdatePayload: Record<string, unknown> = {}
    if (full_name !== undefined || role !== undefined) {
      authUpdatePayload.user_metadata = {
        full_name: updateFields.full_name ?? updatedProfile.full_name,
        role: updateFields.role ?? updatedProfile.role,
      }
    }
    if (password && password.trim().length >= 6) {
      authUpdatePayload.password = password.trim()
    }
    if (activo !== undefined) {
      authUpdatePayload.ban_duration = activo ? 'none' : '876000h'
    }

    if (Object.keys(authUpdatePayload).length > 0) {
      const { error: errAuthUpd } = await supabaseAdmin.auth.admin.updateUserById(
        id,
        authUpdatePayload
      )
      if (errAuthUpd) {
        console.error('[usuarios/[id] PATCH] Error actualizando auth:', errAuthUpd)
      }
    }

    return NextResponse.json({ ok: true, data: updatedProfile })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno del servidor'
    console.error('[usuarios/[id] PATCH]', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

// DELETE: Eliminar usuario de Auth y de Profiles
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params

    if (!id) {
      return NextResponse.json({ error: 'Falta ID de usuario' }, { status: 400 })
    }

    const supabaseUser = await getSupabaseServer()
    const {
      data: { user },
    } = await supabaseUser.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const { data: perfil } = await supabaseUser
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (perfil?.role !== 'admin') {
      return NextResponse.json(
        { error: 'Solo un administrador puede eliminar usuarios.' },
        { status: 403 }
      )
    }

    if (user.id === id) {
      return NextResponse.json(
        { error: 'No puedes eliminar tu propia cuenta de administrador.' },
        { status: 400 }
      )
    }

    // 0. Desvincular instituciones asociadas a este usuario
    await supabaseAdmin
      .from('instituciones')
      .update({ profile_id: null, estado_vinculacion: 'no_vinculada' })
      .eq('profile_id', id)

    // 1. Eliminar de profiles
    const { error: errProf } = await supabaseAdmin
      .from('profiles')
      .delete()
      .eq('id', id)

    if (errProf) {
      console.error('[usuarios/[id] DELETE] Error eliminando perfil:', errProf)
      return NextResponse.json({ error: errProf.message }, { status: 500 })
    }

    // 2. Eliminar de supabase auth
    const { error: errAuth } = await supabaseAdmin.auth.admin.deleteUser(id)
    if (errAuth) {
      console.error('[usuarios/[id] DELETE] Error eliminando auth user:', errAuth)
      // Aun si falla auth, el perfil ya se eliminó
    }

    return NextResponse.json({ ok: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno del servidor'
    console.error('[usuarios/[id] DELETE]', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
