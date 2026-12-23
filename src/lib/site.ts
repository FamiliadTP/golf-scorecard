// Golf Tralcán es un espacio aparte que usa el mismo código y la misma base de
// datos que GolfCard, pero con su propia dirección (golf-tralcan.vercel.app),
// su propia portada, ícono y clave de acceso.
//
// La cancha tiene un id fijo (lo crea supabase-tralcan.sql). Ese id es lo que
// separa ambos espacios: Tralcán solo ve lo de esta cancha y GolfCard ve todo
// lo demás.
export const TRALCAN_COURSE_ID = '7a1ca000-0000-4000-8000-000000000009'

export const TRALCAN_COOKIE = 'tralcan_acceso'
// Huella (SHA-256) de la clave en minúsculas y sin tildes.
export const TRALCAN_HASH = 'a244e70b195be2c6f3b62ef7c1dccd502cb5f5a839206563e983729483014a4b'

// Limita una consulta de `rounds` a las partidas del espacio actual.
export function scopeRounds<T>(query: T, tralcan: boolean): T {
  const q = query as any
  return tralcan
    ? q.eq('course_id', TRALCAN_COURSE_ID)
    : q.or(`course_id.is.null,course_id.neq.${TRALCAN_COURSE_ID}`)
}

// Limita una consulta de `courses` a las canchas del espacio actual.
export function scopeCourses<T>(query: T, tralcan: boolean): T {
  const q = query as any
  return tralcan ? q.eq('id', TRALCAN_COURSE_ID) : q.neq('id', TRALCAN_COURSE_ID)
}

// ¿Esta partida o cancha pertenece al espacio actual?
export const belongsHere = (courseId: string | null | undefined, tralcan: boolean) =>
  (courseId === TRALCAN_COURSE_ID) === tralcan
