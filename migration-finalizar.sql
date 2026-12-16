-- =============================================
-- Migración: "Finalizar partida"
-- Ejecutar UNA VEZ en el SQL Editor de Supabase antes de usar la nueva versión.
-- Es seguro re-ejecutar.
-- =============================================

-- Fecha/hora en que la partida se dio por finalizada (null = abierta).
alter table rounds
  add column if not exists finalized_at timestamptz;

-- Candado en la base de datos: si la partida está finalizada, no se aceptan
-- cambios de scores (protege también de teléfonos con datos pendientes que
-- se sincronicen después del cierre). Para volver a editar, el administrador
-- reabre la partida desde la app (finalized_at vuelve a null).
create or replace function prevent_scores_on_finalized_round()
returns trigger
language plpgsql
as $$
declare
  rid uuid;
  fin timestamptz;
begin
  if tg_op = 'DELETE' then rid := old.round_id; else rid := new.round_id; end if;
  select finalized_at into fin from rounds where id = rid;
  -- Si la partida ya no existe (borrado en cascada) o está abierta, se permite.
  if not found or fin is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  raise exception 'La partida está finalizada; un administrador debe reabrirla para modificarla.';
end;
$$;

drop trigger if exists scores_lock_finalized on scores;
create trigger scores_lock_finalized
  before insert or update or delete on scores
  for each row execute function prevent_scores_on_finalized_round();
