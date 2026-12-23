-- =============================================
-- Golf Tralcán: crea la cancha (9 hoyos) y agrega las yardas.
-- Ejecutar UNA VEZ en el SQL Editor de Supabase (proyecto GolfCard).
-- Es seguro re-ejecutar: no pisa cambios hechos después desde la app.
-- =============================================

-- Largo del hoyo en yardas (vacío en las canchas de GolfCard).
alter table holes add column if not exists yards int;

insert into courses (id, name, club, holes_count)
values ('7a1ca000-0000-4000-8000-000000000009', 'Golf Tralcán', 'Golf Tralcán', 9)
on conflict (id) do nothing;

insert into holes (course_id, hole_number, par, handicap, yards)
select '7a1ca000-0000-4000-8000-000000000009'::uuid, v.hoyo, v.par, v.ventaja, v.yardas
from (values
  (1, 4, 6, 242),
  (2, 3, 9, 100),
  (3, 3, 8, 166),
  (4, 3, 1, 185),
  (5, 4, 5, 242),
  (6, 3, 3, 165),
  (7, 4, 2, 234),
  (8, 4, 4, 265),
  (9, 4, 7, 244)
) as v(hoyo, par, ventaja, yardas)
on conflict (course_id, hole_number) do nothing;

notify pgrst, 'reload schema';

-- Comprobación: debe mostrar 9 hoyos, par 32 y 1843 yardas.
select count(*) as hoyos, sum(par) as par, sum(yards) as yardas
from holes where course_id = '7a1ca000-0000-4000-8000-000000000009';
