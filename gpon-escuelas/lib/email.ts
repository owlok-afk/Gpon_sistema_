import nodemailer from 'nodemailer'

function getMailerConfig() {
  const gmailUser = process.env.GMAIL_USER
  const gmailPass = process.env.GMAIL_APP_PASSWORD

  if (!gmailUser || !gmailPass) {
    throw new Error('Faltan GMAIL_USER o GMAIL_APP_PASSWORD en las variables de entorno.')
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
      user: gmailUser,
      pass: gmailPass,
    },
  })

  return { gmailUser, transporter }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

type EnviarCredencialesParams = {
  destinatario: string
  nombreInstitucion: string
  correoAcceso: string
  passwordTemporal: string
}

export async function enviarCredenciales({
  destinatario,
  nombreInstitucion,
  correoAcceso,
  passwordTemporal,
}: EnviarCredencialesParams) {
  const safeInstitucion = escapeHtml(nombreInstitucion)
  const safeCorreo = escapeHtml(correoAcceso)
  const safePass = escapeHtml(passwordTemporal)

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #f8fafc;">
      <div style="background: white; border-radius: 12px; padding: 32px; border: 1px solid #e2e8f0;">
        <h1 style="color: #0f172a; font-size: 20px; margin: 0 0 8px 0;">¡Bienvenido al sistema GPON Telecom!</h1>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Hola <strong>${safeInstitucion}</strong>,
        </p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Tu solicitud fue <strong style="color: #059669;">aprobada</strong>. Ya puedes acceder al sistema con las siguientes credenciales:
        </p>
        <div style="background: #f1f5f9; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <p style="color: #64748b; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; margin: 0 0 4px 0;">Usuario</p>
          <p style="color: #0f172a; font-family: monospace; font-size: 14px; margin: 0 0 16px 0;">${safeCorreo}</p>
          <p style="color: #64748b; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; margin: 0 0 4px 0;">Contraseña temporal</p>
          <p style="color: #0f172a; font-family: monospace; font-size: 14px; margin: 0;">${safePass}</p>
        </div>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Por seguridad, te recomendamos <strong>cambiar tu contraseña</strong> al primer inicio de sesión.
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">
        <p style="color: #94a3b8; font-size: 11px; line-height: 1.5; margin: 0;">
          Si no solicitaste este acceso, puedes ignorar este correo.<br>
          GPON Telecom S.A. de C.V. — Soporte 24/7: 800-4766-NOC
        </p>
      </div>
    </div>
  `

  const { gmailUser, transporter } = getMailerConfig()
  return transporter.sendMail({
    from: `"GPON Telecom" <${gmailUser}>`,
    to: destinatario,
    subject: 'Acceso aprobado — Sistema de Monitoreo Escolar',
    html,
  })
}

type EnviarRechazoParams = {
  destinatario: string
  nombreInstitucion: string
  motivo?: string
}

export async function enviarRechazo({
  destinatario,
  nombreInstitucion,
  motivo,
}: EnviarRechazoParams) {
  const safeInstitucion = escapeHtml(nombreInstitucion)
  const safeMotivo = motivo ? escapeHtml(motivo) : ''

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #f8fafc;">
      <div style="background: white; border-radius: 12px; padding: 32px; border: 1px solid #e2e8f0;">
        <h1 style="color: #0f172a; font-size: 20px; margin: 0 0 8px 0;">Solicitud revisada</h1>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Hola <strong>${safeInstitucion}</strong>,
        </p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Tu solicitud de acceso al sistema fue <strong style="color: #dc2626;">rechazada</strong>.
        </p>
        ${safeMotivo ? `<div style="background: #fef2f2; border-left: 3px solid #dc2626; padding: 12px 16px; margin: 16px 0; border-radius: 4px;"><p style="color: #7f1d1d; font-size: 13px; margin: 0;"><strong>Motivo:</strong> ${safeMotivo}</p></div>` : ''}
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Si consideras que fue un error, contacta al NOC central al 800-4766-NOC.
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">
        <p style="color: #94a3b8; font-size: 11px; line-height: 1.5; margin: 0;">
          GPON Telecom S.A. de C.V.
        </p>
      </div>
    </div>
  `

  const { gmailUser, transporter } = getMailerConfig()
  return transporter.sendMail({
    from: `"GPON Telecom" <${gmailUser}>`,
    to: destinatario,
    subject: 'Solicitud de acceso — Revisada',
    html,
  })
}

