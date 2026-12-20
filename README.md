# 自学台 · 个人自学空间

一个单用户、手机优先的个人学生自学平台 PWA：**课程 → 章节 → 课时 → 资料 / 测验**，配合学习计划、AI 助手、错题本、学习统计与 Web Push 学习提醒。

- 单人口令登录，无注册、无多用户、无管理员、无公开课程、无社交、无支付
- 所有数据读写都经过服务端 API；前端不直连数据库
- 数据存 Supabase PostgreSQL，部署到 Vercel
- AI 使用 DeepSeek，只允许服务端调用
- 支持 PWA 安装、离线壳、最近页面缓存、Web Push 和 Vercel Cron

当前版本：`0.1.0`

---

## 一、功能

- **口令登录 / 退出**：`APP_PASSCODE` + HMAC Cookie，简单可靠
- **课程管理**：课程 CRUD、章节 CRUD、课时 CRUD
- **课时内容**：Markdown 编辑与渲染（`react-markdown` + `remark-gfm`）
- **学习进度**：未开始 / 学习中 / 已完成，学习时长自动累加
- **自动计时**：停留每 60 秒保存一次，切后台/离开页面时通过 `sendBeacon` 结算
- **课时笔记**：按课时保存、编辑、删除、展示
- **课时资料**：链接资料或文字备注
- **AI 总结 / AI 出题**：在课时页直接生成
- **测验**：AI 生成草稿 → 确认题目 → 答题 → 自动判分 → 逐题解析回看
- **错题本**：按题目聚合出错次数，支持查看答案与解析
- **学习计划**：AI 生成每日计划，按日期分组展示并逐项完成
- **AI 对话**：独立聊天页，保留对话历史
- **学习统计**：课时总数、完成率、学习时长、测验次数、平均分
- **学习提醒**：开启 / 关闭 Web Push、发送测试通知
- **数据备份**：导出 JSON、导入 JSON（导入前确认）
- **PWA**：manifest、Service Worker、离线页面、push 事件、notificationclick
- **定时提醒**：Vercel Cron 每天 UTC 12:00 检查未完成任务并推送

---

## 二、技术栈

- Next.js `14.2.35` App Router
- TypeScript（strict）
- Tailwind CSS 3.4
- Supabase PostgreSQL + `@supabase/supabase-js`（仅服务端 `service_role`）
- `react-markdown` + `remark-gfm`
- `web-push`
- Vercel + Vercel Cron

界面全部使用 Tailwind 与内联 SVG 图标实现，没有引入额外的 UI 组件库。

> 运行环境要求 Node.js **22 或更高版本**（`@supabase/supabase-js` 2.120 要求 Node >= 22）。推荐使用 Node 22 LTS。Vercel 项目也请把 Node.js Version 选择为 22.x。

---

## 三、完整文件树

