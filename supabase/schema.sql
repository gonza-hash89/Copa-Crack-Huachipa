-- ============================================================
-- Copa Crack Perú · Modelo de datos del torneo
-- Ejecutar una vez en el SQL Editor de Supabase (supabase.com)
--
-- Tablas:
--   1. categorias  → categorías del torneo (Sub-08, Sub-10, Sub-12)
--   2. equipos     → academias/equipos inscritos por categoría
--   3. partidos    → programación y resultados de los encuentros
--
-- Incluye: FKs, validaciones (checks), trigger de integridad de
-- categoría y RLS con lectura pública (anon + authenticated).
-- ============================================================

-- ------------------------------------------------------------
-- 1. CATEGORÍAS
-- ------------------------------------------------------------
create table if not exists public.categorias (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null unique
                check (char_length(nombre) between 2 and 60),
  descripcion text,
  activa      boolean not null default true,
  created_at  timestamptz not null default now()
);

comment on table public.categorias is
  'Categorías oficiales del torneo (Sub-08, Sub-10, Sub-12, ...)';

-- ------------------------------------------------------------
-- 2. EQUIPOS
-- ------------------------------------------------------------
create table if not exists public.equipos (
  id           uuid primary key default gen_random_uuid(),
  nombre       text not null check (char_length(nombre) between 2 and 80),
  categoria_id uuid not null references public.categorias (id) on delete restrict,
  logo_url     text,
  activo       boolean not null default true,
  created_at   timestamptz not null default now(),
  -- Evita duplicar el mismo equipo dentro de la misma categoría
  constraint equipos_nombre_categoria_uk unique (nombre, categoria_id)
);

create index if not exists equipos_categoria_idx
  on public.equipos (categoria_id);

comment on table public.equipos is
  'Academias/equipos participantes, vinculados a una categoría';

-- ------------------------------------------------------------
-- 3. PARTIDOS
-- ------------------------------------------------------------
create table if not exists public.partidos (
  id                       uuid primary key default gen_random_uuid(),
  categoria_id             uuid not null references public.categorias (id) on delete restrict,
  numero_fecha             integer not null check (numero_fecha >= 1),
  fase                     text not null default 'Fase Regular'
                             check (fase in ('Fase Regular', 'Copa Oro', 'Copa Plata')),
  fecha_hora               timestamptz not null,
  cancha                   text,
  ubicacion                text,
  imagen_programacion_url  text,
  equipo_a_id              uuid not null references public.equipos (id) on delete restrict,
  equipo_b_id              uuid not null references public.equipos (id) on delete restrict,
  goles_a                  integer not null default 0 check (goles_a >= 0),
  goles_b                  integer not null default 0 check (goles_b >= 0),
  estado                   text not null default 'programado'
                             check (estado in ('programado', 'en_juego', 'finalizado')),
  -- Publicación diferida: solo cuando es true el marcador es público
  resultado_publicado      boolean not null default false,
  created_at               timestamptz not null default now(),
  -- Un equipo no puede jugar contra sí mismo
  constraint partidos_equipos_distintos_ck check (equipo_a_id <> equipo_b_id)
);

create index if not exists partidos_categoria_fecha_idx
  on public.partidos (categoria_id, numero_fecha);
create index if not exists partidos_estado_idx
  on public.partidos (estado);
create index if not exists partidos_fecha_hora_idx
  on public.partidos (fecha_hora);
create index if not exists partidos_publicados_idx
  on public.partidos (estado, resultado_publicado);

comment on table public.partidos is
  'Encuentros del torneo por categoría y fecha oficial. Estado: programado | en_juego | finalizado. resultado_publicado controla la visibilidad del marcador.';

-- ------------------------------------------------------------
-- 4. TRIGGER · Integridad de categoría
--    Ambos equipos deben pertenecer exactamente a la misma
--    categoría declarada en el partido.
-- ------------------------------------------------------------
create or replace function public.validar_equipos_misma_categoria()
returns trigger
language plpgsql
as $$
declare
  cat_a uuid;
  cat_b uuid;
begin
  select categoria_id into cat_a from public.equipos where id = new.equipo_a_id;
  select categoria_id into cat_b from public.equipos where id = new.equipo_b_id;

  if cat_a is null then
    raise exception 'El equipo A (%) no existe en la tabla equipos', new.equipo_a_id
      using errcode = '23503';
  end if;

  if cat_b is null then
    raise exception 'El equipo B (%) no existe en la tabla equipos', new.equipo_b_id
      using errcode = '23503';
  end if;

  if cat_a <> new.categoria_id then
    raise exception 'Integridad de categoría violada: el equipo A pertenece a la categoría %, pero el partido declara la categoría %',
      cat_a, new.categoria_id
      using errcode = '23514';
  end if;

  if cat_b <> new.categoria_id then
    raise exception 'Integridad de categoría violada: el equipo B pertenece a la categoría %, pero el partido declara la categoría %',
      cat_b, new.categoria_id
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_partidos_validar_categoria on public.partidos;
create trigger trg_partidos_validar_categoria
  before insert or update on public.partidos
  for each row
  execute function public.validar_equipos_misma_categoria();

-- ------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS)
--    Lectura pública para la web; sin escritura para anon.
-- ------------------------------------------------------------
alter table public.categorias enable row level security;
alter table public.equipos    enable row level security;
alter table public.partidos   enable row level security;

drop policy if exists "Lectura publica de categorias" on public.categorias;
create policy "Lectura publica de categorias"
  on public.categorias for select
  to anon, authenticated
  using (true);

drop policy if exists "Lectura publica de equipos" on public.equipos;
create policy "Lectura publica de equipos"
  on public.equipos for select
  to anon, authenticated
  using (true);

drop policy if exists "Lectura publica de partidos" on public.partidos;
create policy "Lectura publica de partidos"
  on public.partidos for select
  to anon, authenticated
  using (true);

-- NOTA: No se crean políticas de INSERT/UPDATE/DELETE para el rol
-- anon: la escritura del torneo debe hacerse desde el SQL Editor,
-- con la service_role key o con un panel admin autenticado.


-- ============================================================
-- SECCIÓN HEREDADA · Tabla de opiniones (Testimonios)
-- Se conserva porque la web pública la usa (app/api/opiniones).
-- ============================================================

create table if not exists public.opiniones (
  id uuid primary key default gen_random_uuid(),
  nombre_apoderado text not null check (char_length(nombre_apoderado) between 2 and 60),
  nombre_alumno text check (nombre_alumno is null or char_length(nombre_alumno) between 2 and 80),
  categoria text check (categoria is null or categoria in ('4 - 6 años', '7 - 10 años', '11 - 13 años')),
  estrellas smallint not null default 5 check (estrellas between 1 and 5),
  comentario text not null check (char_length(comentario) between 10 and 600),
  aprobado boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists opiniones_aprobado_created_idx
  on public.opiniones (aprobado, created_at desc);

alter table public.opiniones enable row level security;

drop policy if exists "Lectura publica de opiniones aprobadas" on public.opiniones;
create policy "Lectura publica de opiniones aprobadas"
  on public.opiniones for select
  to anon, authenticated
  using (aprobado = true);

drop policy if exists "Crear opinion publica" on public.opiniones;
create policy "Crear opinion publica"
  on public.opiniones for insert
  to anon, authenticated
  with check (aprobado = false);
