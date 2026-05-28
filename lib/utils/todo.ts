import type {
  Todo,
  TodoPriority,
  TodoPriorityFilter,
  TodoSortKey,
  TodoStatusFilter,
} from "@/lib/types/todo";

const PRIORITY_ORDER: Record<TodoPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function filterAndSortTodos(
  todos: Todo[],
  options: {
    search: string;
    status: TodoStatusFilter;
    priority: TodoPriorityFilter;
    sort: TodoSortKey;
  }
): Todo[] {
  const query = options.search.trim().toLowerCase();

  let result = todos.filter((todo) => {
    if (options.status === "completed" && !todo.completed) return false;
    if (options.status === "incomplete" && todo.completed) return false;
    if (options.priority !== "all" && todo.priority !== options.priority)
      return false;
    if (!query) return true;
    return (
      todo.title.toLowerCase().includes(query) ||
      todo.description.toLowerCase().includes(query)
    );
  });

  result = [...result].sort((a, b) => {
    switch (options.sort) {
      case "priority":
        return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      case "due_date": {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return (
          new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
        );
      }
      case "created_date":
        return (
          new Date(b.created_date).getTime() -
          new Date(a.created_date).getTime()
        );
      default:
        return 0;
    }
  });

  return result;
}

export function formatTodoDate(iso: string | null): string {
  if (!iso) return "마감일 없음";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export const PRIORITY_LABELS: Record<TodoPriority, string> = {
  high: "높음",
  medium: "보통",
  low: "낮음",
};