type EnviarRecuperacionParams = {
  destinatario: string
  nombreUsuario: string
  enlaceRecuperacion: string
}

export async function enviarRecuperacion({
  destinatario,
  nombreUsuario,
  enlaceRecuperacion,
}: EnviarRecuperacionParams) {
  const safeUsuario = escapeHtml(nombreUsuario)
  const safeEnlace = escapeHtml(enlaceRecuperacion)

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #f8fafc;">
      <div style="background: white; border-radius: 12px; padding: 32px; border: 1px solid #e2e8f0;">
        <h1 style="color: #0f172a; font-size: 20px; margin: 0 0 8px 0;">Recuperación de contraseña</h1>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Hola <strong>${safeUsuario}</strong>,
        </p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Recibimos una solicitud para restablecer la contraseña de tu cuenta en el <strong>Sistema de Monitoreo Escolar</strong>.
        </p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Haz clic en el siguiente botón para crear una nueva contraseña:
        </p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${safeEnlace}" style="display: inline-block; background: #1848bb; color: #ffffff; text-decoration: none; font-weight: bold; font-size: 14px; padding: 14px 32px; border-radius: 10px;">
            Restablecer mi contraseña
          </a>
        </div>
        <p style="color: #64748b; font-size: 12px; line-height: 1.6;">
          Si el botón no funciona, copia y pega este enlace en tu navegador:
        </p>
        <div style="background: #f1f5f9; border-radius: 8px; padding: 12px; margin: 8px 0 20px 0;">
          <p style="color: #334155; font-family: monospace; font-size: 11px; word-break: break-all; margin: 0;">
            ${safeEnlace}
          </p>
        </div>
        <p style="color: #475569; font-size: 13px; line-height: 1.6;">
          Este enlace es válido por <strong>1 hora</strong>. Si no solicitaste este cambio, puedes ignorar este correo; tu contraseña actual seguirá funcionando.
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">
        <p style="color: #94a3b8; font-size: 11px; line-height: 1.5; margin: 0;">
          GPON Telecom S.A. de C.V. — Soporte 24/7: 800-4766-NOC
        </p>
      </div>
    </div>
  `

  const { gmailUser, transporter } = getMailerConfig()
  return transporter.sendMail({
    from: `"GPON Telecom" <${gmailUser}>`,
    to: destinatario,
    subject: 'Recuperación de contraseña — Sistema de Monitoreo Escolar',
    html,
  })
}

type EnviarAvisoAsignacionParams = {
  destinatario: string
  nombreTecnico: string
  folio: string
  titulo: string
  plantel: string
  prioridad?: string
}

export async function enviarAvisoAsignacionTicket({
  destinatario,
  nombreTecnico,
  folio,
  titulo,
  plantel,
  prioridad,
}: EnviarAvisoAsignacionParams) {
  const safeNombre = escapeHtml(nombreTecnico)
  const safeFolio = escapeHtml(folio)
  const safeTitulo = escapeHtml(titulo)
  const safePlantel = escapeHtml(plantel)
  const safePrioridad = escapeHtml((prioridad || 'media').toUpperCase())

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #f8fafc;">
      <div style="background: white; border-radius: 12px; padding: 32px; border: 1px solid #e2e8f0;">
        <h1 style="color: #0f172a; font-size: 19px; margin: 0 0 8px 0;">Nuevo caso asignado: ${safeFolio}</h1>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Hola <strong>${safeNombre}</strong>, el administrador te ha asignado un folio técnico para atención en campo:
        </p>
        <div style="background: #f1f5f9; border-radius: 8px; padding: 16px; margin: 18px 0; font-size: 13px; color: #1e293b;">
          <p style="margin: 0 0 6px 0;"><strong>Folio:</strong> ${safeFolio}</p>
          <p style="margin: 0 0 6px 0;"><strong>Plantel:</strong> ${safePlantel}</p>
          <p style="margin: 0 0 6px 0;"><strong>Problema:</strong> ${safeTitulo}</p>
          <p style="margin: 0;"><strong>Prioridad:</strong> ${safePrioridad}</p>
        </div>
        <p style="color: #475569; font-size: 13px; line-height: 1.6;">
          Ingresa al Portal Técnico para consultar la ubicación y actualizar el estado del servicio.
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 22px 0;">
        <p style="color: #94a3b8; font-size: 11px; margin: 0;">GPON Telecom S.A. de C.V. — Soporte 24/7: 800-4766-NOC</p>
      </div>
    </div>
  `

  const { gmailUser, transporter } = getMailerConfig()
  return transporter.sendMail({
    from: `"GPON Telecom" <${gmailUser}>`,
    to: destinatario,
    subject: `Caso asignado ${folio} — ${plantel}`,
    html,
  })
}

