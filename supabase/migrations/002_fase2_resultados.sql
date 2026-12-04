-- ============================================================
-- Copa Crack Perú · Migración Fase 2
-- Ejecutar en el SQL Editor de Supabase SOLO si la tabla
-- `partidos` ya existía con los estados antiguos
-- ('Programado', 'En juego', 'Finalizado').
-- Si creaste todo con el schema.sql actual, no hace falta.
-- ============================================================

-- 1. Columna de publicación diferida de resultados
alter table public.partidos
  add column if not exists resultado_publicado boolean not null default false;

-- 2. Normalizar estados existentes a minúsculas
update public.partidos
set estado = case estado
  when 'Programado'  then 'programado'
  when 'En juego'    then 'en_juego'
  when 'Finalizado'  then 'finalizado'
  else estado
end
where estado in ('Programado', 'En juego', 'Finalizado');

-- 3. Reemplazar el check constraint de estado
alter table public.partidos drop constraint if exists partidos_estado_check;
alter table public.partidos
  add constraint partidos_estado_check
  check (estado in ('programado', 'en_juego', 'finalizado'));

-- 4. Índice para consultas de publicación
create index if not exists partidos_publicados_idx
  on public.partidos (estado, resultado_publicado);

-- Nota: la escritura del panel admin usa la service_role key
-- (bypasea RLS). La web pública sigue con SELECT anónimo.
