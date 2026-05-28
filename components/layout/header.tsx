"use client";

import { ListTodo, LogOut, User } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

type HeaderProps = {
  userName?: string;
  userEmail?: string;
  onLogout?: () => void;
  isLoggingOut?: boolean;
};

export function Header({
  userName,
  userEmail,
  onLogout,
  isLoggingOut = false,
}: HeaderProps) {
  const isAuthenticated = Boolean(userEmail);

  return (
    <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold tracking-tight"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ListTodo className="size-4" aria-hidden />
          </span>
          <span className="hidden sm:inline">AI Todo Manager</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {isAuthenticated ? (
            <>
              <div className="hidden items-center gap-2 text-sm sm:flex">
                <User className="size-4 text-muted-foreground" aria-hidden />
                <div className="text-right leading-tight">
                  <p className="font-medium">{userName ?? "사용자"}</p>
                  <p className="text-xs text-muted-foreground">{userEmail}</p>
                </div>
              </div>
              <span className="truncate text-sm font-medium sm:hidden">
                {userName ?? "사용자"}
              </span>
              <Separator orientation="vertical" className="hidden h-6 sm:block" />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onLogout}
                disabled={isLoggingOut}
                className="gap-1.5"
              >
                <LogOut className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">
                  {isLoggingOut ? "로그아웃 중..." : "로그아웃"}
                </span>
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}
