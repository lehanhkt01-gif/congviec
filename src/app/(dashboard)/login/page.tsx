"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertCircle, KeyRound, Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loadingCreds, setLoadingCreds] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    setLoadingCreds(true);
    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Email hoặc mật khẩu không đúng, hoặc tài khoản đã bị khóa.");
        setLoadingCreds(false);
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Lỗi kết nối hệ thống. Vui lòng thử lại.");
      setLoadingCreds(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-warm px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-surface-card p-6 shadow-sm sm:p-8">
        {/* Agency Header */}
        <div className="mb-6 border-b border-stone-200 pb-5 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-base font-extrabold text-white">
            ES
          </div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            Mã cơ quan: A15.131.04
          </p>
          <h1 className="mt-1 text-lg font-extrabold tracking-tight text-stone-900">
            ỦY BAN MTTQ VIỆT NAM
          </h1>
          <p className="text-sm font-bold text-accent">XÃ EA SÚP</p>
          <p className="mt-2 text-xs leading-relaxed text-stone-600">
            <span className="block">
              Hệ thống Quản lý Công việc &amp; Đánh giá KPI
            </span>
            <span className="block font-medium text-stone-500">
              (NĐ 335/2025 &amp; 05-HD/TU)
            </span>
          </p>
        </div>

        {/* Error Alert */}
        {error ? (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-stone-900"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Local Credentials Form */}
        <form onSubmit={handleCredentialsSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-semibold text-stone-800"
            >
              Email công vụ
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                disabled={loadingCreds}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="canbo@easupso.com"
                className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 transition-colors hover:border-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-semibold text-stone-800"
            >
              Mật khẩu
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                disabled={loadingCreds}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 transition-colors hover:border-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted disabled:opacity-60"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loadingCreds}
            icon={<KeyRound className="h-4 w-4" />}
            className="w-full"
          >
            Đăng nhập bằng tài khoản nội bộ
          </Button>
        </form>
      </div>

      <p className="mt-6 text-center text-[11px] text-stone-500">
        Múi giờ chuẩn nghiệp vụ: Asia/Ho_Chi_Minh (UTC+7)
      </p>
    </div>
  );
}
