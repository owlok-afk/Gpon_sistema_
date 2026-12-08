import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const RUTAS_ADMIN_PERMITIDAS_TECNICO = [
  '/admin/instituciones',
  '/admin/mapa',
  '/admin/reportes',
  '/admin/tickets',
]

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value)
          })
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname
  const esRutaProtegida =
    path.startsWith('/admin') || path.startsWith('/escuela') || path.startsWith('/tecnico')

  if (!user && esRutaProtegida) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (user && (esRutaProtegida || path === '/login')) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, activo')
      .eq('id', user.id)
      .single()

    if (profile?.activo === false) {
      await supabase.auth.signOut()
      if (path !== '/login') {
        const resRedirect = NextResponse.redirect(
          new URL('/login?error=cuenta_desactivada', request.url)
        )
        response.cookies.getAll().forEach((c) => {
          resRedirect.cookies.set(c.name, c.value, c)
        })
        return resRedirect
      }
      return response
    }

    const role = profile?.role
    const homePorRol =
      role === 'escuela' ? '/escuela' : role === 'tecnico' ? '/tecnico' : '/admin'

    if (path === '/login') {
      return NextResponse.redirect(new URL(homePorRol, request.url))
    }

    if (path.startsWith('/admin')) {
      if (role === 'escuela') {
        return NextResponse.redirect(new URL('/escuela', request.url))
      }
      if (role === 'tecnico') {
        const permitida = RUTAS_ADMIN_PERMITIDAS_TECNICO.some((r) => path.startsWith(r))
        if (!permitida) {
          return NextResponse.redirect(new URL('/tecnico', request.url))
        }
      } else if (role !== 'admin') {
        return NextResponse.redirect(new URL('/login', request.url))
      }
    }

    if (path.startsWith('/tecnico')) {
      if (role !== 'tecnico' && role !== 'admin') {
        return NextResponse.redirect(new URL(homePorRol, request.url))
      }
    }

    if (path.startsWith('/escuela') && role !== 'escuela') {
      return NextResponse.redirect(new URL(homePorRol, request.url))
    }
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