```text
study-pwa/
├─ .env.local.example
├─ .eslintrc.json
├─ .gitignore
├─ README.md
├─ app/
│  ├─ (app)/
│  │  ├─ layout.tsx
│  │  ├─ home/page.tsx
│  │  ├─ courses/page.tsx
│  │  ├─ courses/[id]/page.tsx
│  │  ├─ lessons/[id]/page.tsx
│  │  ├─ quizzes/page.tsx
│  │  ├─ quiz/[id]/page.tsx
│  │  ├─ plan/page.tsx
│  │  ├─ wrong/page.tsx
│  │  ├─ stats/page.tsx
│  │  ├─ ai/page.tsx
│  │  └─ settings/page.tsx
│  ├─ login/page.tsx
│  ├─ api/
│  │  ├─ auth/login/route.ts
│  │  ├─ auth/logout/route.ts
│  │  ├─ courses/route.ts
│  │  ├─ courses/[id]/route.ts
│  │  ├─ modules/route.ts
│  │  ├─ modules/[id]/route.ts
│  │  ├─ lessons/route.ts
│  │  ├─ lessons/[id]/route.ts
│  │  ├─ materials/route.ts
│  │  ├─ materials/[id]/route.ts
│  │  ├─ progress/route.ts
│  │  ├─ notes/route.ts
│  │  ├─ plans/route.ts
│  │  ├─ plans/[id]/route.ts
│  │  ├─ tasks/route.ts
│  │  ├─ quizzes/route.ts
│  │  ├─ quizzes/[id]/route.ts
│  │  ├─ quizzes/[id]/attempts/route.ts
│  │  ├─ attempts/[id]/submit/route.ts
│  │  ├─ stats/route.ts
│  │  ├─ wrong-answers/route.ts
│  │  ├─ export/route.ts
│  │  ├─ import/route.ts
│  │  ├─ ai/summarize/route.ts
│  │  ├─ ai/chat/route.ts
│  │  ├─ ai/generate-quiz/route.ts
│  │  ├─ ai/generate-plan/route.ts
│  │  ├─ push/subscribe/route.ts
│  │  ├─ push/test/route.ts
│  │  └─ cron/remind/route.ts
│  ├─ layout.tsx
│  ├─ page.tsx
│  ├─ globals.css
│  ├─ error.tsx
│  └─ not-found.tsx
├─ components/
│  ├─ AppShell.tsx
│  ├─ BottomNav.tsx
│  ├─ ConfirmDialog.tsx
│  ├─ EmptyState.tsx
│  ├─ Icon.tsx
│  ├─ LoadingState.tsx
│  ├─ MarkdownView.tsx
│  ├─ Modal.tsx
│  ├─ PageHeader.tsx
│  ├─ QuizReview.tsx
│  ├─ ToastProvider.tsx
│  └─ ui.tsx
├─ hooks/
│  └─ useLessonTimer.ts
├─ lib/
│  ├─ ai/
│  │  ├─ deepseek.ts
│  │  ├─ json.ts
│  │  ├─ prompts.ts
│  │  └─ usage.ts
│  ├─ backup/tables.ts
│  ├─ client/api.ts
│  ├─ client/format.ts
│  ├─ push/webpush.ts
│  ├─ quiz/grade.ts
│  ├─ quiz/review.ts
│  ├─ supabase/admin.ts
│  ├─ auth.ts
│  ├─ env.ts
│  ├─ http.ts
│  └─ validate.ts
├─ types/
│  ├─ api.ts
│  └─ db.ts
├─ supabase/
│  └─ migrations/
│     ├─ 0001_init.sql
│     └─ 0002_push.sql
├─ public/
│  ├─ manifest.webmanifest
│  ├─ sw.js
│  ├─ icon-192.png
│  ├─ icon-512.png
│  └─ favicon.ico
├─ middleware.ts
├─ next.config.mjs
├─ package.json
├─ package-lock.json
├─ postcss.config.mjs
├─ tailwind.config.ts
├─ tsconfig.json
├─ next-env.d.ts
├─ vercel.json
```

说明：`node_modules/`、`.next/`、`.env.local` 属于本地生成或私密文件，不在上面的源码树中。临时 QA 脚本与截图也不在仓库内。

---

## 四、本地启动

### 1. 环境要求

- Node.js **22+**（推荐 Node 22 LTS）
- npm
- 一个 Supabase 项目
- 一个 DeepSeek API Key

### 2. 安装依赖

```bash
cd study-pwa
npm install
```

### 3. 配置环境变量

复制模板：

```bash
cp .env.local.example .env.local
```

Windows PowerShell：

```powershell
Copy-Item .env.local.example .env.local
```

然后填写真实值。模板已包含全部变量：

- Supabase：`SUPABASE_URL`、`SUPABASE_SERVICE_ROLE_KEY`
- 登录：`APP_PASSCODE`、`AUTH_SECRET`
- DeepSeek：`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL`
- Web Push：`VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT`
- Cron：`CRON_SECRET`

生成随机密钥：

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

为 `AUTH_SECRET` 和 `CRON_SECRET` 各生成一次。`APP_PASSCODE` 由你自己设置。

> 所有变量只在服务端读取。**不要**给任何变量添加 `NEXT_PUBLIC_` 前缀，尤其不要把 `SUPABASE_SERVICE_ROLE_KEY` 暴露到浏览器。

### 4. 初始化 Supabase

在 Supabase Dashboard 的 **SQL Editor** 中，按顺序执行：

1. `supabase/migrations/0001_init.sql`
2. `supabase/migrations/0002_push.sql`

