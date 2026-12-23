-- SOFRA: Grundschema für den späteren Betrieb mit Konten und gemeinsamen Haushalten.
-- Die App nutzt es noch NICHT, sie speichert zurzeit lokal im Browser.
--
-- Zugriffsregeln:
--   Katalog (Rezepte, Zutaten …)      alle lesen, niemand schreibt über die API
--   Persönliches (Profil, Allergien)  nur die Person selbst, nie der Haushalt
--   Gemeinsames (Vorrat, Plan, Liste) alle Mitglieder des Haushalts

create schema if not exists private;
revoke all on schema private from public;

create type public.unit as enum ('g','kg','ml','l','EL','TL','Prise','Stück','Zehe','Bund','Zweig','Blatt','Dose','Packung','Scheibe');
create type public.shopping_category as enum ('obst-gemuese','fleisch-fisch','milchprodukte','trocken','gewuerze','sonstiges');
create type public.diet as enum ('alles','gefluegel','pescetarisch','vegetarisch','vegan');
create type public.meal_slot as enum ('fruehstueck','mittag','abend');
create type public.household_role as enum ('owner','member');

-- ───────────── Katalog ─────────────

create table public.cuisines (id text primary key, name text not null unique);
create table public.recipe_categories (id text primary key, name text not null unique, position smallint not null);
create table public.allergens (id text primary key, name text not null unique);
create table public.kitchen_appliances (id text primary key, name text not null unique);

create table public.ingredients (
  id text primary key,
  name text not null unique,
  plural text not null,
  aliases text[] not null default '{}',
  category public.shopping_category not null,
  kind text not null check (kind in ('pflanzlich','fleisch','gefluegel','fisch','milch','ei','honig')),
  grams_per_unit jsonb not null check (jsonb_typeof(grams_per_unit) = 'object'),
  shop_unit public.unit not null,
  fdc_id integer,
  is_free boolean not null default false,
  is_basic boolean not null default false,
  is_vegetable boolean not null default false,
  may_contain_rennet boolean not null default false,
  is_haram boolean not null default false
);

create table public.ingredient_allergens (
  ingredient_id text not null references public.ingredients on delete cascade,
  allergen_id text not null references public.allergens,
  -- true: sicher enthalten, false: je nach Produkt möglich
  certain boolean not null,
  primary key (ingredient_id, allergen_id)
);

create table public.recipes (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  original_name text not null,
  description text not null,
  category_id text not null references public.recipe_categories,
  cuisine_id text not null references public.cuisines,
  region text,
  region_source_url text,
  servings smallint not null check (servings between 1 and 50),
  prep_minutes integer not null check (prep_minutes >= 0),
  cook_minutes integer not null check (cook_minutes >= 0),
  rest_minutes integer not null check (rest_minutes >= 0),
  difficulty smallint not null check (difficulty between 1 and 3),
  tastes text[] not null default '{}',
  is_family boolean not null default false,
  is_classic boolean not null default false,
  good_as_leftover boolean not null default false,
  tip text,
  reviewed boolean not null default false,
  added_at date not null,
  -- Herkunft nur mit Beleg
  check ((region is null) = (region_source_url is null))
);

create table public.recipe_ingredients (
  recipe_id text not null references public.recipes on delete cascade,
  position smallint not null,
  ingredient_id text not null references public.ingredients,
  amount numeric(10,3) check (amount > 0),
  unit public.unit not null,
  note text,
  group_name text,
  optional boolean not null default false,
  frying boolean not null default false,
  primary key (recipe_id, position)
);

create table public.recipe_steps (
  recipe_id text not null references public.recipes on delete cascade,
  position smallint not null check (position >= 1),
  text text not null,
  timer_minutes integer check (timer_minutes > 0),
  primary key (recipe_id, position)
);

-- Gleiche requirement = Alternativen, verschiedene = alle nötig. requirement null = nur Hinweis.
create table public.recipe_appliances (
  recipe_id text not null references public.recipes on delete cascade,
  appliance_id text not null references public.kitchen_appliances,
  requirement smallint,
  note text,
  primary key (recipe_id, appliance_id)
);

-- ───────────── Personen und Haushalte ─────────────

create table public.user_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text check (char_length(display_name) between 1 and 80),
  -- Allergien und religiöse Speiseregeln sind besondere Daten (Art. 9 DSGVO): nur mit Einwilligung.
  sensitive_consent_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  adults smallint not null default 2 check (adults between 0 and 20),
  children smallint not null default 0 check (children between 0 and 20),
  cook_for smallint not null default 2 check (cook_for between 1 and 20),
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role public.household_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table public.household_appliances (
  household_id uuid not null references public.households on delete cascade,
  appliance_id text not null references public.kitchen_appliances,
  primary key (household_id, appliance_id)
);

