const FOTO_START = '[GPON_FOTO]'
const FOTO_END = '[/GPON_FOTO]'
const DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i
const MAX_FOTO_CHARS = 900_000

export type ImageQualityOptions = {
  maxDim?: number
  quality?: number
  minLongSide?: number
  minShortSide?: number
  minFileBytes?: number
  maxFileBytes?: number
  maxOutputChars?: number
}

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

function formatKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/**
 * Verifica que una imagen tenga peso, resolución y nitidez mínimas antes de comprimirla,
 * rechazando miniaturas borrosas, capturas en blanco o fotos oscuras ilegibles.
 */
export function validateAndCompressImage(
  file: File,
  options: ImageQualityOptions = {}
): Promise<string> {
  const {
    maxDim = 1280,
    quality = 0.82,
    minLongSide = 640,
    minShortSide = 420,
    minFileBytes = 25 * 1024,
    maxFileBytes = 15 * 1024 * 1024,
    maxOutputChars = MAX_FOTO_CHARS,
  } = options

  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      reject(new Error('Formato no válido. Usa fotografías en JPG, PNG o WebP.'))
      return
    }

    if (file.size < minFileBytes) {
      reject(
        new Error(
          `La imagen pesa muy poco (${formatKb(file.size)}, mínimo ${formatKb(minFileBytes)}) y suele verse borrosa o pixelada. Sube una fotografía original con mejor calidad.`
        )
      )
      return
    }

    if (file.size > maxFileBytes) {
      reject(new Error('La imagen supera el límite de 15 MB. Selecciona un archivo más ligero.'))
      return
    }

    const reader = new FileReader()
    reader.onload = (ev) => {
      const img = new Image()
      img.onload = () => {
        const origW = img.naturalWidth || img.width
        const origH = img.naturalHeight || img.height
        const longSide = Math.max(origW, origH)
        const shortSide = Math.min(origW, origH)

        if (longSide < minLongSide || shortSide < minShortSide) {
          reject(
            new Error(
              `Resolución insuficiente (${origW}×${origH} px). Debe medir al menos ${minLongSide}×${minShortSide} px para que los detalles sean legibles.`
            )
          )
          return
        }

        // Análisis rápido de iluminación, contraste y nitidez sobre una muestra 160×120
        const sampleCanvas = document.createElement('canvas')
        const sampleW = 160
        const sampleH = 120
        sampleCanvas.width = sampleW
        sampleCanvas.height = sampleH
        const sampleCtx = sampleCanvas.getContext('2d')
        if (sampleCtx) {
          sampleCtx.drawImage(img, 0, 0, sampleW, sampleH)
          const pixels = sampleCtx.getImageData(0, 0, sampleW, sampleH).data
          const totalPx = sampleW * sampleH
          const luma = new Float32Array(totalPx)
          let sum = 0

          for (let i = 0; i < totalPx; i++) {
            const idx = i * 4
            const y = 0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2]
            luma[i] = y
            sum += y
          }

          const mean = sum / totalPx
          let varSum = 0
          let edgeSum = 0
          let edgeCount = 0

          for (let row = 0; row < sampleH; row++) {
            for (let col = 0; col < sampleW; col++) {
              const p = row * sampleW + col
              const diffMean = luma[p] - mean
              varSum += diffMean * diffMean
              if (col > 0) {
                edgeSum += Math.abs(luma[p] - luma[p - 1])
                edgeCount++
              }
              if (row > 0) {
                edgeSum += Math.abs(luma[p] - luma[p - sampleW])
                edgeCount++
              }
            }
          }

          const stdDev = Math.sqrt(varSum / totalPx)
          const edgeAvg = edgeCount > 0 ? edgeSum / edgeCount : 0

          if (stdDev < 7.5 || edgeAvg < 1.6) {
            reject(
              new Error(
                'La imagen parece demasiado oscura, en blanco o sin enfoque suficiente. Toma una foto nítida con buena iluminación.'
              )
            )
            return
          }
        }

        let width = origW
        let height = origH
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width)
            width = maxDim
          } else {
            width = Math.round((width * maxDim) / height)
            height = maxDim
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen en el navegador.'))
          return
        }
        ctx.drawImage(img, 0, 0, width, height)

        let salida = canvas.toDataURL('image/jpeg', quality)
        if (salida.length > maxOutputChars) {
          salida = canvas.toDataURL('image/jpeg', Math.max(0.7, quality - 0.1))
        }
        if (salida.length > maxOutputChars) {
          salida = canvas.toDataURL('image/jpeg', 0.62)
        }
        resolve(salida)
      }
      img.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'))
      img.src = String(ev.target?.result || '')
    }
    reader.onerror = () => reject(new Error('Error al leer el archivo de imagen.'))
    reader.readAsDataURL(file)
  })
}

export function compressEvidenceImage(file: File): Promise<string> {
  return validateAndCompressImage(file, {
    maxDim: 1280,
    quality: 0.82,
    maxOutputChars: MAX_FOTO_CHARS,
  })
}

export function compressReportImage(file: File): Promise<string> {
  return validateAndCompressImage(file, {
    maxDim: 1600,
    quality: 0.86,
    maxOutputChars: 1_400_000,
  })
}