必须按这个顺序执行，因为 `0002_push.sql` 依赖 `0001_init.sql` 中的 `set_updated_at()` 函数。

也可以使用 Supabase CLI：

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

迁移完成后会有 16 张表：

`courses`、`modules`、`lessons`、`materials`、`progress`、`notes`、`study_plans`、`tasks`、`quizzes`、`questions`、`attempts`、`attempt_answers`、`ai_conversations`、`ai_messages`、`ai_usage`、`push_subscriptions`。

关键约定：

- 所有表都开启 RLS，**不创建 policy**
- 前端不直连数据库
- 服务端使用 `service_role` 绕过 RLS
- `progress.lesson_id` 唯一
- `attempt_answers` 有 `unique(attempt_id, question_id)`
- `progress.completed` 为终态：`record_lesson_progress()` SQL 函数累计学习秒数时，不会把已完成状态改回学习中

### 5. 生成 VAPID 密钥

```bash
npx web-push generate-vapid-keys
```

将生成的 Public Key 填到 `VAPID_PUBLIC_KEY`，Private Key 填到 `VAPID_PRIVATE_KEY`。

`VAPID_SUBJECT` 可以是：

```text
mailto:you@example.com
```

VAPID 公钥会通过服务端接口 `GET /api/push/subscribe` 返回给浏览器，私钥永远不离开服务端。

### 6. 启动

```bash
npm run dev
```

打开 `http://localhost:3000`，使用 `.env.local` 中的 `APP_PASSCODE` 登录。

常用脚本：

```bash
npm run dev         # 开发模式
npm run typecheck   # TypeScript 检查
npm run lint        # ESLint
npm run build       # 生产构建
npm run start       # 启动生产构建
```

本地测试生产构建与 Service Worker：

```bash
npm run build
npm run start
```

---

## 五、环境变量

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `SUPABASE_URL` | 是 | Supabase 项目 URL，例如 `https://xxxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | 是 | Supabase 的 `service_role` key，只在服务端使用 |
| `APP_PASSCODE` | 是 | 单人口令 |
| `AUTH_SECRET` | 是 | HMAC 密钥，建议 32 字节以上随机值；修改后旧登录失效 |
| `DEEPSEEK_API_KEY` | 是 | DeepSeek API Key |
| `DEEPSEEK_BASE_URL` | 是 | 例如 `https://api.deepseek.com` |
| `DEEPSEEK_MODEL` | 是 | 例如 `deepseek-chat` |
| `VAPID_PUBLIC_KEY` | 是 | Web Push 公钥 |
| `VAPID_PRIVATE_KEY` | 是 | Web Push 私钥 |
| `VAPID_SUBJECT` | 是 | 例如 `mailto:you@example.com` |
| `CRON_SECRET` | 是 | Cron 接口的 Bearer 密钥 |

说明：

- `AUTH_SECRET` 改变后，所有旧 Cookie 立即失效，需要重新登录
- `APP_PASSCODE` 改变后，旧 Cookie 也会失效
- Vercel 上请把同样变量配置到 Production / Preview / Development 环境；修改后重新部署才会生效
- `.env.local` 已被 `.gitignore` 忽略

---

## 六、认证与访问控制

登录流程：

1. 用户提交口令到 `POST /api/auth/login`
2. 服务端使用常量时间比较校验 `APP_PASSCODE`
3. 成功后写入 `study_session` Cookie：
   - 值为 `HMAC-SHA256(key = AUTH_SECRET, message = APP_PASSCODE)`，base64url 编码
   - `httpOnly`
   - `sameSite=lax`
   - 生产环境 `secure`
   - 有效期 30 天
4. 退出登录时清除 Cookie，客户端清理 Service Worker 页面缓存

`middleware.ts`：

- 拦截除白名单外的所有页面与 API
- 页面未登录 → 重定向到 `/login`
- API 未登录 → 返回 `401 { "error": "未登录" }`
- 已登录访问 `/login` → 返回站内页面
- 白名单：
  - `/login`
  - `/api/auth/login`
  - `/manifest.webmanifest`
  - `/sw.js`
  - `/icon-192.png`
  - `/icon-512.png`
  - `/favicon.ico`
