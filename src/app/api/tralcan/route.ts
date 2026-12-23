import { createHash } from 'crypto'
import { NextResponse } from 'next/server'
import { TRALCAN_COOKIE, TRALCAN_HASH } from '@/lib/site'

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  // Da lo mismo mayúsculas, tildes o espacios.
  const clave = String(body?.clave ?? '').normalize('NFD').replace(/[\u0300-\u036f\s]/g, '').toLowerCase()
  if (createHash('sha256').update(clave).digest('hex') !== TRALCAN_HASH) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  const res = NextResponse.json({ ok: true })
  res.cookies.set(TRALCAN_COOKIE, TRALCAN_HASH, {
    httpOnly: true, sameSite: 'lax', secure: new URL(req.url).protocol === 'https:', path: '/', maxAge: 60 * 60 * 24 * 390,
  })
  return res
}