create table public.preferences (
  user_id uuid primary key references public.user_profiles on delete cascade,
  diet public.diet not null default 'alles',
  halal boolean not null default false,
  likes text[] not null default '{}' check (likes <@ array['fleisch','haehnchen','fisch']),
  goals text[] not null default '{}' check (goals <@ array['proteinreich','gemuesereich','kalorienbewusst','low-carb']),
  tastes text[] not null default '{}' check (tastes <@ array['traditionell','hausmannskost','regional','modern','international']),
  max_minutes integer check (max_minutes > 0),
  plan_breakfast boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.user_allergens (
  user_id uuid not null references public.user_profiles on delete cascade,
  allergen_id text not null references public.allergens,
  primary key (user_id, allergen_id)
);

create table public.user_excluded_ingredients (
  user_id uuid not null references public.user_profiles on delete cascade,
  ingredient_id text not null references public.ingredients,
  primary key (user_id, ingredient_id)
);

create table public.favorites (
  user_id uuid not null references auth.users on delete cascade,
  recipe_id text not null references public.recipes on delete cascade,
  is_favorite boolean not null default false,
  is_saved boolean not null default false,
  is_tried boolean not null default false,
  note text not null default '' check (char_length(note) <= 2000),
  primary key (user_id, recipe_id)
);

create table public.recipe_ratings (
  user_id uuid not null references auth.users on delete cascade,
  recipe_id text not null references public.recipes on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  rated_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table public.cooking_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  recipe_id text not null references public.recipes on delete cascade,
  cooked_at timestamptz not null default now(),
  servings smallint not null check (servings between 1 and 50)
);

-- ───────────── Gemeinsames im Haushalt ─────────────

create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  ingredient_id text references public.ingredients,
  name text not null check (char_length(name) between 1 and 80),
  category public.shopping_category not null,
  amount numeric(10,3) check (amount > 0),
  unit public.unit not null,
  best_before date,
  added_at timestamptz not null default now()
);

create table public.meal_plans (
  household_id uuid not null references public.households on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  created_at timestamptz not null default now(),
  primary key (household_id, week_start)
);

create table public.meal_plan_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  day date not null,
  week_start date not null generated always as (day - (extract(isodow from day)::integer - 1)) stored,
  slot public.meal_slot not null,
  recipe_id text not null references public.recipes,
  servings smallint not null check (servings between 1 and 50),
  leftover_of uuid check (leftover_of <> id),
  unique (id, household_id),
  -- Erst am Ende der Transaktion geprüft, damit zwei Gerichte tauschen können.
  constraint one_meal_per_slot unique (household_id, day, slot) deferrable initially deferred,
  foreign key (household_id, week_start) references public.meal_plans on delete cascade,
  -- Reste nur aus dem eigenen Haushalt
  foreign key (leftover_of, household_id) references public.meal_plan_entries (id, household_id) on delete cascade
);

create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  name text not null default 'Einkaufsliste' check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (id, household_id)
);

create table public.shopping_list_recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  list_id uuid not null,
  recipe_id text not null references public.recipes,
  servings smallint not null check (servings between 1 and 50),
  plan_entry_id uuid,
  foreign key (list_id, household_id) references public.shopping_lists (id, household_id) on delete cascade,
  foreign key (plan_entry_id, household_id) references public.meal_plan_entries (id, household_id) on delete cascade
);

create table public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  list_id uuid not null,
  ingredient_id text references public.ingredients,
  name text not null check (char_length(name) between 1 and 80),
  category public.shopping_category not null,
  amount numeric(10,3) check (amount > 0),
  unit public.unit not null,
  checked boolean not null default false,
  removed boolean not null default false,
  -- gesetzt: Änderung an einer berechneten Zeile, gültig für diesen Bedarf; leer: selbst eingetragen
  base_grams numeric(12,3) check (base_grams >= 0),
  foreign key (list_id, household_id) references public.shopping_lists (id, household_id) on delete cascade,
  check (base_grams is null or ingredient_id is not null)
);

create index on public.recipes (category_id);
create index on public.recipes (cuisine_id);
create index on public.recipe_ingredients (ingredient_id);
create index on public.household_members (user_id);
create index on public.cooking_history (user_id, cooked_at desc);
create index on public.pantry_items (household_id, best_before);
create index on public.meal_plan_entries (household_id, week_start);
create index on public.meal_plan_entries (leftover_of);
create index on public.shopping_lists (household_id);
create index on public.shopping_list_recipes (list_id);
create index on public.shopping_list_items (list_id);

-- ───────────── Haushaltsregeln ─────────────

create function private.my_household_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.household_members where user_id = (select auth.uid())
$$;

create function private.my_owned_household_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.household_members where user_id = (select auth.uid()) and role = 'owner'
$$;