- `_next/` 构建产物不参与业务鉴权
- `/api/cron/remind` 需要 `Authorization: Bearer CRON_SECRET`，由 middleware 与 Cron 路由双重校验

安全提醒：

- 使用 `service_role` key，不要使用/暴露 `anon` key 来代替
- RLS 已开启但无 policy，这是有意设计；只有服务端 `service_role` 可以访问
- 生产环境务必使用 HTTPS（Vercel 自动提供）
- 不要提交 `.env.local`，不要将密钥写入 README、截图或前端代码

---

## 七、数据库结构

### 课程 / 学习

- `courses`：id、title、description、created_at、updated_at
- `modules`：id、course_id、title、description、position、时间字段
- `lessons`：id、module_id、title、content_markdown、estimated_minutes、position、时间字段
- `materials`：id、lesson_id、title、kind（`link` / `note`）、url、content、created_at
- `progress`：id、lesson_id（唯一）、status、study_seconds、completed_at、last_studied_at、时间字段
- `notes`：id、lesson_id、content、时间字段

### 计划 / 任务

- `study_plans`：id、title、goal、start_date、end_date、时间字段
- `tasks`：id、plan_id、lesson_id、title、lesson_title、scheduled_date、estimated_minutes、completed、completed_at、position、created_at

### 测验

- `quizzes`：id、lesson_id、title、status（`draft` / `ready`）、时间字段
- `questions`：id、quiz_id、type（`single` / `multiple` / `blank` / `short`）、prompt、options jsonb、answer jsonb、explanation、position、created_at
- `attempts`：id、quiz_id、status（`in_progress` / `graded` / `submitted`）、score、started_at、submitted_at、created_at
- `attempt_answers`：id、attempt_id、question_id、response jsonb、is_correct、created_at；`unique(attempt_id, question_id)`

题目的 `answer` 结构：

- 单选：`{ "index": 1 }`
- 多选：`{ "indexes": [0, 2] }`
- 填空：`{ "text": "..." }`
- 简答：`{ "reference": "..." }`

### AI

- `ai_conversations`：id、title、时间字段
- `ai_messages`：id、conversation_id、role、content、created_at
- `ai_usage`：id、route、model、prompt_tokens、completion_tokens、total_tokens、created_at

### Web Push

- `push_subscriptions`：id、endpoint（唯一）、p256dh、auth、user_agent、时间字段

---

## 八、核心实现说明

### 1. 课时自动计时

`hooks/useLessonTimer.ts`：

- 仅在页面可见时每秒累计
- 每满 60 秒调用 `PATCH /api/progress` 累加
- `visibilitychange` 切后台时停止计时并调用 `navigator.sendBeacon`
- `pagehide` 与组件卸载时再次用 `sendBeacon` 结算剩余秒数
- 发送失败时把秒数放回缓冲区，等待重试
- 为支持 `sendBeacon`，`/api/progress` 的 `POST` 与 `PATCH` 等价

进度更新使用 SQL RPC `record_lesson_progress(p_lesson_id, p_add_seconds, p_status)`：

- 原子累加 `study_seconds`
- `completed` 为终态
- 计时器的 `addSeconds` 请求不会把已完成状态改回 `in_progress`
- 记录 `last_studied_at`

页面在 `completed` 后仍会继续累计学习时长，但状态保持已完成。

### 2. 测验流程

- AI 出题结果保存为 `quizzes.status = 'draft'`
- 草稿页返回完整题目、正确答案与解析，供确认
- 确认后 `PATCH` 为 `ready`，再调用 `POST /api/quizzes/[id]/attempts` 开始作答
- 已发布测验在下发题目时隐藏答案与解析
- 提交时调用 `POST /api/attempts/[id]/submit`
- 判分逻辑集中在 `lib/quiz/grade.ts`：
  - 单选比较 index
  - 多选比较 indexes 集合
  - 填空忽略大小写和多余空格
  - 简答不自动判分，返回 `null`
- 得分是可自动判分题目的百分制得分
- 含简答题的作答 `status` 为 `submitted`；纯客观题作答为 `graded`
- 提交后可立即查看解析，也可通过 `GET /api/quizzes/[id]/attempts` 回看最近一次已提交作答
- 统计页平均分只统计 `score` 非空的已提交/已判分作答

