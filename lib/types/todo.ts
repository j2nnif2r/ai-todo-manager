export type TodoPriority = "high" | "medium" | "low";

export type TodoCategory = "공부" | "업무" | "일정" | "개인";

export interface Todo {
  id: string;
  title: string;
  description: string;
  created_date: string;
  due_date: string | null;
  priority: TodoPriority;
  category: TodoCategory;
  completed: boolean;
}

export type TodoFormValues = Omit<Todo, "id" | "created_date">;

export type TodoStatusFilter = "all" | "completed" | "incomplete";

export type TodoPriorityFilter = "all" | TodoPriority;

export type TodoSortKey = "priority" | "due_date" | "created_date" | "title";
