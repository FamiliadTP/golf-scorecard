'use client'

// Casilla de ventaja (HCP) de un hoyo. 0 = vacía. Es de texto con teclado
// numérico (no type="number") para poder borrar y digitar el valor directo;
// al entrar se selecciona lo escrito, así lo nuevo lo reemplaza.
export function HcpInput({ value, onChange, holeNumber, invalid, style }: {
  value: number; onChange: (v: number) => void; holeNumber: number; invalid?: boolean; style?: React.CSSProperties
}) {
  return (
    <input
      type="text" inputMode="numeric" maxLength={2} autoComplete="off" placeholder="–"
      aria-label={`Ventaja del hoyo ${holeNumber}`} aria-invalid={!!invalid}
      value={value ? String(value) : ''}
      onFocus={e => e.target.select()}
      onChange={e => onChange(parseInt(e.target.value.replace(/\D/g, '')) || 0)}
      style={{ ...style, ...(invalid ? { border: '1px solid #7A2E2E', color: '#7A2E2E' } : {}) }}
    />
  )
}

// Revisa las ventajas de una cancha. `ok` exige todas las casillas llenas y en
// rango; las repetidas solo se avisan (18 hoyos hechos de dos vueltas con
// ventajas 1–9 cada una son válidos y no se consideran repetidos).
export function checkHandicaps(holes: { hole_number: number; handicap: number }[]) {
  const n = holes.length
  const vals = holes.map(h => h.handicap)
  const isLoop = (a: number[]) => a.length === 9 && new Set(a).size === 9 && a.every(v => v >= 1 && v <= 9)
  const twoLoops = n === 18 && isLoop(vals.slice(0, 9)) && isLoop(vals.slice(9))
  const outOfRange = (v: number) => v > n
  const repeated = (v: number) => !twoLoops && v > 0 && vals.filter(x => x === v).length > 1
  const empty = vals.filter(v => !v).length
  const available = Array.from({ length: n }, (_, i) => i + 1).filter(v => !vals.includes(v))
  const dups = Array.from(new Set(vals.filter(repeated))).sort((a, b) => a - b)
  return {
    ok: n > 0 && empty === 0 && !vals.some(outOfRange),
    invalid: (v: number) => outOfRange(v) || repeated(v),
    messages: [
      ...(vals.some(outOfRange) ? [`Las ventajas deben ir de 1 a ${n}.`] : []),
      ...(dups.length ? [`Ventaja repetida: ${dups.join(', ')}.`] : []),
      ...(empty > 0 ? [`${empty === 1 ? "Falta" : "Faltan"} ${empty} por ingresar. Sin usar: ${available.join(', ')}.`] : []),
    ],
  }
}

export function HcpMessages({ messages }: { messages: string[] }) {
  if (!messages.length) return null
  return (
    <div role="status" style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(184,147,90,0.10)', border: '1px solid rgba(184,147,90,0.3)', fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>
      {messages.map(m => <div key={m}>{m}</div>)}
    </div>
  )
}