### 3. 错题本

`GET /api/wrong-answers` 从 `attempt_answers.is_correct = false` 的记录出发：

- 按 `question_id` 聚合
- 统计出错次数
- 保留最近一次错误答案和最近出错时间
- 按出错次数降序、最近出错时间降序返回

简答题 `is_correct = null`，不会进入错题本。

### 4. AI

- 所有 AI 调用都在 `lib/ai/deepseek.ts` 中，只读取服务端环境变量
- `ai_usage` 记录 token 用量，记录失败不影响主流程
- `/api/ai/summarize`：基于课时内容生成总结，仅在当前页面展示，不写入数据库
- `/api/ai/chat`：保存会话与消息，保留最近 20 条历史作为上下文
- `/api/ai/generate-quiz`：只接受 JSON 数组；解析失败返回 `{ error, raw }`
- `/api/ai/generate-plan`：只接受 JSON 数组，元素为 `date` / `title` / `lessonTitle` / `estimatedMinutes`

AI 计划生成会：

- 校验日期是否落在计划范围内
- 校验 `estimatedMinutes` 是否在合理区间
- 按规范化标题匹配已有课时，匹配成功写入 `tasks.lesson_id`
- 写入 `study_plans` 与 `tasks`
- 失败时清理刚创建的计划/测验，避免留下空记录

### 5. PWA

- manifest：`public/manifest.webmanifest`
- Service Worker：`public/sw.js`
- 预缓存应用壳：manifest、图标、favicon
- 页面导航使用 network-first，并缓存最近 12 个成功页面
- 不缓存被重定向到登录页的响应，避免把登录页缓存成受保护页面
- `_next/static` 等静态资源使用 cache-first
- **所有 `/api/*` 请求都不缓存**
- 离线时按「精确页面 → `/home` → 内置离线页」回退
- 缓存超限时按时间顺序删除最旧页面缓存
- 退出登录时前端清理 `study-pages-*` 页面缓存
- **开发模式**：`AppShell` 注册 `/sw.js?dev=1`，Service Worker 保留 push 能力，但跳过页面/静态资源缓存，避免干扰 Next.js 热更新
- **生产模式**：注册 `/sw.js`，启用完整离线壳与最近页面缓存

注意：离线只保证应用壳与最近页面结构可用；业务数据 API 不缓存，离线时无法读取最新数据。

### 6. 数据导出 / 导入

- 导出路由 `GET /api/export`，包含全部 16 张表（包括 `push_subscriptions`）
- 导出时分页读取每张表，避免 Supabase `select` 默认行数限制导致漏数据
- 导入路由 `POST /api/import` 要求：
  - `app === "study-pwa"`
  - `version === 1`
  - `tables` 包含全部 16 张表的数组
  - 每行必须有合法 `id`
- 导入流程：
  1. 前端二次确认
  2. 按外键依赖逆序清空全部表
  3. 按外键依赖顺序分块插入
- 导入前请先导出一份当前备份
- 当前导入不是跨表事务；如果中途数据库报错，可能留下部分已写入数据，请修复后重试

### 7. 推送

- 订阅接口 `GET /api/push/subscribe` 返回 VAPID 公钥
- 浏览器订阅后 `POST /api/push/subscribe` 保存 endpoint、p256dh、auth
- 关闭提醒时浏览器退订，并调用 `DELETE /api/push/subscribe`
- 发送失败且状态码为 404/410 时，自动删除失效订阅
- 设置页支持开启提醒、关闭提醒、发送测试通知
- 推送通知点击后聚焦已有窗口，或打开 `/home`

### 8. 定时提醒

- `vercel.json` 配置：

```json
{
  "crons": [
    {
      "path": "/api/cron/remind",
      "schedule": "0 12 * * *"
    }
  ]
}
```

- 每天 UTC 12:00 触发（北京时间 20:00）
- 查询 `completed = false` 且 `scheduled_date <= 当天` 的任务
- 无未完成任务时跳过
- 有任务时推送标题与最多前 3 个任务标题
- 没有订阅时跳过
- 鉴权头：`Authorization: Bearer <CRON_SECRET>`

