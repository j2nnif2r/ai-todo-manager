import { ListTodo, Sparkles } from "lucide-react";

import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-gradient-to-b from-background via-background to-primary/5 px-4 py-12">
      <div className="mb-8 flex max-w-md flex-col items-center text-center">
        <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
          <ListTodo className="size-8" aria-hidden />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          AI Todo Manager
        </h1>
        <p className="mt-2 flex items-start gap-1.5 text-sm leading-relaxed text-muted-foreground">
          <Sparkles
            className="mt-0.5 size-4 shrink-0 text-primary"
            aria-hidden
          />
          <span>
            AI가 자연어를 구조화된 할 일로 바꿔 주고, 검색·필터·우선순위
            관리로 생산성을 높여 드립니다.
          </span>
        </p>
      </div>
      <LoginForm />
    </main>
  );
}
