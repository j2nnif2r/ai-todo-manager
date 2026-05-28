"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ListTodo } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const supabase = createClient();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const isValidEmail = (value: string) => /\S+@\S+\.\S+/.test(value);

  const getFriendlyErrorMessage = (message: string) => {
    const normalized = message.toLowerCase();
    if (normalized.includes("already registered")) {
      return "이미 가입된 이메일입니다. 로그인 페이지를 이용해 주세요.";
    }
    if (normalized.includes("password")) {
      return "비밀번호는 최소 6자 이상으로 입력해 주세요.";
    }
    return "회원가입 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.";
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setErrorMessage("이름을 입력해 주세요.");
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setErrorMessage("올바른 이메일 형식을 입력해 주세요.");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("비밀번호는 최소 6자 이상이어야 합니다.");
      return;
    }

    setIsLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        data: { full_name: trimmedName },
      },
    });
    setIsLoading(false);

    if (error) {
      setErrorMessage(getFriendlyErrorMessage(error.message));
      return;
    }

    if (data.session) {
      router.push("/");
      return;
    }

    setSuccessMessage(
      "가입 요청이 완료되었습니다. 이메일로 전송된 인증 링크를 확인해 주세요."
    );
  };

  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-4 py-12">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <ListTodo className="size-8" aria-hidden />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          AI Todo Manager
        </h1>
      </div>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>회원가입</CardTitle>
          <CardDescription>
            이름, 이메일, 비밀번호를 입력해 계정을 생성하세요.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">이름</Label>
              <Input
                id="name"
                type="text"
                placeholder="홍길동"
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={isLoading}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">이메일</Label>
              <Input
                id="email"
                type="email"
                placeholder="name@example.com"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isLoading}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">비밀번호</Label>
              <Input
                id="password"
                type="password"
                placeholder="최소 6자 이상"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isLoading}
                minLength={6}
                required
              />
            </div>
            {errorMessage ? (
              <p className="text-sm text-destructive">{errorMessage}</p>
            ) : null}
            {successMessage ? (
              <p className="text-sm text-primary">{successMessage}</p>
            ) : null}
          </CardContent>
          <CardFooter className="flex flex-col gap-2">
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? "가입 처리 중..." : "회원가입"}
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href="/login">로그인으로 돌아가기</Link>
            </Button>
          </CardFooter>
        </form>
      </Card>
    </main>
  );
}
