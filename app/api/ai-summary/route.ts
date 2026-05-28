import { NextResponse } from "next/server";
import { z } from "zod";
import { generateObject } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";

const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!,
});

const AiSummarySchema = z.object({
  summary: z.string().min(1),
  urgentTasks: z.array(z.string()).max(10),
  insights: z.array(z.string()).max(10),
  recommendations: z.array(z.string()).max(10),
});

const RequestSchema = z.object({
  todos: z
    .array(
      z.object({
        title: z.string(),
        description: z.string().optional(),
        created_date: z.string().optional(),
        due_date: z.string().nullable().optional(),
        priority: z.enum(["high", "medium", "low"]),
        category: z.enum(["공부", "업무", "일정", "개인"]),
        completed: z.boolean(),
      })
    )
    .max(200),
  period: z.enum(["today", "week"]),
  now: z.string().optional(),
  timezone: z.string().optional().default("Asia/Seoul"),
});

function getYmdInTimezone(timeZone: string, iso: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function parseYmd(ymd: string) {
  const [y, m, d] = ymd.split("-").map((v) => Number(v));
  return { y, m, d };
}

function compareYmd(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function startOfWeekMonday(ymd: string) {
  // ymd(YYYY-MM-DD) 기준으로 '그 날짜'의 요일 계산을 UTC에서 안정적으로 수행
  const { y, m, d } = parseYmd(ymd);
  const localMidnightUtc = new Date(Date.UTC(y, m - 1, d));
  const day = localMidnightUtc.getUTCDay(); // 0(Sun) - 6(Sat)
  const diffToMonday = (day + 6) % 7; // Monday -> 0
  const mondayUtc = new Date(localMidnightUtc);
  mondayUtc.setUTCDate(localMidnightUtc.getUTCDate() - diffToMonday);

  const y2 = mondayUtc.getUTCFullYear();
  const m2 = String(mondayUtc.getUTCMonth() + 1).padStart(2, "0");
  const d2 = String(mondayUtc.getUTCDate()).padStart(2, "0");
  return `${y2}-${m2}-${d2}`;
}

function bucketByTimeOfDay(hour: number) {
  if (hour >= 6 && hour <= 11) return "아침";
  if (hour >= 12 && hour <= 13) return "점심";
  if (hour >= 14 && hour <= 17) return "오후";
  if (hour >= 18 && hour <= 20) return "저녁";
  return "밤";
}

function getHourInTimezone(timeZone: string, iso: string) {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "2-digit",
      hour12: false,
    }).format(new Date(iso))
  );
}

function addDaysYmd(ymd: string, days: number) {
  const { y, m, d } = parseYmd(ymd);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function getYmdRangeForPeriod(
  period: "today" | "week",
  todayYmd: string,
  weekStartYmd: string
) {
  if (period === "today") {
    return { start: todayYmd, end: todayYmd };
  }

  const end = addDaysYmd(weekStartYmd, 6);
  return { start: weekStartYmd, end };
}

function isInRange(ymd: string, start: string, end: string) {
  return compareYmd(ymd, start) >= 0 && compareYmd(ymd, end) <= 0;
}

function topEntryLabel(record: Record<string, number>) {
  const entries = Object.entries(record);
  if (!entries.length) return "없음";
  const sorted = [...entries].sort((a, b) => b[1] - a[1]);
  return sorted[0][1] > 0 ? sorted[0][0] : "없음";
}

function percentage(numerator: number, denominator: number) {
  if (!denominator) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function getWeekdayInTimezone(timeZone: string, iso: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone,
    weekday: "long",
  }).format(new Date(iso));
}