create function private.has_sensitive_consent() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_profiles where user_id = (select auth.uid()) and sensitive_consent_at is not null)
$$;

-- Wer einen Haushalt anlegt, wird dessen Verwalter.
create function private.add_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.created_by is not null then
    insert into public.household_members (household_id, user_id, role) values (new.id, new.created_by, 'owner');
  end if;
  return null;
end $$;
create trigger add_owner after insert on public.households for each row execute function private.add_owner();

-- Geht das letzte Mitglied, verschwinden die Haushaltsdaten. Geht der Verwalter, rückt jemand nach.
create function private.after_member_left() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.household_members where household_id = old.household_id) then
    delete from public.households where id = old.household_id;
  elsif not exists (select 1 from public.household_members where household_id = old.household_id and role = 'owner') then
    update public.household_members set role = 'owner'
    where household_id = old.household_id and user_id = (
      select user_id from public.household_members where household_id = old.household_id order by joined_at, user_id limit 1);
  end if;
  return null;
end $$;
create trigger after_member_left after delete on public.household_members for each row execute function private.after_member_left();

-- Widerruf der Einwilligung löscht die besonderen Daten sofort.
create function private.after_consent_withdrawn() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.user_allergens where user_id = new.user_id;
  update public.preferences set halal = false where user_id = new.user_id;
  return null;
end $$;
create trigger after_consent_withdrawn after update of sensitive_consent_at on public.user_profiles
  for each row when (old.sensitive_consent_at is not null and new.sensitive_consent_at is null)
  execute function private.after_consent_withdrawn();

revoke execute on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on function private.my_household_ids(), private.my_owned_household_ids(), private.has_sensitive_consent() to authenticated;

-- ───────────── Zugriff ─────────────

-- Nur die eigenen Tabellen: Die der Admin-Seite haben eigene Rechte.
revoke all on
  public.cuisines, public.recipe_categories, public.allergens, public.kitchen_appliances, public.ingredients,
  public.ingredient_allergens, public.recipes, public.recipe_ingredients, public.recipe_steps, public.recipe_appliances,
  public.user_profiles, public.households, public.household_members, public.household_appliances, public.preferences,
  public.user_allergens, public.user_excluded_ingredients, public.favorites, public.recipe_ratings, public.cooking_history,
  public.pantry_items, public.meal_plans, public.meal_plan_entries, public.shopping_lists, public.shopping_list_recipes,
  public.shopping_list_items
from anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['cuisines','recipe_categories','allergens','kitchen_appliances','ingredients','ingredient_allergens','recipes','recipe_ingredients','recipe_steps','recipe_appliances'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('create policy "Katalog lesen" on public.%I for select to anon, authenticated using (true)', t);
  end loop;

  foreach t in array array['user_profiles','user_excluded_ingredients','favorites','recipe_ratings','cooking_history'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "Nur eigene Daten" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;

  foreach t in array array['household_appliances','pantry_items','meal_plans','meal_plan_entries','shopping_lists','shopping_list_recipes','shopping_list_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "Mitglieder des Haushalts" on public.%I for all to authenticated using (household_id in (select private.my_household_ids())) with check (household_id in (select private.my_household_ids()))', t);
  end loop;
end $$;

alter table public.preferences enable row level security;
grant select, insert, update, delete on public.preferences to authenticated;
create policy "Nur eigene Daten" on public.preferences for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (not halal or (select private.has_sensitive_consent())));

alter table public.user_allergens enable row level security;
grant select, insert, delete on public.user_allergens to authenticated;
create policy "Nur eigene Daten" on public.user_allergens for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select private.has_sensitive_consent()));

alter table public.households enable row level security;
grant select, delete on public.households to authenticated;
grant insert (name, adults, children, cook_for), update (name, adults, children, cook_for) on public.households to authenticated;
create policy "Mitglieder lesen" on public.households for select to authenticated
  using (id in (select private.my_household_ids()) or created_by = (select auth.uid()));
create policy "Anlegen" on public.households for insert to authenticated with check (created_by = (select auth.uid()));
create policy "Mitglieder ändern" on public.households for update to authenticated using (id in (select private.my_household_ids()));
create policy "Verwalter löschen" on public.households for delete to authenticated using (id in (select private.my_owned_household_ids()));

-- Kein insert: Beitreten geht später nur über eine Einladung, die die Person selbst annimmt.
alter table public.household_members enable row level security;
grant select, delete on public.household_members to authenticated;
create policy "Mitglieder lesen" on public.household_members for select to authenticated using (household_id in (select private.my_household_ids()));
create policy "Austreten oder entfernen" on public.household_members for delete to authenticated
  using (user_id = (select auth.uid()) or household_id in (select private.my_owned_household_ids()));
