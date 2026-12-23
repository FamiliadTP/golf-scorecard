import { NextRequest, NextResponse } from 'next/server'
import { TRALCAN_COOKIE, TRALCAN_HASH } from '@/lib/site'

const isTralcanHost = (host: string) => /^(golf-)?tralcan\./.test(host)

// golf-tralcan.vercel.app muestra las páginas de /tralcan/... sin que se note en
// la dirección. En GolfCard este archivo no interviene (ver `matcher`), salvo
// para que nadie entre a /tralcan por ese lado saltándose la clave.
export function middleware(req: NextRequest) {
  const url = req.nextUrl.clone()
  const path = url.pathname

  if (!isTralcanHost(req.headers.get('host') || '')) {
    url.pathname = '/'
    return NextResponse.redirect(url)
  }
  if (path.startsWith('/api/')) return NextResponse.next()
  // Ficha de instalación propia: nombre e ícono de Golf Tralcán.
  if (path === '/manifest.webmanifest') {
    url.pathname = '/tralcan-app/manifest.webmanifest'
    return NextResponse.rewrite(url)
  }
  if (path === '/tralcan' || path.startsWith('/tralcan/') || path === '/course' || path === '/course/new') {
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  const ok = req.cookies.get(TRALCAN_COOKIE)?.value === TRALCAN_HASH
  url.pathname = ok ? `/tralcan${path === '/' ? '' : path}` : '/tralcan/clave'
  const res = NextResponse.rewrite(url)
  // Cada visita a la portada renueva el permiso de este teléfono.
  if (ok && path === '/') {
    res.cookies.set(TRALCAN_COOKIE, TRALCAN_HASH, { httpOnly: true, sameSite: 'lax', secure: req.nextUrl.protocol === 'https:', path: '/', maxAge: 60 * 60 * 24 * 390 })
  }
  return res
}

export const config = {
  matcher: [
    { source: '/((?!_next/|.*\\..*).*)', has: [{ type: 'host', value: '(golf-)?tralcan\\..*' }] },
    { source: '/manifest.webmanifest', has: [{ type: 'host', value: '(golf-)?tralcan\\..*' }] },
    '/tralcan',
    '/tralcan/((?!.*\\..*).*)',
  ],
}
