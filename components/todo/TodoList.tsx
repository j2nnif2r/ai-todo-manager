"use client";

import { ClipboardList } from "lucide-react";

import type { Todo } from "@/lib/types/todo";

import { TodoCard } from "./TodoCard";

type TodoListProps = {
  todos: Todo[];
  onToggleComplete: (id: string) => void;
  onEdit: (todo: Todo) => void;
  onDelete: (id: string) => void;
};

export function TodoList({
  todos,
  onToggleComplete,
  onEdit,
  onDelete,
}: TodoListProps) {
  if (todos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-center">
        <ClipboardList
          className="mb-3 size-10 text-muted-foreground/60"
          aria-hidden
        />
        <p className="font-medium text-muted-foreground">
          표시할 할 일이 없습니다
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          검색·필터 조건을 변경하거나 새 할 일을 추가해 보세요.
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3" role="list">
      {todos.map((todo) => (
        <li key={todo.id}>
          <TodoCard
            todo={todo}
            onToggleComplete={onToggleComplete}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </li>
      ))}
    </ul>
  );
}
