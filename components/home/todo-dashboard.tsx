"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";

import { Header } from "@/components/layout/header";
import { Toolbar } from "@/components/layout/toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { TodoForm, TodoList } from "@/components/todo";
import { createClient } from "@/lib/supabase/client";
import type {
  Todo,
  TodoFormValues,
  TodoPriorityFilter,
  TodoSortKey,
  TodoStatusFilter,
} from "@/lib/types/todo";

type TodoRow = Todo & { user_id: string };
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

type AiSummaryResponse = {
  summary: string;
  urgentTasks: string[];
  insights: string[];
  recommendations: string[];
};

const PRIORITY_LABEL: Record<"high" | "medium" | "low", string> = {
  high: "높음",
  medium: "보통",
  low: "낮음",
};

const PRIORITY_VARIANT: Record<
  "high" | "medium" | "low",
  "default" | "secondary" | "outline"
> = {
  high: "default",
  medium: "secondary",
  low: "outline",
};

export function TodoDashboard() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<TodoStatusFilter>("all");
  const [priority, setPriority] = useState<TodoPriorityFilter>("all");
  const [sort, setSort] = useState<TodoSortKey>("created_date");
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | undefined>();
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [logoutError, setLogoutError] = useState("");
  const [todoError, setTodoError] = useState("");
  const [isFetchingTodos, setIsFetchingTodos] = useState(false);
  const [isSavingTodo, setIsSavingTodo] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [summaryTab, setSummaryTab] = useState<"today" | "week">("today");
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState("");
  const [summaryResult, setSummaryResult] = useState<AiSummaryResponse | null>(
    null
  );

  const todayYmd = useMemo(
    () => new Date().toISOString().slice(0, 10),
    []
  );
  const weekDates = useMemo(() => {
    const today = new Date();
    const day = today.getDay(); // 0:Sun
    const diffToMonday = (day + 6) % 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - diffToMonday);
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d.toISOString().slice(0, 10);
    });
  }, []);

  const loadTodos = async (currentUserId: string) => {
    setTodoError("");
    setIsFetchingTodos(true);

    let query = supabase
      .from("todos")
      .select(
        "id, user_id, title, description, created_date, due_date, priority, category, completed"
      )
      .eq("user_id", currentUserId);

    if (search.trim()) {
      query = query.ilike("title", `%${search.trim()}%`);
    }
    if (status === "completed") {
      query = query.eq("completed", true);
    } else if (status === "incomplete") {
      query = query.eq("completed", false);
    }
    if (priority !== "all") {
      query = query.eq("priority", priority);
    }

    if (sort === "created_date") {
      query = query.order("created_date", { ascending: false });
    } else if (sort === "due_date") {
      query = query.order("due_date", { ascending: true, nullsFirst: false });
    } else if (sort === "title") {
      query = query.order("title", { ascending: true });
    } else {
      query = query.order("created_date", { ascending: false });
    }

    const { data, error } = await query;
    setIsFetchingTodos(false);

    if (error) {
      const message =
        error.message.toLowerCase().includes("jwt") ||
        error.message.toLowerCase().includes("auth")
          ? "인증이 만료되었습니다. 다시 로그인해 주세요."
          : "할 일 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
      setTodoError(message);
      if (message.includes("다시 로그인")) {
        router.replace("/login");
      }
      return;
    }

    const rows: Todo[] = (data ?? []).map((row: TodoRow) => ({
      id: row.id,
      title: row.title,
      description: row.description ?? "",
      created_date: row.created_date,
      due_date: row.due_date,
      priority: row.priority,
      category: row.category,
      completed: row.completed,
    }));

    const finalRows =
      sort === "priority"
        ? [...rows].sort(
            (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
          )
        : rows;
    setTodos(finalRows);
  };

  const fetchTodosForSummary = async (currentUserId: string) => {
    const { data, error } = await supabase
      .from("todos")
      .select(
        "title, description, created_date, due_date, priority, category, completed"
      )
      .eq("user_id", currentUserId)
      .order("created_date", { ascending: false })
      .limit(200);

    if (error) throw error;

    return (data ?? []).map((row: any) => ({
      title: String(row.title ?? ""),
      description: row.description ?? "",
      created_date: row.created_date ?? undefined,
      due_date: row.due_date ?? null,
      priority: row.priority,
      category: row.category,
      completed: Boolean(row.completed),
    }));
  };

  const handleRunSummary = async () => {
    if (!userId) {
      setSummaryError("인증 정보가 없어 분석할 수 없습니다. 다시 로그인해 주세요.");
      router.replace("/login");
      return;
    }

    setSummaryError("");
    setSummaryResult(null);
    setSummaryLoading(true);

    try {
      const analysisTodos = await fetchTodosForSummary(userId);

      const res = await fetch("/api/ai-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          todos: analysisTodos,
          period: summaryTab,
          now: new Date().toISOString(),
          timezone: "Asia/Seoul",
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "AI 요약을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요."
        );
      }

      const data = (await res.json()) as AiSummaryResponse;
      setSummaryResult(data);
    } catch (e: unknown) {
      const message =
        e instanceof Error
          ? e.message
          : "AI 요약을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요.";
      setSummaryError(message);
    } finally {
      setSummaryLoading(false);
    }
  };

  const todayTodos = useMemo(
    () =>
      todos.filter((t) => {
        if (!t.due_date) return false;
        return t.due_date.slice(0, 10) === todayYmd;
      }),
    [todos, todayYmd]
  );

  const weekTodos = useMemo(
    () =>
      todos.filter((t) => {
        if (!t.due_date) return false;
        return weekDates.includes(t.due_date.slice(0, 10));
      }),
    [todos, weekDates]
  );

  const targetTodos = summaryTab === "today" ? todayTodos : weekTodos;
  const completedCount = targetTodos.filter((t) => t.completed).length;
  const completionRate = targetTodos.length
    ? Math.round((completedCount / targetTodos.length) * 1000) / 10
    : 0;
  const remainingTodos = targetTodos.filter((t) => !t.completed);

  const weeklyPattern = useMemo(() => {
    const labels = ["월", "화", "수", "목", "금", "토", "일"];
    return labels.map((label, index) => {
      const ymd = weekDates[index];
      const dayItems = weekTodos.filter((t) => t.due_date?.slice(0, 10) === ymd);
      const completed = dayItems.filter((t) => t.completed).length;
      return { label, total: dayItems.length, completed };
    });
  }, [weekDates, weekTodos]);

  const timeFocus = useMemo(() => {
    const buckets = { 오전: 0, 오후: 0, 저녁: 0, 밤: 0 };
    targetTodos.forEach((todo) => {
      if (!todo.due_date) return;
      const hour = new Date(todo.due_date).getHours();
      if (hour < 12) buckets["오전"] += 1;
      else if (hour < 18) buckets["오후"] += 1;
      else if (hour < 21) buckets["저녁"] += 1;
      else buckets["밤"] += 1;
    });
    return buckets;
  }, [targetTodos]);

  const topFocusBucket = useMemo(
    () =>
      Object.entries(timeFocus).sort((a, b) => b[1] - a[1])[0]?.[0] ??
      "오전",
    [timeFocus]
  );

  const renderInsightCards = () => {
    if (!summaryResult) return null;
    const tagCycle = ["💡", "⚠️", "🎯"] as const;
    return (
      <div className="grid gap-3 md:grid-cols-3">
        {summaryResult.insights.slice(0, 3).map((insight, idx) => (
          <Card key={insight} className="border-muted">
            <CardContent className="pt-4">
              <p className="mb-1 text-lg">{tagCycle[idx % tagCycle.length]}</p>
              <p className="text-sm leading-relaxed">{insight}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  };

  useEffect(() => {
    let mounted = true;
    const loadUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!mounted) return;
      if (!user) {
        router.replace("/login");
        return;
      }

      setUserId(user.id);
      setUserEmail(user.email);
      const metadataName = user.user_metadata?.full_name;
      setUserName(
        typeof metadataName === "string" && metadataName.trim()
          ? metadataName
          : user.email?.split("@")[0]
      );
    };

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (event === "SIGNED_OUT" || !session?.user) {
        setUserId(null);
        setUserName(undefined);
        setUserEmail(undefined);
        setTodos([]);
        setEditingTodo(null);
        router.replace("/login");
        router.refresh();
        return;
      }

      setUserId(session.user.id);
      const metadataName = session.user.user_metadata?.full_name;
      setUserEmail(session.user.email);
      setUserName(
        typeof metadataName === "string" && metadataName.trim()
          ? metadataName
          : session.user.email?.split("@")[0]
      );
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [router, supabase]);

  useEffect(() => {
    if (!userId) return;
    loadTodos(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, search, status, priority, sort]);

  const handleSubmit = async (values: TodoFormValues) => {
    if (!userId) {
      setTodoError("인증 정보가 없어 저장할 수 없습니다. 다시 로그인해 주세요.");
      router.replace("/login");
      return;
    }

    setTodoError("");
    setIsSavingTodo(true);
    if (editingTodo) {
      const { error } = await supabase
        .from("todos")
        .update({
          title: values.title,
          description: values.description,
          due_date: values.due_date,
          priority: values.priority,
          category: values.category,
          completed: values.completed,
        })
        .eq("id", editingTodo.id)
        .eq("user_id", userId);

      if (error) {
        setIsSavingTodo(false);
        setTodoError("할 일 수정에 실패했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }

      setEditingTodo(null);
    } else {
      const { error } = await supabase.from("todos").insert({
        user_id: userId,
        title: values.title,
        description: values.description,
        due_date: values.due_date,
        priority: values.priority,
        category: values.category,
        completed: values.completed,
      });

      if (error) {
        setIsSavingTodo(false);
        setTodoError("할 일 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }
    }
    setIsSavingTodo(false);
    await loadTodos(userId);
  };

  const handleToggleComplete = async (id: string) => {
    if (!userId) return;
    const targetTodo = todos.find((todo) => todo.id === id);
    if (!targetTodo) return;

    setTodoError("");
    const { error } = await supabase
      .from("todos")
      .update({ completed: !targetTodo.completed })
      .eq("id", id)
      .eq("user_id", userId);

    if (error) {
      setTodoError("완료 상태 변경에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      return;
    }

    await loadTodos(userId);
  };

  const handleEdit = (todo: Todo) => {
    setEditingTodo(todo);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: string) => {
    if (!userId) return;
    if (!window.confirm("이 할 일을 삭제하시겠어요?")) return;

    setTodoError("");
    const { error } = await supabase
      .from("todos")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);

    if (error) {
      setTodoError("할 일 삭제에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      return;
    }

    if (editingTodo?.id === id) {
      setEditingTodo(null);
    }
    await loadTodos(userId);
  };

  const handleLogout = async () => {
    setLogoutError("");
    setIsLoggingOut(true);
    const { error } = await supabase.auth.signOut();
    setIsLoggingOut(false);

    if (error) {
      setLogoutError("로그아웃 처리 중 문제가 발생했습니다. 다시 시도해 주세요.");
      return;
    }

    setUserName(undefined);
    setUserEmail(undefined);
    setUserId(null);
    setTodos([]);
    router.replace("/login");
    router.refresh();
  };

  return (
    <div className="flex min-h-svh flex-col">
      <Header
        userName={userName}
        userEmail={userEmail}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
        {logoutError ? (
          <p className="text-sm text-destructive">{logoutError}</p>
        ) : null}
        {todoError ? (
          <p className="text-sm text-destructive">{todoError}</p>
        ) : null}

        <Card className="border-primary/10 bg-card">
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="text-base">AI 요약 및 인사이트</CardTitle>
                <CardDescription className="text-sm">
                  할 일 목록을 바탕으로 요약과 추천을 생성합니다.
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={summaryTab === "today" ? "default" : "outline"}
                  disabled={summaryLoading}
                  onClick={() => {
                    setSummaryTab("today");
                    setSummaryResult(null);
                    setSummaryError("");
                  }}
                >
                  오늘의 요약
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={summaryTab === "week" ? "default" : "outline"}
                  disabled={summaryLoading}
                  onClick={() => {
                    setSummaryTab("week");
                    setSummaryResult(null);
                    setSummaryError("");
                  }}
                >
                  이번 주 요약
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="flex items-center justify-end">
              <Button
                type="button"
                size="sm"
                onClick={handleRunSummary}
                disabled={summaryLoading}
              >
                {summaryLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    AI 요약 분석 중...
                  </>
                ) : (
                  "AI 요약 보기"
                )}
              </Button>
            </div>

            {summaryError ? (
              <div className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-destructive">{summaryError}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleRunSummary}
                  disabled={summaryLoading}
                >
                  재시도
                </Button>
              </div>
            ) : null}

            {summaryResult ? (
              <div className="space-y-4">
                <Card className="border-primary/20">
                  <CardContent className="space-y-3 pt-4">
                    <p className="text-sm leading-relaxed">
                      <span className="font-medium">요약: </span>
                      {summaryResult.summary}
                    </p>

                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">
                        완료율
                      </p>
                      <div className="flex items-end gap-2">
                        <span className="text-3xl font-semibold tracking-tight">
                          {completionRate}%
                        </span>
                        <span className="pb-1 text-xs text-muted-foreground">
                          ({completedCount}/{targetTodos.length})
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${Math.min(completionRate, 100)}%` }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {summaryTab === "today" ? (
                  <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">남은 할 일</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {remainingTodos.length ? (
                          remainingTodos.slice(0, 6).map((todo) => (
                            <div
                              key={todo.id}
                              className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm"
                            >
                              <span className="truncate">{todo.title}</span>
                              <Badge variant={PRIORITY_VARIANT[todo.priority]}>
                                {PRIORITY_LABEL[todo.priority]}
                              </Badge>
                            </div>
                          ))
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            오늘 남은 할 일이 없습니다.
                          </p>
                        )}
                      </CardContent>
                    </Card>

                    <Card className="border-primary/30 bg-primary/5">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">
                          오늘 집중 포인트
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-sm">
                        <p>
                          오늘은 <span className="font-medium">{topFocusBucket}</span>{" "}
                          시간대에 작업이 집중되어 있어요.
                        </p>
                        {summaryResult.urgentTasks.length ? (
                          <p>
                            우선{" "}
                            <span className="font-medium">
                              {summaryResult.urgentTasks[0]}
                            </span>
                            부터 처리하면 좋아요.
                          </p>
                        ) : (
                          <p>긴급 작업이 적어 계획대로 진행하기 좋은 날입니다.</p>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">
                          주간 완료율 트렌드
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="grid grid-cols-7 gap-2">
                          {weeklyPattern.map((day) => {
                            const rate = day.total
                              ? Math.round((day.completed / day.total) * 100)
                              : 0;
                            return (
                              <div
                                key={day.label}
                                className="space-y-1 text-center text-xs"
                              >
                                <div className="mx-auto h-20 w-6 overflow-hidden rounded bg-muted">
                                  <div
                                    className="mt-auto w-full bg-primary transition-all"
                                    style={{ height: `${rate}%` }}
                                  />
                                </div>
                                <p className="font-medium">{day.label}</p>
                                <p className="text-muted-foreground">{rate}%</p>
                              </div>
                            );
                          })}
                        </div>
                        <Separator />
                        <div className="grid gap-2 sm:grid-cols-2">
                          {Object.entries(timeFocus).map(([label, value]) => (
                            <div
                              key={label}
                              className="flex items-center justify-between rounded-md border p-2 text-sm"
                            >
                              <span>{label} 집중도</span>
                              <span className="font-medium">{value}건</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-primary/20">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">
                          다음 주 계획 제안
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="list-disc space-y-1 pl-5 text-sm">
                          {summaryResult.recommendations.slice(0, 3).map((r) => (
                            <li key={r}>{r}</li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {renderInsightCards()}

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">실행 가능한 추천</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="list-disc space-y-1 pl-5 text-sm">
                      {summaryResult.recommendations.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Toolbar
          search={search}
          onSearchChange={setSearch}
          status={status}
          onStatusChange={setStatus}
          priority={priority}
          onPriorityChange={setPriority}
          sort={sort}
          onSortChange={setSort}
          resultCount={todos.length}
        />

        <div className="grid flex-1 gap-6 lg:grid-cols-[minmax(280px,360px)_1fr] lg:items-start">
          <aside className="lg:sticky lg:top-20">
            <TodoForm
              editingTodo={editingTodo}
              onSubmit={handleSubmit}
              onCancel={() => setEditingTodo(null)}
              isSubmitting={isSavingTodo}
            />
          </aside>

          <section aria-label="할 일 목록" className="min-w-0">
            {isFetchingTodos ? (
              <p className="mb-3 text-sm text-muted-foreground">
                할 일 목록을 불러오는 중...
              </p>
            ) : null}
            <TodoList
              todos={todos}
              onToggleComplete={handleToggleComplete}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
