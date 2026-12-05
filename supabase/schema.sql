-- =====================================================================
-- Achara · Stock
-- Pegar este archivo completo en Supabase → SQL Editor → Run.
-- Se puede volver a correr sin romper nada (es idempotente).
-- =====================================================================

-- Productos ------------------------------------------------------------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  type        text not null,                 -- ej: Sahumerios
  brand       text not null default '',      -- ej: Aromanza
  variant     text not null default '',      -- ej: Frutos Rojos
  name        text not null,                 -- nombre completo para buscar
  sale_price  numeric(12,2) not null default 0 check (sale_price >= 0),
  min_stock   integer not null default 0 check (min_stock >= 0),
  created_at  timestamptz not null default now()
);

-- Ingresos de mercadería (compras a la distribuidora) -----------------
create table if not exists public.stock_entries (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  quantity    integer not null check (quantity > 0),
  unit_cost   numeric(12,2) not null check (unit_cost >= 0),
  created_at  timestamptz not null default now()
);

-- Ventas ---------------------------------------------------------------
create table if not exists public.sales (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  quantity    integer not null check (quantity > 0),
  unit_price  numeric(12,2) not null check (unit_price >= 0),
  -- costo promedio del producto en el momento de la venta (para la ganancia)
  unit_cost   numeric(12,2) not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists stock_entries_product_idx on public.stock_entries(product_id);
create index if not exists stock_entries_created_idx on public.stock_entries(created_at);
create index if not exists sales_product_idx on public.sales(product_id);
create index if not exists sales_created_idx on public.sales(created_at);

-- Resumen por producto (stock actual, invertido, vendido, ganancia) ----
create or replace view public.product_summary
with (security_invoker = true) as
select
  p.*,
  coalesce(e.units_in, 0)                              as units_in,
  coalesce(s.units_sold, 0)                            as units_sold,
  coalesce(e.units_in, 0) - coalesce(s.units_sold, 0)  as stock,
  coalesce(e.invested, 0)                              as invested,
  case when coalesce(e.units_in, 0) > 0
       then round(e.invested / e.units_in, 2) else 0 end as avg_cost,
  coalesce(s.revenue, 0)                               as revenue,
  coalesce(s.cogs, 0)                                  as cogs,
  coalesce(s.revenue, 0) - coalesce(s.cogs, 0)         as profit
from public.products p
left join (
  select product_id, sum(quantity) as units_in, sum(quantity * unit_cost) as invested
  from public.stock_entries group by product_id
) e on e.product_id = p.id
left join (
  select product_id, sum(quantity) as units_sold,
         sum(quantity * unit_price) as revenue, sum(quantity * unit_cost) as cogs
  from public.sales group by product_id
) s on s.product_id = p.id;

-- Registrar una venta de forma segura (controla que haya stock) -------
create or replace function public.register_sale(
  p_product_id uuid, p_quantity integer, p_unit_price numeric
) returns public.sales
language plpgsql
security invoker
as $$
declare
  v_in    integer;
  v_cost  numeric;
  v_sold  integer;
  v_row   public.sales;
begin
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'La cantidad tiene que ser mayor a cero';
  end if;

  -- bloquea el producto para que dos ventas simultáneas no se pisen
  perform 1 from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Producto inexistente';
  end if;

  select coalesce(sum(quantity), 0), coalesce(sum(quantity * unit_cost), 0)
    into v_in, v_cost
    from public.stock_entries where product_id = p_product_id;
  select coalesce(sum(quantity), 0) into v_sold
    from public.sales where product_id = p_product_id;

  if v_in - v_sold < p_quantity then
    raise exception 'Stock insuficiente: quedan % unidades', v_in - v_sold;
  end if;

  insert into public.sales (product_id, quantity, unit_price, unit_cost)
  values (p_product_id, p_quantity, p_unit_price,
          case when v_in > 0 then round(v_cost / v_in, 2) else 0 end)
  returning * into v_row;

  return v_row;
end;
$$;

-- Seguridad: solo usuarios logueados ven y modifican datos ------------
alter table public.products      enable row level security;
alter table public.stock_entries enable row level security;
alter table public.sales         enable row level security;

drop policy if exists "auth all products" on public.products;
create policy "auth all products" on public.products
  for all to authenticated using (true) with check (true);

drop policy if exists "auth all entries" on public.stock_entries;
create policy "auth all entries" on public.stock_entries
  for all to authenticated using (true) with check (true);

drop policy if exists "auth all sales" on public.sales;
create policy "auth all sales" on public.sales
  for all to authenticated using (true) with check (true);

revoke all on public.products, public.stock_entries, public.sales, public.product_summary from anon;
revoke execute on function public.register_sale(uuid, integer, numeric) from anon, public;
grant execute on function public.register_sale(uuid, integer, numeric) to authenticated;
