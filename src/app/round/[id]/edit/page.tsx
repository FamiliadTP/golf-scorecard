'use client'
export const dynamic = 'force-dynamic'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import TopBar from '@/components/TopBar'
import { useTralcan } from '@/components/Site'
import { scopeCourses, belongsHere, TRALCAN_COURSE_ID } from '@/lib/site'
import { supabase, Course, GameMode, Round, RoundPlayer } from '@/lib/supabase'

const PLAYER_COLORS = ['#1B4332', '#B8935A', '#6B5B95', '#7A2E2E']
const PLAYER_BG = ['#3D7A5C', '#B8703C', '#6B5B95', '#7A2E2E']
const HCP_OPTIONS = [0, 75, 80, 100]

const MODE_LABELS: Record<string, string> = {
  stroke: 'Stroke Play', matchplay_individual: 'Match Play',
  matchplay_dobles: 'Match Play Dobles', bismarck: 'Bismarck',
  combinado_4: 'Ryder', combinado_bismarck: 'Bismarck + Individuales', mejor_peor_suma: 'Mejor, Peor y Suma'
}

const inp: React.CSSProperties = {
  background: 'rgba(27,42,26,0.04)', border: '1px solid var(--border)',
  borderRadius: 8, color: 'var(--text)', fontFamily: 'var(--body)',
  padding: '10px 12px', fontSize: 14, outline: 'none', width: '100%'
}