export async function POST(request: Request) {
  try {
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json(
        { error: "AI 설정이 구성되지 않았습니다." },
        { status: 500 }
      );
    }

    const json = await request.json();
    const { todos, period, now, timezone } = RequestSchema.parse(json);

    const referenceNowIso = now ?? new Date().toISOString();

    const todayYmd = getYmdInTimezone(timezone, referenceNowIso);
    const weekStartYmd = startOfWeekMonday(todayYmd);
    const currentRange = getYmdRangeForPeriod(period, todayYmd, weekStartYmd);
    const previousRange =
      period === "today"
        ? { start: addDaysYmd(todayYmd, -1), end: addDaysYmd(todayYmd, -1) }
        : {
            start: addDaysYmd(currentRange.start, -7),
            end: addDaysYmd(currentRange.end, -7),
          };

    const filterByRange = (t: (typeof todos)[number], start: string, end: string) => {
      if (!t.due_date) return false;
      const dueYmd = getYmdInTimezone(timezone, t.due_date);
      return isInRange(dueYmd, start, end);
    };

    const filteredTodos = todos.filter((t) =>
      filterByRange(t, currentRange.start, currentRange.end)
    );
    const previousTodos = todos.filter((t) =>
      filterByRange(t, previousRange.start, previousRange.end)
    );

    const total = filteredTodos.length;
    const completedCount = filteredTodos.filter((t) => t.completed).length;
    const completionRate = percentage(completedCount, total);

    const prevTotal = previousTodos.length;
    const prevCompleted = previousTodos.filter((t) => t.completed).length;
    const prevCompletionRate = percentage(prevCompleted, prevTotal);
    const completionRateDelta =
      Math.round((completionRate - prevCompletionRate) * 10) / 10;

    const priorityCounts = filteredTodos.reduce(
      (acc, t) => {
        acc[t.priority] += 1;
        return acc;
      },
      { high: 0, medium: 0, low: 0 } as Record<"high" | "medium" | "low", number>
    );
    const priorityCompletion = (["high", "medium", "low"] as const).reduce(
      (acc, p) => {
        const items = filteredTodos.filter((t) => t.priority === p);
        const done = items.filter((t) => t.completed).length;
        acc[p] = {
          total: items.length,
          completed: done,
          rate: percentage(done, items.length),
        };
        return acc;
      },
      {} as Record<
        "high" | "medium" | "low",
        { total: number; completed: number; rate: number }
      >
    );

    const overdueIncomplete = filteredTodos.filter((t) => {
      if (!t.due_date || t.completed) return false;
      const dueYmd = getYmdInTimezone(timezone, t.due_date);
      return compareYmd(dueYmd, todayYmd) < 0;
    }).length;

    const dueDatedTodos = filteredTodos.filter((t) => t.due_date);
    const onTimeCount = dueDatedTodos.filter((t) => {
      if (!t.completed || !t.due_date) return false;
      const dueYmd = getYmdInTimezone(timezone, t.due_date);
      return compareYmd(dueYmd, todayYmd) >= 0;
    }).length;
    const deadlineComplianceRate = percentage(onTimeCount, dueDatedTodos.length);

    const dueDateList = filteredTodos
      .filter((t) => t.due_date && !t.completed)
      .map((t) => t.due_date as string)
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

    const dueSoon = dueDateList.slice(0, 3);

    // 시간대별 업무 집중도: category === '업무'만 본다.
    const workBucketCounts = filteredTodos
      .filter((t) => t.category === "업무" && t.due_date)
      .reduce(
        (acc, t) => {
          const hour = Number(
            getHourInTimezone(timezone, t.due_date as string)
          );
          const bucket = bucketByTimeOfDay(hour);
          acc[bucket] += 1;
          return acc;
        },
        { 아침: 0, 점심: 0, 오후: 0, 저녁: 0, 밤: 0 } as Record<
          "아침" | "점심" | "오후" | "저녁" | "밤",
          number
        >
      );

    // urgentTasks 후보를 간단히 뽑아 AI에 힌트로 제공
    const urgentCandidates = filteredTodos
      .filter((t) => !t.completed)
      .sort((a, b) => {
        const pScore = (p: "high" | "medium" | "low") =>
          p === "high" ? 0 : p === "medium" ? 1 : 2;
        return pScore(a.priority) - pScore(b.priority);
      })
      .slice(0, 10)
      .map((t) => t.title);

    const completedWithDue = filteredTodos.filter((t) => t.completed && t.due_date);
    const productiveWeekday = topEntryLabel(
      completedWithDue.reduce((acc, t) => {
        const key = getWeekdayInTimezone(timezone, t.due_date as string);
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    );
    const productiveTimeBucket = topEntryLabel(
      completedWithDue.reduce((acc, t) => {
        const key = bucketByTimeOfDay(
          getHourInTimezone(timezone, t.due_date as string)
        );
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    );

    const delayedCategoryPattern = topEntryLabel(
      filteredTodos
        .filter((t) => !t.completed && t.due_date)
        .filter((t) => compareYmd(getYmdInTimezone(timezone, t.due_date as string), todayYmd) < 0)
        .reduce((acc, t) => {
          acc[t.category] = (acc[t.category] ?? 0) + 1;
          return acc;
        }, {} as Record<string, number>)
    );

    const easyTaskPattern = topEntryLabel(
      filteredTodos
        .filter((t) => t.completed)
        .reduce((acc, t) => {
          const key = `${t.priority}/${t.category}`;
          acc[key] = (acc[key] ?? 0) + 1;
          return acc;
        }, {} as Record<string, number>)
    );

    const { object } = await generateObject({
      model: google("gemini-2.5-flash"),
      schema: AiSummarySchema,
      prompt: [
        "너는 사용자의 할 일 습관을 분석해 주는 AI 생산성 코치다.",
        "한국어로 자연스럽고 친근한 문체를 유지하고, 긍정적인 톤으로 동기부여를 포함해라.",
        "사용자가 잘한 점을 반드시 1개 이상 강조하고, 개선점은 격려형 표현으로 제시해라.",
        "",
        `분석 기간: ${period === "today" ? "오늘" : "이번 주"} (timezone: ${timezone})`,
        `기준 시각: ${referenceNowIso}`,
        "",
        "아래는 사용자의 할 일 데이터(필터된 결과)와 요약 지표다.",
        `- 현재 기간 범위: ${currentRange.start} ~ ${currentRange.end}`,
        `- 이전 기간 범위: ${previousRange.start} ~ ${previousRange.end}`,
        `- 총 할 일: ${total}개`,
        `- 완료: ${completedCount}개`,
        `- 완료율: ${completionRate}%`,
        `- 이전 기간 완료율: ${prevCompletionRate}%`,
        `- 이전 기간 대비 완료율 변화: ${completionRateDelta > 0 ? "+" : ""}${completionRateDelta}%p`,
        `- 우선순위 분포: high=${priorityCounts.high}, medium=${priorityCounts.medium}, low=${priorityCounts.low}`,
        `- 우선순위별 완료율: high=${priorityCompletion.high.rate}%, medium=${priorityCompletion.medium.rate}%, low=${priorityCompletion.low.rate}%`,
        `- 마감일 준수율(기한 있는 완료 작업 기준): ${deadlineComplianceRate}%`,
        `- 기한 경과 미완료(연기 추정) 건수: ${overdueIncomplete}개`,
        `- 완료되지 않은 마감 상위 3개(due_date 오름차순): ${dueSoon.join(", ") || "없음"}`,
        `- 시간대별 업무 집중도(업무 카테고리 기준): 아침=${workBucketCounts["아침"]}, 점심=${workBucketCounts["점심"]}, 오후=${workBucketCounts["오후"]}, 저녁=${workBucketCounts["저녁"]}, 밤=${workBucketCounts["밤"]}`,
        `- 가장 생산적인 요일(완료 작업 기준): ${productiveWeekday}`,
        `- 가장 생산적인 시간대(완료 작업 기준): ${productiveTimeBucket}`,
        `- 자주 미루는 작업 유형(카테고리): ${delayedCategoryPattern}`,
        `- 완료하기 쉬운 작업 공통 패턴(우선순위/카테고리): ${easyTaskPattern}`,
        "",
        "긴급 작업 후보(제목만):",
        urgentCandidates.length ? urgentCandidates.join(", ") : "없음",
        "",
        "필터된 할 일 목록(분석용, 일부 필드):",
        JSON.stringify(
          filteredTodos.map((t) => ({
            title: t.title,
            priority: t.priority,
            category: t.category,
            completed: t.completed,
            due_date: t.due_date ?? null,
          })),
          null,
          0
        ),
        "",
        "분석 요구사항:",
        "1) 완료율 분석: 일일/주간 완료율, 우선순위별 완료 패턴, 이전 기간 대비 개선도를 반드시 반영",
        "2) 시간 관리 분석: 마감일 준수율, 연기된 할 일(기한 경과 미완료)의 빈도/패턴, 시간대별 업무 집중도 포함",
        "3) 생산성 패턴: 가장 생산적인 요일/시간대, 자주 미루는 작업 유형, 완료하기 쉬운 작업 특징 포함",
        "4) 실행 가능한 추천: 구체적 시간관리 팁, 우선순위 조정/일정 재배치 제안, 과부하를 줄이는 분산 전략 포함",
        "5) 긍정적 피드백: 잘하고 있는 점 + 동기부여 문장을 포함",
        "6) 기간별 차별화:",
        "   - 오늘의 요약(today): 당일 집중도와 남은 할 일 우선순위를 특히 강조",
        "   - 이번 주 요약(week): 주간 패턴 분석과 다음 주 계획 제안을 포함",
        "",
        "출력 규칙:",
        "- JSON 형식만 반환 (다른 텍스트 금지).",
        "- keys는 반드시: summary, urgentTasks, insights, recommendations",
        "- summary는 이해하기 쉽고 바로 실행 가능한 문장으로 1~2문장.",
        "- urgentTasks는 제목 문자열 배열로, 2~5개를 권장.",
        "- insights와 recommendations 각각 2~5개를 권장.",
        "- insights/recommendations는 자연스러운 한국어 문장으로 작성하라.",
        "- recommendations는 실행 가능하도록 '무엇을 언제/어떻게' 형태로 작성하라.",
      ].join("\n"),
    });

    return NextResponse.json(object);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message.toLowerCase() : String(error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "잘못된 요청입니다. 입력 형식을 확인해 주세요." },
        { status: 400 }
      );
    }

    if (message.includes("429") || message.includes("rate limit")) {
      return NextResponse.json(
        { error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: "AI 처리 실패로 요약을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 }
    );
  }
}