Vercel 配置了 `CRON_SECRET` 环境变量后，会自动在 Cron 请求中发送这个 Bearer 头；middleware 会对 `/api/cron/remind` 做特殊校验，路由内部也会再校验一次。

---

## 九、API 一览

除 `/api/auth/login` 与 `/api/cron/remind` 外，所有 API 都需要登录 Cookie。

### 认证

- `POST /api/auth/login`
- `POST /api/auth/logout`

### 课程 / 章节 / 课时 / 资料

- `GET / POST /api/courses`
- `GET / PATCH / DELETE /api/courses/[id]`（GET 返回章节、课时与进度）
- `POST /api/modules`
- `PATCH / DELETE /api/modules/[id]`
- `POST /api/lessons`
- `GET / PATCH / DELETE /api/lessons/[id]`（GET 返回课时、进度、笔记、资料、测验）
- `GET / POST /api/materials`（在原始要求之外补充）
- `PATCH / DELETE /api/materials/[id]`（在原始要求之外补充）

### 学习记录

- `GET / PATCH / POST /api/progress`（POST 供 `sendBeacon` 使用）
- `GET / POST / PATCH / DELETE /api/notes`

### 计划 / 任务

- `GET /api/plans`
- `GET / DELETE /api/plans/[id]`
- `GET / PATCH /api/tasks`

### 测验

- `GET / POST /api/quizzes`
- `GET / PATCH / DELETE /api/quizzes/[id]`
- `GET / POST /api/quizzes/[id]/attempts`
- `POST /api/attempts/[id]/submit`

### 统计 / 错题 / 备份

- `GET /api/stats`
- `GET /api/wrong-answers`
- `GET /api/export`
- `POST /api/import`

### AI

- `POST /api/ai/summarize`
- `GET / POST /api/ai/chat`
- `POST /api/ai/generate-quiz`
- `POST /api/ai/generate-plan`

### 推送 / Cron

- `GET / POST / DELETE /api/push/subscribe`
- `POST /api/push/test`
- `GET /api/cron/remind`（`Authorization: Bearer CRON_SECRET`）

所有 API 都做参数校验，错误响应统一为 `{ "error": "..." }`；AI JSON 解析失败时还会附加 `raw` 字段。

---

## 十、Vercel 部署

### 1. 推送到 Git

把项目推送到 GitHub / GitLab / Bitbucket。

如果仓库根目录不是项目目录，请在 Vercel 的 **Root Directory** 中填写 `study-pwa`。

### 2. 导入 Vercel

1. 在 Vercel 控制台选择 **Add New → Project**
2. 导入仓库
3. Framework Preset 选择 **Next.js**
4. Node.js Version 选择 **22.x**
5. 填写环境变量：

```text
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
APP_PASSCODE
AUTH_SECRET
DEEPSEEK_API_KEY
DEEPSEEK_BASE_URL
DEEPSEEK_MODEL
VAPID_PUBLIC_KEY
VAPID_PRIVATE_KEY
VAPID_SUBJECT
CRON_SECRET
```

6. 点击 Deploy

也可以使用 Vercel CLI：

```bash
npm install -g vercel
vercel
vercel --prod
```

部署后：

- 默认 Build Command 无需修改
- `vercel.json` 会自动注册每天 UTC 12:00 的 Cron
- 生产域名自动提供 HTTPS，满足 Service Worker 与 Web Push 的安全上下文要求
- AI 路由声明了 `maxDuration = 60`；如果部署套餐限制函数时长，请根据套餐调整或缩短 AI 请求内容

### 3. 部署后自检

1. 打开 `https://<your-domain>/login`，输错口令确认报错
2. 用 `APP_PASSCODE` 登录
3. 创建一门课程 → 添加章节 → 添加课时
4. 在课时页编辑 Markdown 内容并保存，刷新确认渲染
5. 停留 60 秒，刷新后确认学习时长增加
6. 点击「标记完成」，确认状态变为已完成
7. 再生成一次 AI 总结或 AI 测验，确认 DeepSeek 配置正确
8. 打开设置页开启学习提醒，再发送测试通知
9. 手动触发一次 Cron 并检查 Vercel 日志
10. 手机浏览器访问站点，确认 manifest、图标与 Service Worker 可加载

