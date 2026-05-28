"use client";

import { Calendar, Pencil, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import type { Todo } from "@/lib/types/todo";
import { formatTodoDate, PRIORITY_LABELS } from "@/lib/utils/todo";
import { cn } from "@/lib/utils";

type TodoCardProps = {
  todo: Todo;
  onToggleComplete: (id: string) => void;
  onEdit: (todo: Todo) => void;
  onDelete: (id: string) => void;
};

const priorityVariant: Record<
  Todo["priority"],
  "default" | "secondary" | "outline"
> = {
  high: "default",
  medium: "secondary",
  low: "outline",
};

export function TodoCard({
  todo,
  onToggleComplete,
  onEdit,
  onDelete,
}: TodoCardProps) {
  return (
    <Card
      size="sm"
      className={cn(
        "transition-opacity",
        todo.completed && "opacity-60"
      )}
    >
      <CardHeader className="flex flex-row items-start gap-3 pb-0">
        <Checkbox
          checked={todo.completed}
          onCheckedChange={() => onToggleComplete(todo.id)}
          aria-label={`${todo.title} 완료 여부`}
          className="mt-0.5"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={cn(
                "font-medium leading-snug",
                todo.completed && "text-muted-foreground line-through"
              )}
            >
              {todo.title}
            </h3>
            <Badge variant={priorityVariant[todo.priority]}>
              {PRIORITY_LABELS[todo.priority]}
            </Badge>
            <Badge variant="outline">{todo.category}</Badge>
          </div>
          {todo.description ? (
            <p className="text-sm text-muted-foreground line-clamp-2">
              {todo.description}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onEdit(todo)}
            aria-label="수정"
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onDelete(todo.id)}
            aria-label="삭제"
          >
            <Trash2 className="size-3.5 text-destructive" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Calendar className="size-3" aria-hidden />
            마감: {formatTodoDate(todo.due_date)}
          </span>
          <span>생성: {formatTodoDate(todo.created_date)}</span>
        </div>
      </CardContent>
    </Card>
  );
}
