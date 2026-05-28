import { NextResponse } from "next/server";
import { z } from "zod";
import { generateObject } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";

const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!,
});

function getTodayYmd(timezone: string, referenceNowIso: string) {
  // locale 'sv-SE'는 YYYY-MM-DD 형태로 고정해서 뽑기 쉬움
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(referenceNowIso));
}

function normalizeInput(raw: string) {
  // 1) 앞뒤 공백 제거
  let s = raw.trim();

  // 2) 연속된 공백/개행을 하나로 통합
  s = s.replace(/\s+/g, " ");

  // 3) 이모지 제거 (유니코드 pictographic)
  s = s.replace(/\p{Extended_Pictographic}/gu, "");

  // 4) 대소문자 정규화(영문만 의미 있음)
  s = s.toLowerCase();

  return s;
}

function postProcessTodoOutput(args: {
  output: unknown;
  referenceNowIso: string;
  timezone: string;
}) {
  // generateObject + schema가 1차 검증하지만, 안정성을 위해 방어적으로 보정합니다.
  const output = args.output as {
    title?: string;
    description?: string;
    due_date?: string;
    due_time?: string;
    priority?: string;
    category?: string;
  };

  const fallbackTitle = "할 일";
  const fallbackDueTime = "09:00";

  const todayYmd = getTodayYmd(args.timezone, args.referenceNowIso);

  let title = typeof output.title === "string" ? output.title.trim() : "";
  let description =
    typeof output.description === "string" ? output.description.trim() : "";

  // 제목 길이 보정
  const TITLE_MIN = 2;
  const TITLE_MAX = 60;
  if (title.length < TITLE_MIN) {
    // 입력 문장에서 2글자 이상 뽑아 fallback(가능하면)
    title = fallbackTitle;
  }
  if (title.length > TITLE_MAX) {
    title = title.slice(0, TITLE_MAX).trim();
  }

  // due_date 보정(과거면 오늘로)
  let due_date =
    typeof output.due_date === "string" ? output.due_date.trim() : todayYmd;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due_date)) {
    due_date = todayYmd;
  }
  if (due_date < todayYmd) {
    due_date = todayYmd;
  }

  // due_time 보정
  let due_time =
    typeof output.due_time === "string" ? output.due_time.trim() : fallbackDueTime;
  if (!/^\d{2}:\d{2}$/.test(due_time)) {
    due_time = fallbackDueTime;
  }

  // 우선순위/카테고리 보정(필수 기본값)
  const prioritySet = new Set(["high", "medium", "low"]);
  const categorySet = new Set(["공부", "업무", "일정", "개인"]);

  const priority =
    typeof output.priority === "string" && prioritySet.has(output.priority)
      ? output.priority
      : "medium";

  const category =
    typeof output.category === "string" && categorySet.has(output.category)
      ? output.category
      : "개인";

  return {
    title,
    description: description.length ? description : "",
    due_date,
    due_time,
    priority,
    category,
  };
}

const AiTodoSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(""),
  due_date: z.string().min(1),
  due_time: z.string().min(1),
  priority: z.enum(["high", "medium", "low"]),
  category: z.enum(["공부", "업무", "일정", "개인"]),
});

const RequestSchema = z.object({
  input: z.string().min(1, "내용을 입력해 주세요."),
  now: z.string().optional(),
  locale: z.string().optional().default("ko-KR"),
  timezone: z.string().optional().default("Asia/Seoul"),
});

