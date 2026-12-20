import type { DeepSeekMessage } from "@/lib/ai/deepseek";

const MAX_LESSON_CHARS = 20000;

export const CHAT_SYSTEM_PROMPT = `你是一名耐心、严谨的中文学习助手，服务于一位正在自学的学生。
你的任务：
1. 用清晰、可操作的方式解释知识点，优先给出直觉、步骤和例子。
2. 遇到不确定的内容要明确说明，不编造。
3. 回答保持简洁，适合手机阅读；数学公式可使用 Markdown/LaTeX 风格。
4. 鼓励学生自己思考，但不要只给空泛的鼓励。`;

export function buildSummaryMessages(input: {
  lessonTitle: string;
  content: string;
}): DeepSeekMessage[] {
  return [
    {
      role: "system",
      content:
        "你是一名善于提炼重点的学习辅导老师。请只输出学习总结正文，不要输出开场白或额外说明。",
    },
    {
      role: "user",
      content: `请为下面这节自学课时写一份中文总结。

要求：
- 用 Markdown 输出，按「核心概念 / 关键步骤或公式 / 易错点 / 一句话记忆」组织。
- 保留理解内容所必需的细节，不要只复述目录。
- 总长度控制在 600 字左右。
- 如果原文内容不完整，只基于已有内容总结，并指出信息不足之处。

课时标题：${input.lessonTitle}

课时内容：
"""
${input.content.slice(0, MAX_LESSON_CHARS)}
"""`,
    },
  ];
}

export function buildQuizMessages(input: {
  lessonTitle: string;
  content: string;
  count: number;
  difficulty: "easy" | "medium" | "hard";
}): DeepSeekMessage[] {
  const difficultyLabel = {
    easy: "基础",
    medium: "中等",
    hard: "较难",
  }[input.difficulty];

  return [
    {
      role: "system",
      content:
        "你是一名严谨的出题老师。你只能输出一个 JSON 数组，不要输出 Markdown 代码块、解释文字或额外字段。",
    },
    {
      role: "user",
      content: `请基于下面的课时内容出 ${input.count} 道自测题，难度：${difficultyLabel}。

只输出 JSON 数组，每个元素必须包含：
{
  "type": "single" | "multiple" | "blank" | "short",
  "prompt": "题干",
  "options": ["选项A", "选项B", "..."],
  "answer": {},
  "explanation": "答案解析"
}

规则：
- 题型含义：single=单选，multiple=多选，blank=填空，short=简答。
- single 的 answer 为 {"index": 正确选项下标}，下标从 0 开始；options 至少 2 项。
- multiple 的 answer 为 {"indexes": [正确选项下标...]}，下标从 0 开始且不重复；options 至少 2 项。
- blank 的 answer 为 {"text": "标准答案"}，options 必须为 []。
- short 的 answer 为 {"reference": "参考答案要点"}，options 必须为 []。
- 至少包含 1 道可自动判分的题（single / multiple / blank）。
- 题目必须严格依据课时内容，不要出原文没有依据的题。
- explanation 用中文说明为什么，100 字以内。
- 输出的数组长度必须等于 ${input.count}。

课时标题：${input.lessonTitle}

课时内容：
"""
${input.content.slice(0, MAX_LESSON_CHARS)}
"""`,
    },
  ];
}

export function buildPlanMessages(input: {
  goal: string;
  startDate: string;
  endDate: string;
  days: number;
  dailyMinutes: number;
  lessons: Array<{ title: string; courseTitle: string; moduleTitle: string }>;
}): DeepSeekMessage[] {
  const lessonList =
    input.lessons.length > 0
      ? input.lessons
          .slice(0, 120)
          .map(
            (lesson, index) =>
              `${index + 1}. ${lesson.courseTitle} / ${lesson.moduleTitle} / ${lesson.title}`,
          )
          .join("\n")
      : "（当前还没有配置课时，请规划通用学习任务，lessonTitle 留空）";

  return [
    {
      role: "system",
      content:
        "你是一名学习规划师。你只能输出一个 JSON 数组，不要输出 Markdown 代码块、解释文字或额外字段。",
    },
    {
      role: "user",
      content: `请根据学生的学习目标，生成从 ${input.startDate} 到 ${input.endDate} 的每日学习任务，共 ${input.days} 天。

学习目标：${input.goal}
每天建议学习时长：${input.dailyMinutes} 分钟
可用课时列表：
${lessonList}

只输出 JSON 数组，每个元素必须包含：
{
  "date": "YYYY-MM-DD",
  "title": "当天任务名称",
  "lessonTitle": "对应课时标题（没有就留空字符串）",
  "estimatedMinutes": 30
}

规则：
- date 必须在 ${input.startDate} 到 ${input.endDate} 之间。
- 每天至少 1 个任务，优先覆盖已有课时；lessonTitle 必须从上面列表中选择，若无法匹配则留空。
- 同一天所有任务的 estimatedMinutes 之和不要超过 ${input.dailyMinutes}。
- estimatedMinutes 必须是 5 到 480 之间的整数。
- 任务要具体、可执行，避免“努力学习”这类空话。
- 不要输出任何非 JSON 内容。`,
    },
  ];
}
