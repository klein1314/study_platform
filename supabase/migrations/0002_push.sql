-- =========================================================
-- study-pwa · Web Push 订阅
-- 依赖 0001_init.sql 中的 public.set_updated_at()
-- =========================================================

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index push_subscriptions_created_idx on public.push_subscriptions (created_at desc);

create trigger push_subscriptions_set_updated_at
before update on public.push_subscriptions
for each row execute function public.set_updated_at();

-- RLS 开启，不写 policy；仅服务端 service_role 访问。
alter table public.push_subscriptions enable row level security;