type EnviarActualizacionTicketParams = {
  destinatario: string
  nombreInstitucion: string
  folio: string
  titulo: string
  nuevoEstado: string
  programadoPara?: string | null
  comentario?: string | null
}

export async function enviarActualizacionTicketEscuela({
  destinatario,
  nombreInstitucion,
  folio,
  titulo,
  nuevoEstado,
  programadoPara,
  comentario,
}: EnviarActualizacionTicketParams) {
  const safeInst = escapeHtml(nombreInstitucion)
  const safeFolio = escapeHtml(folio)
  const safeTitulo = escapeHtml(titulo)
  const safeEstado = escapeHtml(nuevoEstado.replace('_', ' ').toUpperCase())
  const safeFecha = programadoPara
    ? escapeHtml(new Date(programadoPara).toLocaleString('es-MX'))
    : ''
  const safeComentario = comentario ? escapeHtml(comentario) : ''

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #f8fafc;">
      <div style="background: white; border-radius: 12px; padding: 32px; border: 1px solid #e2e8f0;">
        <h1 style="color: #0f172a; font-size: 19px; margin: 0 0 8px 0;">Actualización de folio ${safeFolio}</h1>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Hola <strong>${safeInst}</strong>, tu reporte <strong>${safeTitulo}</strong> cambió de estado a:
        </p>
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 14px 16px; margin: 16px 0; color: #1e3a8a; font-size: 13px;">
          <p style="margin: 0 0 4px 0;"><strong>Estado actual:</strong> ${safeEstado}</p>
          ${safeFecha ? `<p style="margin: 4px 0 0 0;"><strong>Visita programada:</strong> ${safeFecha}</p>` : ''}
          ${safeComentario ? `<p style="margin: 6px 0 0 0;"><strong>Nota:</strong> ${safeComentario}</p>` : ''}
        </div>
        <p style="color: #475569; font-size: 13px; line-height: 1.6;">
          Puedes consultar los detalles y generar el Pase QR de acceso desde tu Portal Escolar.
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 22px 0;">
        <p style="color: #94a3b8; font-size: 11px; margin: 0;">GPON Telecom S.A. de C.V. — Soporte 24/7: 800-4766-NOC</p>
      </div>
    </div>
  `

  const { gmailUser, transporter } = getMailerConfig()
  return transporter.sendMail({
    from: `"GPON Telecom" <${gmailUser}>`,
    to: destinatario,
    subject: `Actualización de ticket ${folio}: ${nuevoEstado.replace('_', ' ')}`,
    html,
  })
}
