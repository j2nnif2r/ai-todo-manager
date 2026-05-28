"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Todo, TodoCategory, TodoFormValues, TodoPriority } from "@/lib/types/todo";
import { PRIORITY_LABELS } from "@/lib/utils/todo";

const CATEGORIES: TodoCategory[] = ["공부", "업무", "일정", "개인"];
const PRIORITIES: TodoPriority[] = ["high", "medium", "low"];

const emptyValues: TodoFormValues = {
  title: "",
  description: "",
  due_date: null,
  priority: "medium",
  category: "개인",
  completed: false,
};

type TodoFormProps = {
  editingTodo?: Todo | null;
  onSubmit: (values: TodoFormValues) => Promise<void> | void;
  onCancel?: () => void;
  isSubmitting?: boolean;
};

export function TodoForm({
  editingTodo,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: TodoFormProps) {
  const [values, setValues] = useState<TodoFormValues>(emptyValues);
  const [aiInput, setAiInput] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    if (editingTodo) {
      setValues({
        title: editingTodo.title,
        description: editingTodo.description,
        due_date: editingTodo.due_date,
        priority: editingTodo.priority,
        category: editingTodo.category,
        completed: editingTodo.completed,
      });
    } else {
      setValues(emptyValues);
    }
  }, [editingTodo]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.title.trim()) return;
    onSubmit({ ...values, title: values.title.trim() });
    if (!editingTodo) {
      setValues(emptyValues);
    }
  };

  const dueDateLocal = values.due_date
    ? new Date(values.due_date).toISOString().slice(0, 16)
    : "";

  const handleAiGenerate = async () => {
    if (!aiInput.trim()) {
      setAiError("자연어로 할 일 내용을 입력해 주세요.");
      return;
    }
    setAiError("");
    setIsAiLoading(true);
    try {
      const res = await fetch("/api/ai-todo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: aiInput.trim(),
          now: new Date().toISOString(),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "AI 분석에 실패했습니다. 직접 입력해 주세요."
        );
      }

      const data: {
        title: string;
        description?: string;
        due_date: string;
        due_time: string;
        priority: string;
        category: string;
      } = await res.json();

      const mergedDescription =
        data.description && data.description.trim().length > 0
          ? data.description
          : values.description;

      const isoDue =
        data.due_date && data.due_time
          ? new Date(`${data.due_date}T${data.due_time}:00`).toISOString()
          : values.due_date;

      setValues((prev) => ({
        ...prev,
        title: data.title || prev.title,
        description: mergedDescription ?? prev.description,
        due_date: isoDue ?? prev.due_date,
        priority: (["high", "medium", "low"].includes(data.priority)
          ? data.priority
          : prev.priority) as TodoPriority,
        category: (["공부", "업무", "일정", "개인"].includes(data.category)
          ? data.category
          : prev.category) as TodoCategory,
      }));
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "AI 분석 중 오류가 발생했습니다.";
      setAiError(message);
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{editingTodo ? "할 일 수정" : "할 일 추가"}</CardTitle>
        <CardDescription>
          {editingTodo
            ? "항목을 수정한 뒤 저장하세요."
            : "새 할 일 정보를 입력하세요."}
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="flex flex-col gap-4">
          {!editingTodo && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="todo-ai-input">자연어로 할 일 입력</Label>
              <Input
                id="todo-ai-input"
                placeholder="예: 내일 오후 3시까지 중요한 팀 회의 준비하기"
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                disabled={isSubmitting || isAiLoading}
              />
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleAiGenerate}
                  disabled={isSubmitting || isAiLoading}
                >
                  {isAiLoading ? "AI 분석 중..." : "AI로 채우기"}
                </Button>
              </div>
              {aiError ? (
                <p className="text-xs text-destructive">{aiError}</p>
              ) : null}
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="todo-title">제목</Label>
            <Input
              id="todo-title"
              value={values.title}
              onChange={(e) =>
                setValues((v) => ({ ...v, title: e.target.value }))
              }
              placeholder="할 일 제목"
              required
              disabled={isSubmitting}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="todo-description">설명</Label>
            <Input
              id="todo-description"
              value={values.description}
              onChange={(e) =>
                setValues((v) => ({ ...v, description: e.target.value }))
              }
              placeholder="상세 설명 (선택)"
              disabled={isSubmitting}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="todo-priority">우선순위</Label>
              <Select
                value={values.priority}
                disabled={isSubmitting}
                onValueChange={(v) =>
                  setValues((prev) => ({
                    ...prev,
                    priority: v as TodoPriority,
                  }))
                }
              >
                <SelectTrigger id="todo-priority" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>
                      {PRIORITY_LABELS[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="todo-category">카테고리</Label>
              <Select
                value={values.category}
                disabled={isSubmitting}
                onValueChange={(v) =>
                  setValues((prev) => ({
                    ...prev,
                    category: v as TodoCategory,
                  }))
                }
              >
                <SelectTrigger id="todo-category" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="todo-due">마감일</Label>
            <Input
              id="todo-due"
              type="datetime-local"
              value={dueDateLocal}
              onChange={(e) =>
                setValues((v) => ({
                  ...v,
                  due_date: e.target.value
                    ? new Date(e.target.value).toISOString()
                    : null,
                }))
              }
              disabled={isSubmitting}
            />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="todo-completed"
              checked={values.completed}
              onCheckedChange={(checked) =>
                setValues((v) => ({
                  ...v,
                  completed: checked === true,
                }))
              }
              disabled={isSubmitting}
            />
            <Label htmlFor="todo-completed" className="font-normal">
              완료로 표시
            </Label>
          </div>
        </CardContent>
        <CardFooter className="flex gap-2 border-t-0 bg-transparent">
          <Button type="submit" className="flex-1" disabled={isSubmitting}>
            {isSubmitting ? "저장 중..." : editingTodo ? "저장" : "추가"}
          </Button>
          {editingTodo && onCancel ? (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              취소
            </Button>
          ) : null}
        </CardFooter>
      </form>
    </Card>
  );
}
