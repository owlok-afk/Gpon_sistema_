const FOTO_START = '[GPON_FOTO]'
const FOTO_END = '[/GPON_FOTO]'
const DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i
const MAX_FOTO_CHARS = 900_000

export function encodeCommentWithPhoto(texto: string, fotoDataUrl?: string | null): string {
  const cleanText = String(texto || '').trim()
  if (!fotoDataUrl) return cleanText

  if (!DATA_IMAGE_RE.test(fotoDataUrl) || fotoDataUrl.length > MAX_FOTO_CHARS) {
    throw new Error('La imagen adjunta no es válida o excede el tamaño permitido.')
  }

  const block = `${FOTO_START}${fotoDataUrl}${FOTO_END}`
  return cleanText ? `${cleanText}\n${block}` : block
}

export function parseCommentContent(raw: string): { texto: string; fotos: string[] } {
  const input = String(raw || '')
  const fotos: string[] = []

  const texto = input
    .replace(/\[GPON_FOTO\]([\s\S]*?)\[\/GPON_FOTO\]/g, (_match, inner: string) => {
      const trimmed = String(inner || '').trim()
      if (DATA_IMAGE_RE.test(trimmed) && trimmed.length <= MAX_FOTO_CHARS) {
        fotos.push(trimmed)
      }
      return ''
    })
    .trim()

  return { texto, fotos }
}

export function compressEvidenceImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (ev) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const maxDim = 960
        let { width, height } = img
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width)
            width = maxDim
          } else {
            width = Math.round((width * maxDim) / height)
            height = maxDim
          }
        }
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen en el navegador.'))
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.68))
      }
      img.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'))
      img.src = String(ev.target?.result || '')
    }
    reader.onerror = () => reject(new Error('Error al leer el archivo de imagen.'))
    reader.readAsDataURL(file)
  })
}
