"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  ClipboardList,
  Eye,
  FileSpreadsheet,
  LogOut,
  Plus,
  PlusCircle,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { UserProfile } from "@/components/types";
import { getRoleLabel } from "@/components/utils/time";
import { Badge } from "@/components/ui/Badge";

export interface DashboardShellProps {
  children: React.ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  const isLoginPage = pathname === "/login";

  useEffect(() => {
    if (isLoginPage) {
      setLoadingUser(false);
      return;
    }

    let cancelled = false;
    async function loadMe() {
      try {
        setLoadingUser(true);
        const res = await fetch("/api/me", { cache: "no-store" });
        if (res.status === 401) {
          if (!cancelled) {
            router.replace("/login");
          }
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && data?.user) {
            setUser(data.user);
          }
        }
      } catch {
        // Keep current state; page-level error handlers will show retry if needed
      } finally {
        if (!cancelled) setLoadingUser(false);
      }
    }

    loadMe();
    return () => {
      cancelled = true;
    };
  }, [isLoginPage, router]);

  if (isLoginPage) {
    return <div className="min-h-screen bg-surface-warm">{children}</div>;
  }

  const isGuest = user?.role === "GUEST";
  const isExecutive = user?.role === "EXECUTIVE";

  const navItems = [
    {
      href: "/dashboard",
      label: "Tổng quan",
      mobileLabel: "Tổng quan",
      icon: BarChart3,
      visible: true,
      isFloating: false,
    },
    {
      href: "/tasks",
      label: "Công việc",
      mobileLabel: "Công việc",
      icon: ClipboardList,
      visible: true,
      isFloating: false,
    },
    {
      href: "/tasks/new",
      label: "Đăng ký / Giao",
      mobileLabel: "Giao việc",
      icon: PlusCircle,
      visible: !isGuest,
      isFloating: true,
    },
    {
      href: "/reports",
      label: "Báo cáo",
      mobileLabel: "Báo cáo",
      icon: FileSpreadsheet,
      visible: !isGuest,
      isFloating: false,
    },
    {
      href: "/staff",
      label: "Cán bộ",
      mobileLabel: "Cán bộ",
      icon: Users,
      visible: isExecutive,
      isFloating: false,
    },
  ].filter((item) => item.visible);

  async function handleSignOut() {
    await signOut({ callbackUrl: "/login" });
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-surface-warm pb-20 md:pb-8">
      {/* Top Hallmark Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-surface-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/dashboard"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-xs font-extrabold tracking-tight text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              ES
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold tracking-tight text-stone-900 md:hidden">
                  UBMTTQ Ea Súp
                </span>
                <span className="hidden truncate text-sm font-bold tracking-tight text-stone-900 md:inline">
                  UBMTTQ xã Ea Súp
                </span>
                <span className="hidden rounded border border-stone-300 bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-stone-700 md:inline-block">
                  A15.131.04
                </span>
              </div>
              <p className="hidden truncate text-[11px] text-stone-500 md:block">
                Quản lý Công việc &amp; KPI (NĐ 335/2025)
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden items-center gap-1 md:flex"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" &&
                  item.href !== "/tasks" &&
                  pathname.startsWith(item.href)) ||
                (item.href === "/tasks" && pathname === "/tasks");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    active
                      ? "bg-accent text-white"
                      : "text-stone-700 hover:bg-surface-muted hover:text-stone-900 active:bg-stone-200"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* User Info & Sign Out */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {loadingUser ? (
              <div className="h-9 w-24 animate-pulse rounded-lg bg-stone-200" />
            ) : user ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="hidden text-right sm:block">
                  <p className="text-xs font-bold leading-tight text-stone-900">
                    {user.name}
                  </p>
                  <p className="text-[11px] leading-tight text-stone-600">
                    {user.position}
                  </p>
                </div>
                <Badge tone={isGuest ? "accent" : "neutral"}>
                  {isGuest ? (
                    <Eye className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span className="max-w-[84px] truncate sm:max-w-none">
                    {getRoleLabel(user.role)}
                  </span>
                </Badge>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Đăng xuất"
                  aria-label="Đăng xuất"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-stone-200 bg-surface-card text-stone-700 transition-colors hover:bg-surface-muted hover:text-accent active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:min-h-[36px] md:min-w-[36px]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* GUEST Read-Only Banner */}
        {isGuest ? (
          <div className="border-t border-accent/20 bg-accent-soft px-3 py-1.5 text-center text-xs font-medium text-accent sm:px-6">
            Chế độ Khách (Read-only 100%): Bạn chỉ có quyền xem dữ liệu công
            khai, mọi thao tác tạo, sửa, xóa và xuất báo cáo nội bộ đã được ẩn.
          </div>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
        {children}
      </main>

      {/* Mobile Bottom Navigation (360px - 430px PWA-first) */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-stone-200 bg-surface-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div
          className="grid items-center gap-1 px-1.5 py-1"
          style={{
            gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))`,
          }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" &&
                item.href !== "/tasks" &&
                pathname.startsWith(item.href)) ||
              (item.href === "/tasks" && pathname === "/tasks");

            if (item.isFloating) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label="Giao việc mới"
                  className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-xl bg-accent px-1 py-1 text-[10px] font-bold text-white shadow-sm transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="max-w-full truncate">Giao việc</span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-stone-600 hover:bg-surface-muted hover:text-stone-900 active:bg-stone-200"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate">{item.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
