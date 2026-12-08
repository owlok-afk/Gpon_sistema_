type Bucket = number[]

const store = new Map<string, Bucket>()

export function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for')
  if (fwd) {
    const first = fwd.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = request.headers.get('x-real-ip')?.trim()
  return realIp || 'unknown'
}

/**
 * Limitador simple de tasa en memoria por ventana deslizante.
 * Retorna `allowed: false` si se supera `maxRequests` dentro de `windowMs`.
 */
export function checkRateLimit(
  key: string,
  maxRequests = 8,
  windowMs = 15 * 60 * 1000
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now()
  const cutoff = now - windowMs
  const existing = (store.get(key) || []).filter((ts) => ts > cutoff)

  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? now
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
    store.set(key, existing)
    return { allowed: false, retryAfterSeconds }
  }

  existing.push(now)
  store.set(key, existing)

  // Limpieza oportunista para evitar crecimiento ilimitado en memoria
  if (store.size > 500) {
    for (const [k, list] of store.entries()) {
      if (list.every((ts) => ts <= cutoff)) store.delete(k)
    }
  }

  return { allowed: true, retryAfterSeconds: 0 }
}
