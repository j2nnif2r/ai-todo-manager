"use client";

import { ArrowDownAZ, Filter, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  TodoPriorityFilter,
  TodoSortKey,
  TodoStatusFilter,
} from "@/lib/types/todo";
import { PRIORITY_LABELS } from "@/lib/utils/todo";

type ToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  status: TodoStatusFilter;
  onStatusChange: (value: TodoStatusFilter) => void;
  priority: TodoPriorityFilter;
  onPriorityChange: (value: TodoPriorityFilter) => void;
  sort: TodoSortKey;
  onSortChange: (value: TodoSortKey) => void;
  resultCount: number;
};

export function Toolbar({
  search,
  onSearchChange,
  status,
  onStatusChange,
  priority,
  onPriorityChange,
  sort,
  onSortChange,
  resultCount,
}: ToolbarProps) {
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Filter className="size-4 text-primary" aria-hidden />
          검색 · 필터 · 정렬
        </div>
        <span className="text-sm text-muted-foreground">
          {resultCount}개 항목
        </span>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          placeholder="제목 검색…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9"
          aria-label="할 일 검색"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="filter-status" className="text-xs">
            완료 상태
          </Label>
          <Select value={status} onValueChange={(v) => onStatusChange(v as TodoStatusFilter)}>
            <SelectTrigger id="filter-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">전체</SelectItem>
              <SelectItem value="incomplete">미완료</SelectItem>
              <SelectItem value="completed">완료</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="filter-priority" className="text-xs">
            우선순위
          </Label>
          <Select
            value={priority}
            onValueChange={(v) => onPriorityChange(v as TodoPriorityFilter)}
          >
            <SelectTrigger id="filter-priority">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">전체</SelectItem>
              <SelectItem value="high">{PRIORITY_LABELS.high}</SelectItem>
              <SelectItem value="medium">{PRIORITY_LABELS.medium}</SelectItem>
              <SelectItem value="low">{PRIORITY_LABELS.low}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
          <Label htmlFor="sort-key" className="text-xs">
            정렬
          </Label>
          <Select value={sort} onValueChange={(v) => onSortChange(v as TodoSortKey)}>
            <SelectTrigger id="sort-key">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="priority">
                <span className="flex items-center gap-2">
                  <ArrowDownAZ className="size-3.5" aria-hidden />
                  우선순위순
                </span>
              </SelectItem>
              <SelectItem value="due_date">마감일순</SelectItem>
              <SelectItem value="created_date">생성일순</SelectItem>
              <SelectItem value="title">제목순</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
