'use client'
export const dynamic = 'force-dynamic'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import TopBar from '@/components/TopBar'
import { useTralcan } from '@/components/Site'
import { scopeCourses, TRALCAN_COURSE_ID } from '@/lib/site'
import { supabase, Course, GameMode, Player } from '@/lib/supabase'

// Fecha local del dispositivo (no UTC): toISOString() convierte a UTC y puede
// saltar al día siguiente en la noche para husos horarios negativos como Chile.
const todayLocalStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const MODES: { value: GameMode; label: string; desc: string; color: string; players: string; counts: number[] }[] = [
  { value: 'combinado_4', label: 'Ryder', desc: 'Dobles + 4 individuales cruzados', color: '#2F6B4F', players: '4 jugadores', counts: [4] },
  { value: 'stroke', label: 'Stroke Play', desc: 'Stableford con handicap', color: '#1B4332', players: '1–4 jugadores', counts: [1, 2, 3, 4] },
  { value: 'stroke_grupal', label: 'Stroke Play Grupal', desc: 'Todos contra todos + leaderboard en línea', color: '#2B5F7A', players: '3–4 jugadores', counts: [3, 4] },
  { value: 'matchplay_individual', label: 'Match Play', desc: 'Individual hoyo a hoyo', color: '#B8935A', players: '2 jugadores', counts: [2] },
  { value: 'matchplay_dobles', label: 'Match Play Dobles', desc: 'Mejor bola 2 vs 2', color: '#6B5B95', players: '4 jugadores', counts: [4] },
  { value: 'mejor_peor_suma', label: 'Mejor, Peor y Suma', desc: 'Parejas: best ball (2) + suma (1) + worst ball (1) por hoyo', color: '#2B5F7A', players: '4 jugadores', counts: [4] },
  { value: 'bismarck', label: 'Bismarck', desc: '6 puntos por hoyo (4-2-0)', color: '#7A2E2E', players: 'Exactamente 3', counts: [3] },
  { value: 'combinado_bismarck', label: 'Bismarck + Individuales', desc: 'Bismarck + 3 individuales', color: '#B8703C', players: 'Exactamente 3', counts: [3] },
]

// Categorías de número de jugadores para el paso previo del wizard de Modalidad.
const PLAYER_CATEGORIES: { key: '4' | '3' | '2' | '1'; label: string; count: number; defaultMode: GameMode }[] = [
  { key: '4', label: 'Cuarto', count: 4, defaultMode: 'combinado_4' },
  { key: '3', label: 'Trío', count: 3, defaultMode: 'combinado_bismarck' },
  { key: '2', label: '2 jugadores', count: 2, defaultMode: 'matchplay_individual' },
  { key: '1', label: '1 jugador', count: 1, defaultMode: 'stroke' },
]

const PLAYER_COLORS = ['#1B4332', '#B8935A', '#6B5B95', '#7A2E2E']
const PLAYER_BG = ['#3D7A5C', '#B8703C', '#6B5B95', '#7A2E2E']
const HCP_OPTIONS = [0, 75, 80, 100]

const inp: React.CSSProperties = {
  background: 'rgba(27,42,26,0.04)', border: '1px solid var(--border)',
  borderRadius: 8, color: 'var(--text)', fontFamily: 'var(--body)',
  padding: '10px 12px', fontSize: 14, outline: 'none', width: '100%'
}

function HcpPctSelector({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {HCP_OPTIONS.map(opt => (
        <button key={opt} onClick={() => onChange(opt)} style={{
          padding: '6px 14px', borderRadius: 8, cursor: 'pointer', fontSize: 13,
          border: '1px solid var(--border)',
          background: value === opt ? '#1B4332' : 'transparent',
          color: value === opt ? '#F1EEE4' : 'var(--text3)',
          fontWeight: value === opt ? 700 : 400,
        }}>{opt === 0 ? 'Sin HCP' : `${opt}%`}</button>
      ))}
    </div>
  )
}

function ModeSelector({ value, onChange, label }: { value: 'stroke' | 'matchplay'; onChange: (v: 'stroke' | 'matchplay') => void; label: string }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, marginBottom: 6 }}>{label}</div>
      <div style={{ display: 'flex', gap: 6 }}>
        {(['stroke', 'matchplay'] as const).map(m => (
          <button key={m} onClick={() => onChange(m)} style={{
            padding: '6px 14px', borderRadius: 8, cursor: 'pointer', fontSize: 13,
            border: '1px solid var(--border)',
            background: value === m ? '#1B4332' : 'transparent',
            color: value === m ? '#F1EEE4' : 'var(--text3)',
            fontWeight: value === m ? 700 : 400,
          }}>{m === 'stroke' ? 'Stroke Play' : 'Match Play'}</button>
        ))}
      </div>
    </div>
  )
}

