'use client'
import { useState } from 'react'
import { TralcanLogo } from '@/components/Site'

export default function ClavePage() {
  const [clave, setClave] = useState('')
  const [estado, setEstado] = useState<'idle' | 'enviando' | 'mala' | 'error'>('idle')

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clave.trim() || estado === 'enviando') return
    setEstado('enviando')
    try {
      const res = await fetch('/api/tralcan', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clave }),
      })
      if (res.ok) { window.location.reload(); return }
      setEstado(res.status === 401 ? 'mala' : 'error')
    } catch { setEstado('error') }
  }

  const mensaje = estado === 'mala' ? 'Clave incorrecta. Inténtalo de nuevo.'
    : estado === 'error' ? 'No hay conexión. Revisa la señal e inténtalo de nuevo.' : ''

  return (
    <main style={{ minHeight: '100vh', background: '#1E4632', color: '#FFFFFF', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <TralcanLogo size={150} />
      <h1 style={{ fontFamily: "'Amatic SC', var(--display)", fontWeight: 700, fontSize: 60, letterSpacing: 2, lineHeight: 1.1, marginTop: 12, textAlign: 'center' }}>GOLF TRALCÁN</h1>
      <form onSubmit={entrar} style={{ width: '100%', maxWidth: 300, marginTop: 28, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label htmlFor="clave" style={{ fontSize: 15 }}>Clave de la cancha</label>
        <input id="clave" value={clave} onChange={e => { setClave(e.target.value); setEstado('idle') }}
          autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          aria-invalid={estado === 'mala'} aria-describedby="clave-msg"
          style={{ fontSize: 18, padding: '13px 14px', borderRadius: 10, border: '1px solid #FFFFFF', background: '#FFFFFF', color: '#22301F', width: '100%' }} />
        <button type="submit" disabled={estado === 'enviando'} style={{ fontSize: 17, fontWeight: 700, padding: '13px 14px', borderRadius: 10, border: '2px solid #FFFFFF', background: 'transparent', color: '#FFFFFF', cursor: 'pointer' }}>
          {estado === 'enviando' ? 'Entrando…' : 'Entrar'}
        </button>
        <p id="clave-msg" role="alert" style={{ fontSize: 14, minHeight: 20, color: '#FFE2B8' }}>{mensaje}</p>
      </form>
    </main>
  )
}