export async function POST(request: Request) {
  try {
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json(
        { error: "AI 설정이 구성되지 않았습니다." },
        { status: 500 }
      );
    }

    const json = await request.json();
    const { input, now, locale, timezone } = RequestSchema.parse(json);

    const referenceNow = now ?? new Date().toISOString(); /* ISO 기반 기준 시각 */

    // 입력 검증 + 전처리
    const normalized = normalizeInput(input);

    if (!normalized) {
      return NextResponse.json(
        { error: "잘못된 입력입니다. 내용을 입력해 주세요." },
        { status: 400 }
      );
    }
    if (normalized.length > 500) {
      return NextResponse.json(
        { error: "잘못된 입력입니다. 입력은 최대 500자까지 가능합니다." },
        { status: 400 }
      );
    }
    if (normalized.length < 2) {
      return NextResponse.json(
        { error: "잘못된 입력입니다. 최소 2자 이상 입력해 주세요." },
        { status: 400 }
      );
    }

    const { object } = await generateObject({
      model: google("gemini-2.5-flash"),
      schema: AiTodoSchema,
      prompt: [
        "다음은 한국어로 작성된 할 일 문장입니다.",
        "이를 구조화된 할 일 데이터로 변환해 주세요.",
        "",
        `- 기준 시각(now): ${referenceNow}`,
        `- 로케일(locale): ${locale}`,
        `- 타임존(timezone): ${timezone}`,
        "",
        "요구 사항:",
        "",
        "A. 출력 형식(반드시 준수)",
        "- 아래 JSON 오브젝트만 반환하세요. 다른 텍스트/마크다운/설명 금지.",
        "- 키는 반드시 다음 6개만 사용하세요:",
        "  { title, description, due_date, due_time, priority, category }",
        "",
        "B. 날짜 처리 규칙(due_date: YYYY-MM-DD)",
        "- 오늘 → now의 현재 날짜",
        "- 내일 → now의 현재 날짜 + 1일",
        "- 모레 → now의 현재 날짜 + 2일",
        "- 이번 주 금요일 → 가장 가까운 '미래'의 금요일 (오늘이 금요일이면 오늘)",
        "- 다음 주 월요일 → 다음 주(week starts Monday)의 월요일 날짜",
        "- 요일/다음 주/이번 주 같은 표현이 있으면 기준 시각(now)과 timezone 기준으로 계산하세요.",
        "- 날짜 표현이 전혀 없으면 due_date는 today(now의 날짜)로 설정하세요.",
        "",
        "C. 시간 처리 규칙(due_time: HH:MM, 24시간제)",
        "- 아침 → 09:00",
        "- 점심 → 12:00",
        "- 오후 → 14:00 (단, '오후 3시'처럼 구체 시간이 있으면 그 시간으로 설정: 15:00)",
        "- 저녁 → 18:00",
        "- 밤 → 21:00",
        "- '오후/오전' + 'N시' 형태에서 분이 없으면 분은 00으로 설정하세요.",
        "- 시간이 문장에 없으면 기본값 09:00으로 설정하세요.",
        "",
        "D. 우선순위 자동 판단(priority: high|medium|low)",
        "- high: '급하게', '중요한', '빨리', '꼭', '반드시' 키워드 포함 시",
        "- medium: '보통', '적당히' 키워드 포함 시. (그 외 기본값은 medium)",
        "- low: '여유롭게', '천천히', '언젠가' 키워드 포함 시",
        "- 충돌 시 우선순위는 high > low > medium 순으로 적용하세요.",
        "",
        "E. 카테고리 분류(category: 공부|업무|일정|개인)",
        "- 업무: '회의', '보고서', '프로젝트', '업무' 키워드 포함 시",
        "- 학습/공부: '공부', '책', '강의', '학습' 키워드 포함 시",
        "- 일정: '약속', '예약', '모임', '행사', '일정' 키워드 포함 시",
        "- 건강: '운동', '병원', '건강', '요가' 키워드 포함 시 → category는 '개인'으로 매핑",
        "- 개인: '쇼핑', '친구', '가족', '개인' 키워드 포함 시",
        "- 충돌 시 우선순위는 업무 > 학습/공부 > 일정 > 건강 > 개인 순으로 적용하세요.",
        "",
        "출력은 JSON 오브젝트 하나만 생성하세요(위 A의 6개 키만).",
        "",
        `입력 문장: "${normalized}"`,
      ].join("\n"),
    });

    const processed = postProcessTodoOutput({
      output: object,
      referenceNowIso: referenceNow,
      timezone,
    });

    return NextResponse.json(processed);
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "잘못된 입력입니다. 다시 확인해 주세요." },
        { status: 400 }
      );
    }

    const message =
      error instanceof Error ? error.message.toLowerCase() : String(error);

    // Rate limit(429) 예외 처리
    if (message.includes("429") || message.includes("rate limit")) {
      return NextResponse.json(
        { error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." },
        { status: 429 }
      );
    }

    console.error("AI todo generation error:", error);
    return NextResponse.json(
      { error: "AI 처리 실패로 인해 변환에 실패했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 }
    );
  }
}

