-- =========================================================
-- study-pwa · 初始业务表
-- 所有表开启 RLS，但不创建任何 policy。
-- 前端不直连数据库；服务端使用 service_role 绕过 RLS。
-- =========================================================

-- ---------- 课程 / 章节 / 课时 / 资料 ----------

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '',
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  content_markdown text not null default '',
  estimated_minutes integer not null default 30 check (estimated_minutes between 5 and 600),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  kind text not null default 'link' check (kind in ('link', 'note')),
  url text not null default '',
  content text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- 学习进度 / 笔记 ----------

create table public.progress (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references public.lessons (id) on delete cascade,
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed')),
  study_seconds integer not null default 0 check (study_seconds >= 0),
  completed_at timestamptz,
  last_studied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 学习计划 / 每日任务 ----------

create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  goal text not null check (char_length(goal) between 1 and 1000),
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.study_plans (id) on delete cascade,
  lesson_id uuid references public.lessons (id) on delete set null,
  title text not null check (char_length(title) between 1 and 240),
  lesson_title text not null default '',
  scheduled_date date not null,
  estimated_minutes integer not null default 30 check (estimated_minutes between 5 and 600),
  completed boolean not null default false,
  completed_at timestamptz,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

-- ---------- 测验 / 题目 / 作答 ----------

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.lessons (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  status text not null default 'draft' check (status in ('draft', 'ready')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  type text not null check (type in ('single', 'multiple', 'blank', 'short')),
  prompt text not null check (char_length(prompt) between 1 and 4000),
  options jsonb not null default '[]'::jsonb,
  answer jsonb not null default '{}'::jsonb,
  explanation text not null default '',
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'graded', 'submitted')),
  score numeric(5, 2) check (score is null or (score >= 0 and score <= 100)),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.attempt_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  response jsonb,
  is_correct boolean,
  created_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

-- ---------- AI ----------

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  title text not null default '新对话' check (char_length(title) between 1 and 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  role text not null check (role in ('system', 'user', 'assistant')),
  content text not null check (char_length(content) between 1 and 100000),
  created_at timestamptz not null default now()
);

create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  route text not null,
  model text not null,
  prompt_tokens integer not null default 0 check (prompt_tokens >= 0),
  completion_tokens integer not null default 0 check (completion_tokens >= 0),
  total_tokens integer not null default 0 check (total_tokens >= 0),
  created_at timestamptz not null default now()
);

-- ---------- 索引 ----------

create index modules_course_position_idx on public.modules (course_id, position);
create index lessons_module_position_idx on public.lessons (module_id, position);
create index materials_lesson_idx on public.materials (lesson_id);
create index notes_lesson_created_idx on public.notes (lesson_id, created_at desc);
create index progress_status_idx on public.progress (status);
create index study_plans_created_idx on public.study_plans (created_at desc);
create index tasks_plan_date_idx on public.tasks (plan_id, scheduled_date, position);
create index tasks_date_completed_idx on public.tasks (scheduled_date, completed);
create index quizzes_lesson_created_idx on public.quizzes (lesson_id, created_at desc);
create index questions_quiz_position_idx on public.questions (quiz_id, position);
create index attempts_quiz_submitted_idx on public.attempts (quiz_id, submitted_at desc);
create index attempts_status_idx on public.attempts (status);
create index attempt_answers_attempt_idx on public.attempt_answers (attempt_id);
create index attempt_answers_question_idx on public.attempt_answers (question_id);
create index ai_conversations_updated_idx on public.ai_conversations (updated_at desc);
create index ai_messages_conversation_created_idx on public.ai_messages (conversation_id, created_at);
create index ai_usage_created_idx on public.ai_usage (created_at desc);

-- ---------- updated_at 触发器 ----------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger courses_set_updated_at
before update on public.courses
for each row execute function public.set_updated_at();

create trigger modules_set_updated_at
before update on public.modules
for each row execute function public.set_updated_at();

create trigger lessons_set_updated_at
before update on public.lessons
for each row execute function public.set_updated_at();

create trigger progress_set_updated_at
before update on public.progress
for each row execute function public.set_updated_at();

create trigger notes_set_updated_at
before update on public.notes
for each row execute function public.set_updated_at();

create trigger study_plans_set_updated_at
before update on public.study_plans
for each row execute function public.set_updated_at();

create trigger quizzes_set_updated_at
before update on public.quizzes
for each row execute function public.set_updated_at();

create trigger ai_conversations_set_updated_at
before update on public.ai_conversations
for each row execute function public.set_updated_at();

-- ---------- 学习进度原子更新 ----------
-- completed 为终态：后续计时只增加 study_seconds，不会把状态改回 in_progress。

create or replace function public.record_lesson_progress(
  p_lesson_id uuid,
  p_add_seconds integer default 0,
  p_status text default null
)
returns public.progress
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_progress public.progress;
begin
  if p_add_seconds is null or p_add_seconds < 0 or p_add_seconds > 86400 then
    raise exception 'invalid seconds';
  end if;

  if p_status is not null and p_status not in ('in_progress', 'completed') then
    raise exception 'invalid status';
  end if;

  if p_add_seconds = 0 and p_status is null then
    raise exception 'no progress update';
  end if;

  insert into public.progress as p (
    lesson_id,
    status,
    study_seconds,
    completed_at,
    last_studied_at
  )
  values (
    p_lesson_id,
    coalesce(p_status, 'in_progress'),
    p_add_seconds,
    case when p_status = 'completed' then now() else null end,
    case when p_add_seconds > 0 then now() else null end
  )
  on conflict (lesson_id) do update
    set study_seconds = p.study_seconds + excluded.study_seconds,
        status = case
          when p.status = 'completed' then 'completed'
          when p_status = 'completed' then 'completed'
          else 'in_progress'
        end,
        completed_at = case
          when p.status = 'completed' then p.completed_at
          when p_status = 'completed' then coalesce(p.completed_at, now())
          else p.completed_at
        end,
        last_studied_at = case
          when p_add_seconds > 0 then now()
          else p.last_studied_at
        end,
        updated_at = now()
  returning * into v_progress;

  return v_progress;
end;
$$;

-- ---------- RLS：全部开启，不写 policy ----------

alter table public.courses enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.materials enable row level security;
alter table public.progress enable row level security;
alter table public.notes enable row level security;
alter table public.study_plans enable row level security;
alter table public.tasks enable row level security;
alter table public.quizzes enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_answers enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_usage enable row level security;