### 4. 手动测试 Cron

```bash
curl -i "https://<your-domain>/api/cron/remind" \
  -H "Authorization: Bearer <CRON_SECRET>"
```

返回示例：

```json
{
  "ok": true,
  "pending": 3,
  "total": 1,
  "sent": 1,
  "failed": 0,
  "removed": 0
}
```

如果没有未完成任务或没有订阅，会返回 `skipped` 字段说明跳过原因。

---

## 十一、手机安装 PWA

### 前置条件

- 必须通过 HTTPS 访问（Vercel 域名默认 HTTPS），或本机 `localhost`
- 在手机浏览器中完成一次登录
- 推荐先打开首页，让 Service Worker 完成安装与基本缓存

### Android（Chrome / Edge）

1. 用 Chrome 打开部署后的 HTTPS 地址
2. 右上角菜单 → **安装应用 / 添加到主屏幕**
3. 确认后桌面会出现「自学台」图标
4. 从桌面图标启动，进入独立窗口模式

### iPhone / iPad（Safari）

1. 用 Safari 打开部署后的 HTTPS 地址
2. 点击底部 **分享**
3. 选择 **添加到主屏幕**
4. 确认添加后，从主屏幕图标打开

Web Push 在 iOS 上需要：

- iOS 16.4 或更高版本
- 从主屏幕图标以 PWA 形式打开
- 系统通知权限已开启

### 桌面 Chrome / Edge

地址栏右侧通常会出现安装图标；也可以通过浏览器菜单选择「安装应用」。

### 开启学习提醒

1. 打开设置页
2. 点击「开启提醒」
3. 浏览器请求通知权限时选择允许
4. 点击「发送测试通知」
5. 收到通知后说明 Web Push 配置完成

注意事项：

- 推送订阅按浏览器/设备分别保存
- 如果清理了站点数据、隐私模式、换设备或导入备份后提醒失效，请重新开启提醒
- 如果浏览器拒绝通知权限，需要在浏览器或系统设置中允许本站通知
- Cron 的日期按 UTC 当天计算；UTC 12:00 对应北京时间 20:00

---

## 十二、本地验证与测试

已完成的验证：

- `npm run typecheck`：通过
- `npm run lint`：通过，无警告
- `npm run build`：通过，13 个页面和 30 个 API 路由全部构建成功
- 使用真实 Chrome 在 390×844 移动视口下，用模拟 API 逐页验证全部页面
- 交互验证：
  - 今日任务勾选
  - AI 对话发送与 Markdown 回复
  - 课时计时递增
  - 标记完成后状态保持、计时继续
  - 笔记新增、资料新增、AI 总结
  - 测验草稿确认、答题、多选/填空提交、自动判分、解析回看
  - AI 计划生成与每日任务展示
- 浏览器事件验证：
  - 页面隐藏（`visibilitychange`）时调用 `sendBeacon('/api/progress')`
  - 离开课时页时再次调用 `sendBeacon('/api/progress')`
- 生产模式 PWA 验证：
  - Service Worker 激活并控制页面
  - 应用壳资源（manifest、图标）预缓存
  - `/home` 最近页面缓存
  - `_next/static` 资源缓存
  - API 未被缓存
  - 离线可打开最近页面

当前没有连接真实 Supabase 项目与 DeepSeek Key，因此数据库真实读写与 DeepSeek API 实际返回需要在填写 `.env.local` 后按「部署后自检」复验。项目未包含自动化测试套件。

---

## 十三、常见问题

### 登录后仍然跳回登录页

- 检查 `APP_PASSCODE` 与 `AUTH_SECRET` 是否已保存
- 修改环境变量后旧 Cookie 会失效，清除站点 Cookie 后重新登录
- 生产环境检查 HTTPS 与 Cookie 的 `secure` 属性

### 接口返回 401

- 登录 Cookie 已过期或已失效
- 修改过 `APP_PASSCODE` / `AUTH_SECRET`
- Cron 接口返回 401 时检查 `CRON_SECRET` 和 `Authorization: Bearer ...` 是否一致

### 数据库表不存在 / 字段不存在