export default function NewRound() {
  const router = useRouter()
  const tralcan = useTralcan()
  const [courses, setCourses] = useState<Course[]>([])
  const [courseId, setCourseId] = useState('')
  const [secondCourseId, setSecondCourseId] = useState('')
  const [playTwoLoops, setPlayTwoLoops] = useState(false)
  const [playerCategory, setPlayerCategory] = useState<'4' | '3' | '2' | '1'>('4')
  const [mode, setMode] = useState<GameMode>('combinado_4')
  const [holesPlayed, setHolesPlayed] = useState(18)
  const [startHole, setStartHole] = useState(1)
  const [groupName, setGroupName] = useState('')
  const [groupNameTouched, setGroupNameTouched] = useState(false)
  const [date, setDate] = useState(todayLocalStr())
  const [players, setPlayers] = useState([
    { name: '', handicap: 18, team: 1 },
    { name: '', handicap: 18, team: 2 },
  ])
  const [hcpPct, setHcpPct] = useState(100)
  const [doblesMode, setDoblesMode] = useState<'stroke' | 'matchplay'>('matchplay')
  const [doblesHcpPct, setDoblesHcpPct] = useState(100)
  const [individualMode, setIndividualMode] = useState<'stroke' | 'matchplay'>('matchplay')
  const [individualHcpPct, setIndividualHcpPct] = useState(100)
  const [bismarckHcpPct, setBismarckHcpPct] = useState(100)
  const [grupal, setGrupal] = useState(false)
  const [competitionName, setCompetitionName] = useState('')
  const [lockedName, setLockedName] = useState(false)
  const [sideMatch, setSideMatch] = useState<'none' | 'dobles' | 'singles'>('none')
  const [sideHcpPct, setSideHcpPct] = useState(100)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    scopeCourses(supabase.from('courses').select('*, holes(*)'), tralcan).then(({ data: c }) => {
      const sorted = [...(c || [])].sort((a: any, b: any) =>
        (a.club || a.name).localeCompare(b.club || b.name, 'es'))
      setCourses(sorted as any)
      // No se preselecciona ningún campo: el jugador debe elegirlo explícitamente.
      // En Golf Tralcán hay una sola cancha, así que viene elegida.
      if (tralcan && sorted.length) setCourseId(TRALCAN_COURSE_ID)
    })
  }, [tralcan])

  const isStroke = mode === 'stroke'
  const isStrokeLike = mode === 'stroke' || mode === 'stroke_grupal'
  const needsTeams = mode === 'combinado_4' || mode === 'matchplay_dobles' || mode === 'mejor_peor_suma' || (mode === 'stroke_grupal' && sideMatch === 'dobles')

  const selectedCourse: any = courses.find(c => c.id === courseId)
  const isNineType = selectedCourse?.holes_count === 9
  const nineCourses: any[] = courses.filter((c: any) => c.holes_count === 9)
  // En el selector se muestra el nombre corto (el que va después del guión, es
  // decir el club); si no hay club definido, se usa el nombre del campo.
  const courseLabel = (c: any) =>
    `${c.club || c.name}${c.loop_label ? ` · ${c.loop_label}` : ''}`

  // Ajusta vueltas / segunda vuelta según el tipo de campo seleccionado.
  useEffect(() => {
    const c: any = courses.find(x => x.id === courseId)
    if (!c) return
    if (c.holes_count === 9) {
      if (playTwoLoops) {
        setHolesPlayed(18)
        setSecondCourseId(prev => prev || courseId)
      } else {
        setHolesPlayed(9)
        setSecondCourseId('')
      }
    } else {
      setPlayTwoLoops(false)
      setSecondCourseId('')
      setHolesPlayed(c.holes_count || 18)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, playTwoLoops, courses])

  // Fixed player counts per mode
  const fixedCount: Record<GameMode, number | null> = {
    stroke: null, matchplay_individual: 2, matchplay_dobles: 4,
    bismarck: 3, combinado_4: 4, combinado_bismarck: 3, mejor_peor_suma: 4,
    stroke_grupal: null
  }

  // Modalidades disponibles para la categoría de número de jugadores elegida.
  const categoryModes = MODES.filter(m => m.counts.includes(parseInt(playerCategory)))

  // Al cambiar la categoría de jugadores: si la modalidad actual ya no aplica,
  // cae a la modalidad por defecto de esa categoría (Cuarto→Ryder,
  // Trío→Bismarck+Individuales, 2→Match Play, 1→Stroke Play).
  useEffect(() => {
    const category = PLAYER_CATEGORIES.find(c => c.key === playerCategory)!
    if (!categoryModes.some(m => m.value === mode)) setMode(category.defaultMode)
    // Para modos de conteo flexible (Stroke / Stroke Grupal) hay que fijar el
    // número de jugadores explícitamente a la categoría elegida.
    if (fixedCount[mode] === null) {
      setPlayers(prev => {
        const n = category.count
        const base = prev.slice(0, n)
        while (base.length < n) base.push({ name: '', handicap: 18, team: base.length < 2 ? 1 : 2 })
        return base
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerCategory])

  useEffect(() => {
    const needed = fixedCount[mode]
    if (needed !== null) {
      setPlayers(prev => {
        const base = prev.slice(0, needed)
        while (base.length < needed) base.push({ name: '', handicap: 18, team: base.length < 2 ? 1 : 2 })
        if (mode === 'combinado_4' || mode === 'matchplay_dobles' || mode === 'mejor_peor_suma') {
          return base.map((p, i) => ({ ...p, team: i < 2 ? 1 : 2 }))
        }
        return base
      })
    }
  }, [mode])

  // Stroke Grupal: mínimo 3 jugadores; si el side game es Dobles, forzar 4 y equipos 2/2.
  useEffect(() => {
    if (mode !== 'stroke_grupal') return
    setPlayers(prev => {
      let base = [...prev]
      const min = sideMatch === 'dobles' ? 4 : 3
      while (base.length < min) base.push({ name: '', handicap: 18, team: base.length < 2 ? 1 : 2 })
      if (sideMatch === 'dobles') base = base.slice(0, 4).map((p, i) => ({ ...p, team: i < 2 ? 1 : 2 }))
      return base
    })
  }, [mode, sideMatch])

  // Stroke Grupal + Grupal=Sí: hereda el nombre de competencia del primer grupal
  // del día en la misma cancha (merge automático por cancha + fecha + modalidad).
  useEffect(() => {
    if (mode !== 'stroke_grupal' || !grupal || !courseId || !date) { setLockedName(false); return }
    let cancel = false
    supabase.from('rounds')
      .select('competition_name')
      .eq('mode', 'stroke_grupal').eq('grupal', true)
      .eq('course_id', courseId).eq('date', date)
      .not('competition_name', 'is', null)
      .order('created_at', { ascending: true }).limit(1)
      .then(({ data }) => {
        if (cancel) return
        const found = data && data.length ? (data[0] as any).competition_name : null
        if (found) { setCompetitionName(found); setLockedName(true) }
        else setLockedName(false)
      })
    return () => { cancel = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, grupal, courseId, date])

  // El hoyo de salida no puede superar el total de hoyos que se van a jugar.
  useEffect(() => {
    if (startHole > holesPlayed) setStartHole(1)
  }, [holesPlayed, startHole])

  // Nombre del grupo automático a partir de los nombres de los jugadores
  // (ej. "Carlos, Luis, Esteban"), a menos que el usuario lo edite a mano.
  useEffect(() => {
    if (groupNameTouched) return
    const firstNames = players.map(p => p.name.trim().split(/\s+/)[0]).filter(Boolean)
    setGroupName(firstNames.join(', '))
  }, [players, groupNameTouched])

  const updatePlayer = (i: number, field: string, val: any) =>
    setPlayers(prev => prev.map((p, idx) => idx === i ? { ...p, [field]: val } : p))

  const addPlayer = () => {
    if (players.length >= 4) return
    setPlayers(prev => [...prev, { name: '', handicap: 18, team: prev.length < 2 ? 1 : 2 }])
  }

  const minPlayers = mode === 'stroke_grupal' ? (sideMatch === 'dobles' ? 4 : 3) : 1
  const removePlayer = (i: number) => {
    if (players.length <= minPlayers) return
    setPlayers(prev => prev.filter((_, idx) => idx !== i))
  }

  const teamBalanced = !needsTeams ||
    (players.filter(p => p.team === 1).length === 2 && players.filter(p => p.team === 2).length === 2)

  const isValid = () => {
    if (!courseId) return false
    if (playTwoLoops && !secondCourseId) return false
    if (!teamBalanced) return false
    if (mode === 'stroke_grupal') {
      if (players.length < (sideMatch === 'dobles' ? 4 : 3)) return false
      if (grupal && !competitionName.trim()) return false
    }
    const needed = fixedCount[mode]
    if (needed !== null && players.length !== needed) return false
    return players.every(p => p.name.trim())
  }

  const handleStart = async () => {
    if (!isValid() || saving) return
    setSaving(true)
    const roundData: any = { course_id: courseId, second_course_id: playTwoLoops ? secondCourseId : null, mode, holes_played: holesPlayed, start_hole: startHole, group_name: groupName.trim() || null, date }
    if (['stroke', 'matchplay_individual', 'matchplay_dobles', 'bismarck', 'mejor_peor_suma', 'stroke_grupal'].includes(mode)) roundData.hcp_pct = hcpPct
    if (mode === 'stroke_grupal') {
      roundData.grupal = grupal
      roundData.competition_name = grupal ? competitionName.trim() : null
      roundData.side_match = sideMatch
      roundData.side_hcp_pct = sideHcpPct
    }
    if (mode === 'combinado_4') {
      roundData.dobles_mode = doblesMode; roundData.dobles_hcp_pct = doblesHcpPct
      roundData.individual_mode = individualMode; roundData.individual_hcp_pct = individualHcpPct
    }
    if (mode === 'combinado_bismarck') {
      roundData.bismarck_hcp_pct = bismarckHcpPct
      roundData.individual_mode = individualMode; roundData.individual_hcp_pct = individualHcpPct
    }
    const { data: round, error } = await supabase.from('rounds').insert(roundData).select().single()
    if (error || !round) { setSaving(false); return }
    for (let i = 0; i < players.length; i++) {
      const p = players[i]
      await supabase.from('round_players').insert({ round_id: round.id, name: p.name.trim(), handicap: p.handicap, position: i, team: p.team })
      // Upsert in players table
      await supabase.from('players').upsert({ name: p.name.trim(), last_handicap: p.handicap }, { onConflict: 'name' })
    }
    router.push(`/round/${round.id}`)
  }

  // ── Wizard: pasos en orden, cada uno se valida antes de avanzar ──
  const STEPS = ['Campo', 'Jugadores', 'Modalidad', 'Handicap', 'Confirmar'] as const
  const [step, setStep] = useState(0)
  const categoryCount = PLAYER_CATEGORIES.find(c => c.key === playerCategory)!.count
  const stepValid: boolean[] = [
    !!courseId && (!playTwoLoops || !!secondCourseId),
    players.length > 0 && players.every(p => p.name.trim()) && (mode === 'stroke_grupal' || fixedCount[mode] !== null || players.length === categoryCount),
    categoryModes.some(m => m.value === mode) &&
      (mode !== 'stroke_grupal' || ((!grupal || !!competitionName.trim()) && players.length >= minPlayers && players.every(p => p.name.trim()))),
    teamBalanced,
    isValid(),
  ]
  const stepHint: string[] = [
    'Selecciona un campo para continuar.',
    'Escribe el nombre de todos los jugadores.',
    mode === 'stroke_grupal' && grupal && !competitionName.trim() ? 'Escribe el nombre de la competencia.' : 'Revisa la modalidad elegida.',
    'Cada equipo debe tener 2 jugadores (usa T1 / T2).',
    'Revisa los datos antes de iniciar.',
  ]
  const canReach = (i: number) => stepValid.slice(0, i).every(Boolean)
  const goTo = (i: number) => {
    if (i < 0 || i >= STEPS.length || !canReach(i)) return
    setStep(i)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const card: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }
  const h2: React.CSSProperties = { fontFamily: 'var(--display)', fontSize: 14, letterSpacing: 2, color: 'var(--text3)', marginBottom: 14 }
  const lbl: React.CSSProperties = { fontSize: 11, color: 'var(--text3)', letterSpacing: 1, display: 'block', marginBottom: 6 }
  const modeInfo = MODES.find(m => m.value === mode)
  const pctTxt = (n: number) => n === 0 ? 'Sin HCP' : `${n}%`

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <TopBar title="Nueva Partida" />

      {/* Indicador de pasos */}
      <div style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--bg)', borderBottom: '1px solid var(--border)', padding: '12px 16px' }}>
        <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', alignItems: 'flex-start' }}>
          {STEPS.map((s, i) => {
            const done = i < step
            const active = i === step
            const reachable = canReach(i)
            return (
              <div key={s} style={{ display: 'flex', alignItems: 'flex-start', flex: i < STEPS.length - 1 ? 1 : 'none' }}>
                <button onClick={() => goTo(i)} disabled={!reachable} style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, background: 'transparent', border: 'none',
                  cursor: reachable ? 'pointer' : 'default', padding: 0, minWidth: 54
                }}>
                  <span style={{
                    width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 12, fontWeight: 700,
                    background: active ? '#1B4332' : done ? 'rgba(27,67,50,0.15)' : 'transparent',
                    color: active ? '#F7F5EF' : done ? '#1B4332' : 'var(--text3)',
                    border: active || done ? '1px solid #1B4332' : '1px solid var(--border2)',
                  }}>{done ? '✓' : i + 1}</span>
                  <span style={{ fontSize: 11, fontWeight: active ? 700 : 500, color: active ? '#1B4332' : 'var(--text3)' }}>{s}</span>
                </button>
                {i < STEPS.length - 1 && (
                  <div style={{ flex: 1, height: 1, marginTop: 14, background: i < step ? '#1B4332' : 'var(--border2)' }} />
                )}
              </div>
            )
          })}
        </div>
      </div>

      <main style={{ maxWidth: 640, margin: '0 auto', padding: '20px 16px 110px', display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* PASO 1 · CAMPO */}
        {step === 0 && (
          <section style={card}>
            <h2 style={h2}>1 · CAMPO</h2>
            {courses.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 20, color: 'var(--text3)' }}>
                <p>No hay campos guardados.</p>
                {!tralcan && <Link href="/course/new" style={{ color: '#1B4332', fontWeight: 600 }}>Crear campo →</Link>}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {tralcan ? (
                  <div style={{ fontSize: 17, fontWeight: 600 }}>Golf Tralcán</div>
                ) : <div>
                  <label style={lbl}>CAMPO</label>
                  <select value={courseId} onChange={e => { setCourseId(e.target.value); const c = courses.find(c => c.id === e.target.value); if (c) setHolesPlayed((c as any).holes_count || 18) }} style={{ ...inp, color: '#22301F' }}>
                    <option value="" disabled style={{ background: '#EDEAD8', color: '#8B9285' }}>Selecciona un campo…</option>
                    {courses.map(c => <option key={c.id} value={c.id} style={{ background: '#EDEAD8', color: '#22301F' }}>{courseLabel(c)}</option>)}
                  </select>
                </div>}

                {isNineType && (
                  <div>
                    <label style={lbl}>VUELTAS</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {[{ two: false, label: '1 vuelta (9)' }, { two: true, label: '2 vueltas (18)' }].map(o => (
                        <button key={o.label} onClick={() => setPlayTwoLoops(o.two)} style={{
                          padding: '8px 18px', borderRadius: 8, border: '1px solid var(--border)',
                          background: playTwoLoops === o.two ? '#1B4332' : 'transparent',
                          color: playTwoLoops === o.two ? '#F1EEE4' : 'var(--text3)',
                          fontWeight: 600, fontSize: 14, cursor: 'pointer'
                        }}>{o.label}</button>
                      ))}
                    </div>
                  </div>
                )}

                {isNineType && playTwoLoops && !tralcan && (
                  <div>
                    <label style={lbl}>SEGUNDA VUELTA</label>
                    <select value={secondCourseId} onChange={e => setSecondCourseId(e.target.value)} style={{ ...inp, color: '#22301F' }}>
                      {nineCourses.map(c => <option key={c.id} value={c.id} style={{ background: '#EDEAD8', color: '#22301F' }}>{courseLabel(c)}</option>)}
                    </select>
                    <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 6, lineHeight: 1.4 }}>
                      1ª vuelta = ventajas impares · 2ª vuelta = ventajas pares. Puedes repetir la misma vuelta dos veces.
                    </p>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  {!isNineType && (
                    <div style={{ flex: 1 }}>
                      <label style={lbl}>HOYOS</label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {[9, 18].map(n => (
                          <button key={n} onClick={() => setHolesPlayed(n)} style={{
                            padding: '8px 20px', borderRadius: 8, border: '1px solid var(--border)',
                            background: holesPlayed === n ? '#1B4332' : 'transparent',
                            color: holesPlayed === n ? '#F1EEE4' : 'var(--text3)',
                            fontWeight: 600, fontSize: 14, cursor: 'pointer'
                          }}>{n}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div style={{ flex: 1 }}>
                    <label style={lbl}>FECHA</label>
                    <input type="date" value={date} onChange={e => setDate(e.target.value)} style={inp} />
                  </div>
                </div>

                <div>
                  <label style={lbl}>HOYO DE SALIDA</label>
                  <select value={startHole} onChange={e => setStartHole(parseInt(e.target.value))} style={{ ...inp, color: '#22301F', maxWidth: 140 }}>
                    {Array.from({ length: holesPlayed }, (_, i) => i + 1).map(n => (
                      <option key={n} value={n} style={{ background: '#EDEAD8', color: '#22301F' }}>{n}</option>
                    ))}
                  </select>
                  <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 6, lineHeight: 1.4 }}>
                    Por defecto 1. Útil en salidas simultáneas, cuando el grupo empieza en otro hoyo.
                  </p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* PASO 2 · JUGADORES */}
        {step === 1 && (
          <section style={card}>
            <h2 style={h2}>2 · JUGADORES</h2>
            <div style={{ marginBottom: 14 }}>
              <label style={lbl}>¿CUÁNTOS JUEGAN?</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {PLAYER_CATEGORIES.map(c => (
                  <button key={c.key} onClick={() => setPlayerCategory(c.key)} style={{
                    padding: '8px 16px', borderRadius: 8, border: '1px solid var(--border)',
                    background: playerCategory === c.key ? '#1B4332' : 'transparent',
                    color: playerCategory === c.key ? '#F1EEE4' : 'var(--text3)',
                    fontWeight: 600, fontSize: 14, cursor: 'pointer'
                  }}>{c.label}</button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {players.map((p, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 14px', borderRadius: 10, background: 'rgba(27,42,26,0.03)', border: '1px solid var(--border)' }}>
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: PLAYER_BG[i], display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12, color: 'white', flexShrink: 0 }}>
                    {p.name ? p.name[0].toUpperCase() : i + 1}
                  </div>
                  <input value={p.name} onChange={e => updatePlayer(i, 'name', e.target.value)}
                    placeholder={`Nombre del jugador ${i + 1}`} style={{ ...inp, padding: '8px 12px', flex: 1 }} />
                </div>
              ))}
            </div>

            <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              <label style={lbl}>NOMBRE DEL GRUPO (opcional)</label>
              <input type="text" value={groupName}
                onChange={e => { setGroupName(e.target.value); setGroupNameTouched(true) }}
                placeholder="Se completa solo con los nombres de los jugadores" maxLength={60} style={inp} />
              <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 6, lineHeight: 1.4 }}>
                Útil cuando varios grupos juegan el mismo día en el mismo campo.
              </p>
            </div>
          </section>
        )}

        {/* PASO 3 · MODALIDAD (+ % de handicap) */}
        {step === 2 && (
          <>
            <section style={card}>
              <h2 style={h2}>3 · MODALIDAD</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {categoryModes.map(m => (
                  <button key={m.value} onClick={() => setMode(m.value)} style={{
                    display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px',
                    borderRadius: 10, cursor: 'pointer', border: `1px solid ${mode === m.value ? m.color + '60' : 'var(--border)'}`,
                    background: mode === m.value ? `${m.color}12` : 'transparent', textAlign: 'left'
                  }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: mode === m.value ? m.color : 'var(--border2)', flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14, color: mode === m.value ? m.color : 'var(--text)' }}>{m.label}</div>
                      <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{m.desc} · {m.players}</div>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {['stroke', 'matchplay_individual', 'matchplay_dobles', 'bismarck', 'mejor_peor_suma', 'stroke_grupal'].includes(mode) && (
              <section style={card}>
                <h2 style={h2}>% HANDICAP</h2>
                <HcpPctSelector value={hcpPct} onChange={setHcpPct} />
              </section>
            )}

            {mode === 'stroke_grupal' && (
              <section style={{ ...card, border: '1px solid #38bdf830' }}>
                <h2 style={{ ...h2, color: '#2B5F7A', marginBottom: 16 }}>COMPETENCIA GRUPAL</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <div style={lbl}>¿GRUPAL?</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {[{ v: true, l: 'Sí' }, { v: false, l: 'No' }].map(o => (
                        <button key={o.l} onClick={() => setGrupal(o.v)} style={{
                          padding: '8px 22px', borderRadius: 8, border: '1px solid var(--border)',
                          background: grupal === o.v ? '#2B5F7A' : 'transparent',
                          color: grupal === o.v ? '#E9EFEA' : 'var(--text3)',
                          fontWeight: 600, fontSize: 14, cursor: 'pointer'
                        }}>{o.l}</button>
                      ))}
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 6, lineHeight: 1.4 }}>
                      Si es Grupal, todos los cuartos/tríos de la misma cancha, fecha y modalidad entran al mismo leaderboard.
                    </p>
                  </div>
                  {grupal && (
                    <div>
                      <div style={lbl}>NOMBRE DE LA COMPETENCIA</div>
                      <input value={competitionName} onChange={e => setCompetitionName(e.target.value)}
                        placeholder="Ej: Copa Las Brisas" disabled={lockedName} style={{ ...inp, opacity: lockedName ? 0.7 : 1 }} />
                      <p style={{ fontSize: 12, color: lockedName ? '#2B5F7A' : 'var(--text3)', marginTop: 6, lineHeight: 1.4 }}>
                        {lockedName
                          ? 'Ya existe una competencia grupal este día en esta cancha. Se hereda su nombre.'
                          : 'Este es el primer grupal del día en esta cancha; los siguientes heredarán este nombre.'}
                      </p>
                    </div>
                  )}
                  <div style={{ padding: 14, background: 'rgba(184,147,90,0.08)', borderRadius: 10, border: '1px solid #f59e0b20' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#B8935A', marginBottom: 10 }}>Partidos paralelos (opcional, solo dentro del cuarto/trío)</div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                      {[
                        { v: 'none' as const, l: 'Ninguno', show: true },
                        { v: 'dobles' as const, l: 'Dobles (2v2)', show: players.length === 4 || sideMatch === 'dobles' },
                        { v: 'singles' as const, l: 'Singles — todos contra todos', show: true },
                      ].filter(o => o.show).map(o => (
                        <button key={o.v} onClick={() => setSideMatch(o.v)} style={{
                          padding: '7px 14px', borderRadius: 8, border: '1px solid var(--border)',
                          background: sideMatch === o.v ? '#B8935A' : 'transparent',
                          color: sideMatch === o.v ? '#F6ECDA' : 'var(--text3)',
                          fontWeight: sideMatch === o.v ? 700 : 400, fontSize: 13, cursor: 'pointer'
                        }}>{o.l}</button>
                      ))}
                    </div>
                    {sideMatch !== 'none' && (
                      <div>
                        <div style={lbl}>% HANDICAP PARTIDOS</div>
                        <HcpPctSelector value={sideHcpPct} onChange={setSideHcpPct} />
                      </div>
                    )}
                    <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 8, lineHeight: 1.4 }}>
                      Los partidos paralelos corren en match play y no afectan el leaderboard de stroke play.
                      {sideMatch === 'dobles' && ' Dobles requiere 4 jugadores y equipos 2/2.'}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {mode === 'combinado_4' && (
              <section style={{ ...card, border: '1px solid #34d39930' }}>
                <h2 style={{ ...h2, color: '#2F6B4F', marginBottom: 16 }}>% HANDICAP POR APUESTA</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{ padding: 14, background: 'rgba(47,107,79,0.08)', borderRadius: 10, border: '1px solid #34d39920' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#2F6B4F', marginBottom: 10 }}>Dobles (T1 vs T2)</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <ModeSelector value={doblesMode} onChange={setDoblesMode} label="MODALIDAD DOBLES" />
                      <div>
                        <div style={lbl}>% HANDICAP DOBLES</div>
                        <HcpPctSelector value={doblesHcpPct} onChange={setDoblesHcpPct} />
                      </div>
                    </div>
                  </div>
                  <div style={{ padding: 14, background: 'rgba(184,147,90,0.08)', borderRadius: 10, border: '1px solid #f59e0b20' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#B8935A', marginBottom: 10 }}>Individuales (4 partidos cruzados)</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <ModeSelector value={individualMode} onChange={setIndividualMode} label="MODALIDAD INDIVIDUALES" />
                      <div>
                        <div style={lbl}>% HANDICAP INDIVIDUALES</div>
                        <HcpPctSelector value={individualHcpPct} onChange={setIndividualHcpPct} />
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {mode === 'combinado_bismarck' && (
              <section style={{ ...card, border: '1px solid #fb923c30' }}>
                <h2 style={{ ...h2, color: '#B8703C', marginBottom: 16 }}>% HANDICAP POR APUESTA</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{ padding: 14, background: 'rgba(122,46,46,0.05)', borderRadius: 10, border: '1px solid #f8717120' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#7A2E2E', marginBottom: 10 }}>Bismarck</div>
                    <div style={lbl}>% HANDICAP BISMARCK</div>
                    <HcpPctSelector value={bismarckHcpPct} onChange={setBismarckHcpPct} />
                  </div>
                  <div style={{ padding: 14, background: 'rgba(184,147,90,0.08)', borderRadius: 10, border: '1px solid #f59e0b20' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#B8935A', marginBottom: 10 }}>Individuales (3 partidos cruzados)</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <ModeSelector value={individualMode} onChange={setIndividualMode} label="MODALIDAD INDIVIDUALES" />
                      <div>
                        <div style={lbl}>% HANDICAP INDIVIDUALES</div>
                        <HcpPctSelector value={individualHcpPct} onChange={setIndividualHcpPct} />
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {/* PASO 4 · HANDICAP (y equipos si la modalidad los usa) */}
        {step === 3 && (
          <section style={card}>
            <h2 style={h2}>4 · HANDICAP{needsTeams ? ' Y EQUIPOS' : ''}</h2>

            {needsTeams && (
              <>
                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  {[1, 2].map(t => (
                    <div key={t} style={{ flex: 1, padding: '8px 12px', borderRadius: 8, background: `${PLAYER_COLORS[t === 1 ? 0 : 2]}10`, border: `1px solid ${PLAYER_COLORS[t === 1 ? 0 : 2]}30`, fontSize: 12, color: PLAYER_COLORS[t === 1 ? 0 : 2] }}>
                      <strong>Team {t}:</strong> {players.filter(p => p.team === t).map(p => p.name || '…').join(' & ') || '—'}
                    </div>
                  ))}
                </div>
                {!teamBalanced && (
                  <div style={{ marginBottom: 10, padding: '8px 12px', borderRadius: 8, background: 'rgba(122,46,46,0.06)', border: '1px solid rgba(122,46,46,0.15)', fontSize: 12, color: '#7A2E2E' }}>
                    Cada equipo debe tener 2 jugadores. Usa los botones T1 / T2 para asignarlos.
                  </div>
                )}
              </>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {players.map((p, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 10, background: 'rgba(27,42,26,0.03)', border: '1px solid var(--border)' }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: PLAYER_BG[i], display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 11, color: 'white', flexShrink: 0 }}>
                    {p.name ? p.name[0].toUpperCase() : i + 1}
                  </div>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 14, color: PLAYER_COLORS[i], fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.name || `Jugador ${i + 1}`}
                  </span>
                  {needsTeams && (
                    <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                      {[1, 2].map(t => {
                        const col = PLAYER_COLORS[t === 1 ? 0 : 2]
                        return (
                          <button key={t} onClick={() => updatePlayer(i, 'team', t)} style={{
                            padding: '6px 10px', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                            border: `1px solid ${p.team === t ? col : 'var(--border)'}`,
                            background: p.team === t ? col : 'transparent',
                            color: p.team === t ? '#F1EEE4' : 'var(--text3)'
                          }}>T{t}</button>
                        )
                      })}
                    </div>
                  )}
                  <label style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1 }}>HCP</label>
                  <input type="number" min={0} max={54} value={p.handicap}
                    onChange={e => updatePlayer(i, 'handicap', parseInt(e.target.value) || 0)}
                    onFocus={e => e.target.select()}
                    style={{ ...inp, width: 60, padding: '7px 8px', textAlign: 'center' }} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* PASO 5 · CONFIRMAR */}
        {step === 4 && (
          <section style={card}>
            <h2 style={h2}>5 · CONFIRMAR</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
              {[
                { k: 'Campo', v: `${selectedCourse ? courseLabel(selectedCourse) : '—'}${playTwoLoops && secondCourseId ? ` + ${courseLabel(courses.find(c => c.id === secondCourseId) || { name: "—" })}` : ''}`, s: 0 },
                { k: 'Hoyos', v: `${holesPlayed} · salida hoyo ${startHole}`, s: 0 },
                { k: 'Fecha', v: new Date(date + 'T00:00:00').toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }), s: 0 },
                { k: 'Modalidad', v: modeInfo?.label || mode, s: 2 },
                {
                  k: '% Handicap', s: 2,
                  v: mode === 'combinado_4' ? `Dobles ${doblesMode === 'stroke' ? 'stroke' : 'match'} ${pctTxt(doblesHcpPct)} · Individuales ${individualMode === 'stroke' ? 'stroke' : 'match'} ${pctTxt(individualHcpPct)}`
                    : mode === 'combinado_bismarck' ? `Bismarck ${pctTxt(bismarckHcpPct)} · Individuales ${individualMode === 'stroke' ? 'stroke' : 'match'} ${pctTxt(individualHcpPct)}`
                    : pctTxt(hcpPct)
                },
                ...(mode === 'stroke_grupal' && grupal ? [{ k: 'Competencia', v: competitionName || '—', s: 2 }] : []),
                ...(groupName.trim() ? [{ k: 'Grupo', v: groupName.trim(), s: 1 }] : []),
              ].map(row => (
                <div key={row.k} style={{ display: 'flex', gap: 12, alignItems: 'baseline', borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
                  <span style={{ width: 96, flexShrink: 0, fontSize: 11, letterSpacing: 1, color: 'var(--text3)' }}>{row.k.toUpperCase()}</span>
                  <span style={{ flex: 1, color: 'var(--text)', fontWeight: 500 }}>{row.v}</span>
                  <button onClick={() => goTo(row.s)} style={{ background: 'transparent', border: 'none', color: '#B8935A', fontSize: 12, cursor: 'pointer' }}>Cambiar</button>
                </div>
              ))}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                  <span style={{ fontSize: 11, letterSpacing: 1, color: 'var(--text3)' }}>JUGADORES</span>
                  <button onClick={() => goTo(3)} style={{ background: 'transparent', border: 'none', color: '#B8935A', fontSize: 12, cursor: 'pointer' }}>Cambiar</button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {players.map((p, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 22, height: 22, borderRadius: '50%', background: PLAYER_BG[i], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: 'white' }}>{p.name[0]?.toUpperCase()}</div>
                      <span style={{ flex: 1, fontWeight: 600, color: PLAYER_COLORS[i] }}>{p.name}</span>
                      {needsTeams && <span style={{ fontSize: 11, fontWeight: 700, color: PLAYER_COLORS[p.team === 1 ? 0 : 2] }}>T{p.team}</span>}
                      <span style={{ fontSize: 12, color: 'var(--text3)' }}>HCP {p.handicap}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Navegación del wizard */}
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 30, background: 'var(--bg)', borderTop: '1px solid var(--border)', padding: '12px 16px calc(12px + env(safe-area-inset-bottom))' }}>
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          {!stepValid[step] && (courses.length > 0 || step > 0) && (
            <div style={{ fontSize: 12, color: '#7A2E2E', textAlign: 'center', marginBottom: 8 }}>{stepHint[step]}</div>
          )}
          <div style={{ display: 'flex', gap: 10 }}>
            {step > 0 && (
              <button onClick={() => goTo(step - 1)} style={{
                flex: '0 0 auto', padding: '14px 20px', borderRadius: 12, cursor: 'pointer',
                background: 'transparent', border: '1px solid var(--border2)', color: 'var(--text2)', fontSize: 14, fontWeight: 600
              }}>← Atrás</button>
            )}
            {step < STEPS.length - 1 ? (
              <button onClick={() => goTo(step + 1)} disabled={!stepValid[step]} style={{
                flex: 1, padding: 14, borderRadius: 12, border: 'none',
                background: stepValid[step] ? '#1B4332' : 'var(--border)',
                color: stepValid[step] ? '#F1EEE4' : 'var(--text3)',
                fontFamily: 'var(--display)', fontSize: 16, letterSpacing: 2,
                cursor: stepValid[step] ? 'pointer' : 'not-allowed'
              }}>SIGUIENTE · {STEPS[step + 1].toUpperCase()} →</button>
            ) : (
              <button onClick={handleStart} disabled={!isValid() || saving} style={{
                flex: 1, padding: 14, borderRadius: 12, border: 'none',
                background: !isValid() || saving ? 'var(--border)' : '#1B4332',
                color: !isValid() || saving ? 'var(--text3)' : '#F1EEE4',
                fontFamily: 'var(--display)', fontSize: 16, letterSpacing: 3,
                cursor: !isValid() || saving ? 'not-allowed' : 'pointer'
              }}>{saving ? 'INICIANDO…' : 'INICIAR PARTIDA'}</button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
