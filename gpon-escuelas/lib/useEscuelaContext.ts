'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import type { Institucion, Profile, Ticket } from '@/types'
import type { ReporteUsoCompleto } from '@/components/ReporteUsoImpresionModal'
import { normalizarEstadoReporte } from '@/lib/reporteHelpers'

export function useEscuelaContext(pollIntervalMs = 0) {
  const router = useRouter()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [institucion, setInstitucion] = useState<Institucion | null>(null)
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [reportesUso, setReportesUso] = useState<ReporteUsoCompleto[]>([])
  const [loading, setLoading] = useState(true)

  const recargar = useCallback(
    async (silencioso = false) => {
      try {
        if (!silencioso) setLoading(true)
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) {
          router.push('/login')
          return
        }

        const [{ data: prof }, { data: inst }, { data: tks }, resRep] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', user.id).single(),
          supabase.from('instituciones').select('*').eq('profile_id', user.id).maybeSingle(),
          supabase.from('tickets').select('*').order('created_at', { ascending: false }),
          fetch('/api/reportes-uso', { cache: 'no-store' }).catch(() => null),
        ])

        setProfile((prof as Profile) || null)
        setInstitucion((inst as Institucion) || null)
        setTickets((tks as Ticket[]) || [])

        if (resRep && resRep.ok) {
          const jsonRep = await resRep.json().catch(() => ({}))
          if (Array.isArray(jsonRep.reportes)) {
            setReportesUso(jsonRep.reportes)
          }
        }
      } catch (err) {
        console.error('Error cargando contexto escolar:', err)
      } finally {
        if (!silencioso) setLoading(false)
      }
    },
    [router]
  )

  useEffect(() => {
    const t = setTimeout(() => {
      void recargar(true)
    }, 0)
    return () => clearTimeout(t)
  }, [recargar])

  useEffect(() => {
    if (!pollIntervalMs) return
    const timer = setInterval(() => {
      recargar(true)
    }, pollIntervalMs)
    return () => clearInterval(timer)
  }, [pollIntervalMs, recargar])

  const ticketsAbiertos = tickets.filter((t) => !['resuelto', 'cancelado'].includes(t.estado)).length
  const reportesRechazados = reportesUso.filter(
    (r) => normalizarEstadoReporte(r.estado) === 'rechazado'
  ).length

  return {
    loading,
    profile,
    institucion,
    tickets,
    reportesUso,
    ticketsAbiertos,
    reportesRechazados,
    recargar,
  }
}