- 确认两个迁移都已按顺序执行
- 常见错误码：`42P01`（缺表）、`42703`（缺字段）
- 检查 Vercel 环境变量中的 Supabase URL 与 service_role key 是否正确

### PWA 无法安装

- 必须使用 HTTPS 或 localhost
- 确认 `/manifest.webmanifest`、`/sw.js`、`/icon-192.png`、`/icon-512.png` 返回 200
- 确认浏览器不是隐私模式
- 安装前需要至少完成一次登录
- iPhone 必须使用 Safari 的「添加到主屏幕」

### 测试通知按钮不可点击

- 需要先开启提醒，按钮才会启用
- 如果通知权限被拒绝，先到浏览器/系统设置中允许本站通知
- 确认使用的是 HTTPS
- iPhone 必须从主屏幕的 PWA 图标打开

### 测试通知发送失败

- 检查 VAPID 公钥/私钥是否来自同一组 key
- 检查 `VAPID_SUBJECT` 是否是合法的 mailto 地址
- 检查 Vercel 函数日志
- 404/410 的失效订阅会被自动删除
- 如果订阅来自旧站点数据或导入备份，关闭提醒后重新开启

### Cron 没有发送提醒

- 检查 Vercel 项目的 `CRON_SECRET` 是否已配置
- 检查 Vercel Cron 面板是否有执行记录
- 当天及之前必须存在未完成 `tasks`
- 必须有有效的 `push_subscriptions`
- 手动 curl 查看返回的 `pending`、`total`、`sent`、`failed` 字段
- 修改环境变量后需要重新部署

### AI 调用失败或 JSON 解析失败

- 检查 `DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL`
- 解析失败响应会带 `raw` 字段，可在浏览器控制台或服务端日志中查看
- AI 路由最多执行 60 秒；超时受 Vercel 套餐与网络情况影响
- 如果模型输出格式持续异常，重试一次；不需要把 AI Key 暴露到前端

### 离线时数据为空

这是预期行为：Service Worker 按要求不缓存 `/api/*`，离线只提供应用壳和最近页面结构，学习数据在联网后才会读取。

### 修改了 Service Worker 但用户仍拿到旧缓存

更新 `public/sw.js` 中的 `VERSION`，重新部署。旧缓存会在新 Service Worker 激活时清理。

---

## 十四、已知边界

- 单用户自用；没有注册、多用户、管理员、社交、支付、公开课程
- 资料仅支持链接与文字备注，不做文件上传
- Markdown 使用 `react-markdown` + `remark-gfm`，不渲染 LaTeX 数学公式；公式可以使用纯文本或代码块表示
- 简答题不自动判分，只提供参考答案；平均分只统计有自动分的作答
- 导出/导入包含全部 16 张表，包含 `push_subscriptions`；它是设备相关的，从其他设备恢复备份后可能需要重新开启提醒
- 导入按顺序逐表写入，不是跨表事务；失败时可能留下部分数据
- 离线时不缓存 API 数据
- AI 总结只在当前页面展示，不保存为历史；AI 对话保存到 `ai_conversations` / `ai_messages`
- AI 计划的 `lessonTitle` 通过规范化后的标题匹配已有课时，未匹配的任务仍会保留，但 `lesson_id` 为空
- Cron 使用 UTC 日期；UTC 12:00 对应北京时间 20:00。若使用其他时区，请留意提醒日期
- Vercel 的函数时长、Cron 配额与套餐相关；请以当前 Vercel 套餐为准
- 项目未包含自动化测试套件；交付验证基于 TypeScript、ESLint、生产构建与浏览器实测

---

## 十五、维护建议

- 变更 `APP_PASSCODE` / `AUTH_SECRET` 后，所有设备都需要重新登录
- 更换 VAPID 密钥后，旧推送订阅全部失效；需要在每台设备重新开启提醒
- 修改数据库结构时，新增迁移文件，不要修改已经执行过的线上迁移
- 修改 Service Worker 缓存策略时同步更新 `public/sw.js` 的 `VERSION`
- 生产数据库操作前按设置页导出 JSON 备份
- DeepSeek 与 Supabase 的密钥只在服务端环境变量中管理

---

**自学台** — 把今天的一小步，攒成明天的底气。
