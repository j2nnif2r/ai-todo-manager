import type { Todo } from "@/lib/types/todo";

export const MOCK_USER = {
  name: "김민수",
  email: "minsu.kim@example.com",
};

export const MOCK_TODOS: Todo[] = [
  {
    id: "1",
    title: "팀 회의 준비",
    description: "내일 오전 10시 팀 회의 자료 정리 및 발표 연습",
    created_date: "2026-05-18T09:00:00.000Z",
    due_date: "2026-05-21T01:00:00.000Z",
    priority: "high",
    category: "업무",
    completed: false,
  },
  {
    id: "2",
    title: "알고리즘 스터디",
    description: "이진 탐색·그리디 문제 3개 풀이",
    created_date: "2026-05-17T14:30:00.000Z",
    due_date: "2026-05-22T15:00:00.000Z",
    priority: "medium",
    category: "공부",
    completed: false,
  },
  {
    id: "3",
    title: "병원 예약 확인",
    description: "건강검진 예약 시간 문자 확인",
    created_date: "2026-05-16T11:00:00.000Z",
    due_date: "2026-05-20T09:00:00.000Z",
    priority: "low",
    category: "일정",
    completed: true,
  },
  {
    id: "4",
    title: "장보기",
    description: "우유, 계란, 채소 구매",
    created_date: "2026-05-19T08:00:00.000Z",
    due_date: null,
    priority: "low",
    category: "개인",
    completed: false,
  },
  {
    id: "5",
    title: "분기 보고서 초안",
    description: "Q2 실적 요약 및 다음 분기 목표 정리",
    created_date: "2026-05-15T10:00:00.000Z",
    due_date: "2026-05-25T09:00:00.000Z",
    priority: "high",
    category: "업무",
    completed: false,
  },
];