function HcpPctSelector({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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

interface EditPlayer { id: string; name: string; handicap: number; team: number; position: number }

export default function EditRound() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const tralcan = useTralcan()
  const [courses, setCourses] = useState<Course[]>([])
  const [round, setRound] = useState<Round | null>(null)
  const [courseId, setCourseId] = useState('')
  const [mode, setMode] = useState<GameMode>('stroke')
  const [holesPlayed, setHolesPlayed] = useState(18)
  const [startHole, setStartHole] = useState(1)
  const [groupName, setGroupName] = useState('')
  const [date, setDate] = useState('')
  const [players, setPlayers] = useState<EditPlayer[]>([])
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
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    async function load() {
      const [{ data: c }, { data: r }, { data: p }] = await Promise.all([
        scopeCourses(supabase.from('courses').select('*, holes(*)'), tralcan),
        supabase.from('rounds').select('*').eq('id', id).single(),
        supabase.from('round_players').select('*').eq('round_id', id).order('position'),
      ])
      if (!r || !belongsHere((r as any).course_id, tralcan)) { router.push('/'); return }
      const sortedCourses = [...((c || []) as any[])].sort((a, b) => (a.club || a.name).localeCompare(b.club || b.name, 'es'))
      setCourses(sortedCourses as any)
      setRound(r as any)
      setCourseId((r as any).course_id)
      setMode((r as any).mode)
      setHolesPlayed((r as any).holes_played || 18)
      setStartHole((r as any).start_hole ?? 1)
      setGroupName((r as any).group_name || '')
      setDate((r as any).date)
      setHcpPct((r as any).hcp_pct ?? 100)
      setDoblesMode((r as any).dobles_mode || 'matchplay')
      setDoblesHcpPct((r as any).dobles_hcp_pct ?? 100)
      setIndividualMode((r as any).individual_mode || 'matchplay')
      setIndividualHcpPct((r as any).individual_hcp_pct ?? 100)
      setBismarckHcpPct((r as any).bismarck_hcp_pct ?? 100)
      setGrupal((r as any).grupal ?? false)
      setCompetitionName((r as any).competition_name ?? '')
      setSideMatch(((r as any).side_match ?? 'none'))
      setSideHcpPct((r as any).side_hcp_pct ?? 100)
      setPlayers(((p || []) as any[]).map(pl => ({
        id: pl.id, name: pl.name, handicap: pl.handicap, team: pl.team || 1, position: pl.position
      })))
      setLoading(false)
    }
    load()
  }, [id, router, tralcan])

  const updatePlayer = (i: number, field: keyof EditPlayer, val: any) =>
    setPlayers(prev => prev.map((p, idx) => idx === i ? { ...p, [field]: val } : p))

  // Stroke Grupal + Grupal=Sí: hereda el nombre del primer grupal del día en la
  // misma cancha (merge por cancha + fecha + modalidad). Excluye esta misma partida.
  useEffect(() => {
    if (mode !== 'stroke_grupal' || !grupal || !courseId || !date) { setLockedName(false); return }
    let cancel = false
    supabase.from('rounds')
      .select('competition_name')
      .eq('mode', 'stroke_grupal').eq('grupal', true)
      .eq('course_id', courseId).eq('date', date).neq('id', id)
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

  const isValid = () => {
    if (!courseId) return false
    if (mode === 'stroke_grupal' && grupal && !competitionName.trim()) return false
    return players.every(p => p.name.trim())
  }

  const handleSave = async () => {
    if (!isValid() || saving) return
    setSaving(true)
    const update: any = { course_id: courseId, holes_played: holesPlayed, start_hole: startHole > holesPlayed ? 1 : startHole, group_name: groupName.trim() || null, date }
    // Tralcán tiene 9 hoyos: jugar 18 es dar dos vueltas a la misma cancha.
    if (tralcan) update.second_course_id = holesPlayed === 18 ? TRALCAN_COURSE_ID : null
    if (['stroke', 'matchplay_individual', 'matchplay_dobles', 'bismarck', 'mejor_peor_suma', 'stroke_grupal'].includes(mode)) {
      update.hcp_pct = hcpPct
    }
    if (mode === 'combinado_4') {
      update.dobles_mode = doblesMode; update.dobles_hcp_pct = doblesHcpPct
      update.individual_mode = individualMode; update.individual_hcp_pct = individualHcpPct
    }
    if (mode === 'combinado_bismarck') {
      update.bismarck_hcp_pct = bismarckHcpPct
      update.individual_mode = individualMode; update.individual_hcp_pct = individualHcpPct
    }
    if (mode === 'stroke_grupal') {
      update.grupal = grupal
      update.competition_name = grupal ? competitionName.trim() : null
      update.side_match = sideMatch
      update.side_hcp_pct = sideHcpPct
    }
    await supabase.from('rounds').update(update).eq('id', id)
    for (const p of players) {
      await supabase.from('round_players')
        .update({ name: p.name.trim(), handicap: p.handicap, team: p.team })
        .eq('id', p.id)
      await supabase.from('players').upsert({ name: p.name.trim(), last_handicap: p.handicap }, { onConflict: 'name' })
    }
    router.push(`/round/${id}`)
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text3)' }}>Cargando…</div>
  )

  // Partida finalizada: no se edita (el administrador debe reabrirla desde la tarjeta).
  if ((round as any)?.finalized_at) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <TopBar title="Editar Partida" />
      <main style={{ maxWidth: 480, margin: '0 auto', padding: '40px 16px', textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--display)', fontSize: 18, color: '#1B4332', marginBottom: 10 }}>🔒 Partida finalizada</div>
        <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.5, marginBottom: 18 }}>
          Esta partida ya fue finalizada y no se puede modificar. Si es necesario,
          el administrador puede reabrirla desde la tarjeta.
        </p>
        <Link href={`/round/${id}`} style={{ color: '#1B4332', fontWeight: 600 }}>← Volver a la tarjeta</Link>
      </main>
    </div>
  )

  const isDoublesMode = mode === 'combinado_4' || mode === 'matchplay_dobles' || mode === 'mejor_peor_suma' || (mode === 'stroke_grupal' && sideMatch === 'dobles')

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <TopBar title="Editar Partida" />

      <main style={{ maxWidth: 640, margin: '0 auto', padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* MODALIDAD — read-only */}
        <section style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
          <h2 style={{ fontFamily: 'var(--display)', fontSize: 14, letterSpacing: 2, color: 'var(--text3)', marginBottom: 8 }}>MODALIDAD</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#1B4332' }} />
            <div style={{ fontWeight: 600, fontSize: 15 }}>{MODE_LABELS[mode] || mode}</div>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 8 }}>
            La modalidad no se puede modificar. Si necesitas otra, crea una partida nueva.
          </div>
        </section>

        {/* CAMPO */}
        <section style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
          <h2 style={{ fontFamily: 'var(--display)', fontSize: 14, letterSpacing: 2, color: 'var(--text3)', marginBottom: 14 }}>CAMPO</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {!tralcan && <div>
              <label style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, display: 'block', marginBottom: 6 }}>CAMPO</label>
              <select value={courseId} onChange={e => setCourseId(e.target.value)} style={{ ...inp, color: '#22301F' }}>
                {courses.map(c => <option key={c.id} value={c.id} style={{ background: '#EDEAD8', color: '#22301F' }}>{(c as any).club || c.name}{(c as any).loop_label ? ` · ${(c as any).loop_label}` : ''}</option>)}
              </select>
            </div>}
            <div>
              <label style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, display: 'block', marginBottom: 6 }}>NOMBRE DEL GRUPO (opcional)</label>
              <input type="text" value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="Ej: Cuarteto de Pedro, Grupo 2…" maxLength={40} style={inp} />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, display: 'block', marginBottom: 6 }}>HOYOS</label>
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
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, display: 'block', marginBottom: 6 }}>FECHA</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)} style={inp} />
              </div>
            </div>
            <div>
              <label style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, display: 'block', marginBottom: 6 }}>HOYO DE SALIDA</label>
              <select value={startHole > holesPlayed ? 1 : startHole} onChange={e => setStartHole(parseInt(e.target.value))} style={{ ...inp, color: '#22301F', maxWidth: 140 }}>
                {Array.from({ length: holesPlayed }, (_, i) => i + 1).map(n => (
                  <option key={n} value={n} style={{ background: '#EDEAD8', color: '#22301F' }}>{n}</option>
                ))}
              </select>
              <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 6, lineHeight: 1.4 }}>
                Cambiarlo no borra ni mueve los scores ya anotados; solo marca el hoyo donde partió el grupo.
              </p>
            </div>
          </div>
        </section>

        {/* JUGADORES — nombres y parejas */}
        <section style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
          <h2 style={{ fontFamily: 'var(--display)', fontSize: 14, letterSpacing: 2, color: 'var(--text3)', marginBottom: 14 }}>JUGADORES</h2>

          {isDoublesMode && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
              {[1, 2].map(t => (
                <div key={t} style={{ flex: 1, padding: '8px 12px', borderRadius: 8, background: `${PLAYER_COLORS[t === 1 ? 0 : 2]}10`, border: `1px solid ${PLAYER_COLORS[t === 1 ? 0 : 2]}30`, fontSize: 12, color: PLAYER_COLORS[t === 1 ? 0 : 2] }}>
                  <strong>Team {t}:</strong> {players.filter(p => p.team === t).map(p => p.name || '…').join(' & ') || '—'}
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {players.map((p, i) => (
              <div key={p.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 14px', borderRadius: 10, background: 'rgba(27,42,26,0.03)', border: '1px solid var(--border)' }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: PLAYER_BG[i], display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12, color: 'white', flexShrink: 0 }}>
                  {isDoublesMode ? `T${p.team}` : (i + 1)}
                </div>
                <input
                  value={p.name}
                  onChange={e => updatePlayer(i, 'name', e.target.value)}
                  placeholder="Nombre del jugador..."
                  style={{ ...inp, padding: '8px 12px', flex: 1 }}
                />
                {isDoublesMode && (
                  <select value={p.team} onChange={e => updatePlayer(i, 'team', parseInt(e.target.value))}
                    style={{ ...inp, width: 84, padding: '8px 10px' }}>
                    <option value={1} style={{ background: '#EDEAD8' }}>Team 1</option>
                    <option value={2} style={{ background: '#EDEAD8' }}>Team 2</option>
                  </select>
                )}
              </div>
            ))}
          </div>
          {isDoublesMode && (
            <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 10 }}>
              Cada equipo debe quedar con 2 jugadores antes de guardar.
            </div>
          )}
        </section>

        {/* HANDICAP individual */}
        <section style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
          <h2 style={{ fontFamily: 'var(--display)', fontSize: 14, letterSpacing: 2, color: 'var(--text3)', marginBottom: 14 }}>HANDICAP</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {players.map((p, i) => (
              <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10, background: 'rgba(27,42,26,0.03)', border: '1px solid var(--border)' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: PLAYER_BG[i], display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 11, color: 'white', flexShrink: 0 }}>
                  {p.name ? p.name[0].toUpperCase() : (i + 1)}
                </div>
                <span style={{ flex: 1, fontSize: 14, color: p.name ? PLAYER_COLORS[i] : 'var(--text3)', fontWeight: p.name ? 600 : 400 }}>
                  {p.name || `Jugador ${i + 1}`}
                </span>
                <label style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, marginRight: 6 }}>HCP</label>
                <input
                  type="number" min={0} max={54}
                  value={p.handicap}
                  onChange={e => updatePlayer(i, 'handicap', parseInt(e.target.value) || 0)}
                  onFocus={e => e.target.select()}
                  style={{ ...inp, width: 64, padding: '7px 10px', textAlign: 'center' }}
                />
              </div>
            ))}
          </div>
        </section>

        {/* % HANDICAP — modos simples */}
        {['stroke', 'matchplay_individual', 'matchplay_dobles', 'bismarck', 'mejor_peor_suma', 'stroke_grupal'].includes(mode) && (
          <section style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
            <h2 style={{ fontFamily: 'var(--display)', fontSize: 14, letterSpacing: 2, color: 'var(--text3)', marginBottom: 14 }}>% HANDICAP</h2>
            <HcpPctSelector value={hcpPct} onChange={setHcpPct} />
          </section>
        )}

        {/* COMPETENCIA GRUPAL */}
        {mode === 'stroke_grupal' && (
          <section style={{ background: 'var(--surface)', border: '1px solid #38bdf830', borderRadius: 12, padding: 20 }}>
            <h2 style={{ fontFamily: 'var(--display)', fontSize: 14, letterSpacing: 2, color: '#2B5F7A', marginBottom: 16 }}>COMPETENCIA GRUPAL</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

              <div>
                <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, marginBottom: 6 }}>¿GRUPAL?</div>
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
                  Si es Grupal, todos los cuartos/tríos de la misma cancha, fecha y modalidad
                  entran al mismo leaderboard automáticamente.
                </p>
              </div>

              {grupal && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, marginBottom: 6 }}>NOMBRE DE LA COMPETENCIA</div>
                  <input
                    value={competitionName}
                    onChange={e => setCompetitionName(e.target.value)}
                    placeholder="Ej: Copa Las Brisas"
                    disabled={lockedName}
                    style={{ ...inp, opacity: lockedName ? 0.7 : 1 }}
                  />
                  <p style={{ fontSize: 12, color: lockedName ? '#2B5F7A' : 'var(--text3)', marginTop: 6, lineHeight: 1.4 }}>
                    {lockedName
                      ? 'Ya existe una competencia grupal este día en esta cancha. Se hereda su nombre.'
                      : 'Usa el mismo nombre/cancha/fecha en los demás cuartos para que se junten en el leaderboard.'}
                  </p>
                </div>
              )}

              <div style={{ padding: 14, background: 'rgba(184,147,90,0.08)', borderRadius: 10, border: '1px solid #f59e0b20' }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#B8935A', marginBottom: 10 }}>
                  Partidos paralelos (opcional, solo dentro del cuarto/trío)
                </div>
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
                    <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, marginBottom: 6 }}>% HANDICAP PARTIDOS</div>
                    <HcpPctSelector value={sideHcpPct} onChange={setSideHcpPct} />
                  </div>
                )}
                <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 8, lineHeight: 1.4 }}>
                  Los partidos paralelos corren en match play y no afectan el leaderboard.
                  {sideMatch === 'dobles' && ' Dobles requiere 4 jugadores y equipos 2/2.'}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* RYDER */}
        {mode === 'combinado_4' && (
          <section style={{ background: 'var(--surface)', border: '1px solid #34d39930', borderRadius: 12, padding: 20 }}>
            <h2 style={{ fontFamily: 'var(--display)', fontSize: 14, letterSpacing: 2, color: '#2F6B4F', marginBottom: 16 }}>% HANDICAP POR APUESTA</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ padding: 14, background: 'rgba(47,107,79,0.08)', borderRadius: 10, border: '1px solid #34d39920' }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#2F6B4F', marginBottom: 10 }}>Dobles (T1 vs T2)</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <ModeSelector value={doblesMode} onChange={setDoblesMode} label="MODALIDAD DOBLES" />
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, marginBottom: 6 }}>% HANDICAP DOBLES</div>
                    <HcpPctSelector value={doblesHcpPct} onChange={setDoblesHcpPct} />
                  </div>
                </div>
              </div>
              <div style={{ padding: 14, background: 'rgba(184,147,90,0.08)', borderRadius: 10, border: '1px solid #f59e0b20' }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#B8935A', marginBottom: 10 }}>Individuales (4 partidos cruzados)</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <ModeSelector value={individualMode} onChange={setIndividualMode} label="MODALIDAD INDIVIDUALES" />
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, marginBottom: 6 }}>% HANDICAP INDIVIDUALES</div>
                    <HcpPctSelector value={individualHcpPct} onChange={setIndividualHcpPct} />
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* COMBINADO BISMARCK */}
        {mode === 'combinado_bismarck' && (
          <section style={{ background: 'var(--surface)', border: '1px solid #fb923c30', borderRadius: 12, padding: 20 }}>
            <h2 style={{ fontFamily: 'var(--display)', fontSize: 14, letterSpacing: 2, color: '#B8703C', marginBottom: 16 }}>% HANDICAP POR APUESTA</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ padding: 14, background: 'rgba(122,46,46,0.05)', borderRadius: 10, border: '1px solid #f8717120' }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#7A2E2E', marginBottom: 10 }}>Bismarck</div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, marginBottom: 6 }}>% HANDICAP BISMARCK</div>
                  <HcpPctSelector value={bismarckHcpPct} onChange={setBismarckHcpPct} />
                </div>
              </div>
              <div style={{ padding: 14, background: 'rgba(184,147,90,0.08)', borderRadius: 10, border: '1px solid #f59e0b20' }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#B8935A', marginBottom: 10 }}>Individuales (3 partidos cruzados)</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <ModeSelector value={individualMode} onChange={setIndividualMode} label="MODALIDAD INDIVIDUALES" />
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1, marginBottom: 6 }}>% HANDICAP INDIVIDUALES</div>
                    <HcpPctSelector value={individualHcpPct} onChange={setIndividualHcpPct} />
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <Link href={`/round/${id}`} style={{
            flex: 1, padding: 16, textAlign: 'center',
            background: 'transparent', border: '1px solid var(--border2)',
            color: 'var(--text2)', borderRadius: 12,
            fontFamily: 'var(--display)', fontSize: 14, letterSpacing: 2,
            textDecoration: 'none'
          }}>CANCELAR</Link>
          <button onClick={handleSave} disabled={!isValid() || saving} style={{
            flex: 2, padding: 16,
            background: !isValid() || saving ? 'var(--border)' : '#1B4332',
            color: !isValid() || saving ? 'var(--text3)' : '#F1EEE4',
            border: 'none', borderRadius: 12,
            fontFamily: 'var(--display)', fontSize: 16, letterSpacing: 2,
            cursor: !isValid() || saving ? 'not-allowed' : 'pointer'
          }}>
            {saving ? 'GUARDANDO…' : 'GUARDAR CAMBIOS'}
          </button>
        </div>

        <div style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center', paddingTop: 4 }}>
          Los scores ya registrados se mantienen.
        </div>
      </main>
    </div>
  )
}
