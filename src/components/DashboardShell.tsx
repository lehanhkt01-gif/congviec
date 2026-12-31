"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  ClipboardList,
  FileSpreadsheet,
  Globe,
  LogOut,
  MapPin,
  Plus,
  PlusCircle,
  Users,
} from "lucide-react";
import type { UserProfile } from "@/components/types";
import { QuickAiChatbot } from "@/components/ai/QuickAiChatbot";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ProfileSettingsModal } from "@/components/ProfileSettingsModal";

export interface DashboardShellProps {
  children: React.ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);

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

  const isGuest = user?.role === "GUEST";
  const isExecutive = user?.role === "EXECUTIVE";
  const isVillageRep = (user?.role as string | undefined) === "VILLAGE_REP";
  const isCommuneStaff =
    user?.role === "EXECUTIVE" ||
    user?.role === "DEPUTY" ||
    user?.role === "STAFF";

  useEffect(() => {
    if (!isVillageRep || isLoginPage) return;
    if (
      pathname !== "/grassroots" &&
      !pathname.startsWith("/grassroots/") &&
      pathname !== "/cong-khai" &&
      !pathname.startsWith("/cong-khai/")
    ) {
      router.replace("/grassroots");
    }
  }, [isVillageRep, isLoginPage, pathname, router]);

  if (isLoginPage) {
    return <div className="min-h-screen bg-surface-warm">{children}</div>;
  }

  const navItems = isVillageRep
    ? [
        {
          href: "/grassroots",
          label: "Cổng 20 thôn, Buôn",
          mobileLabel: "Cổng 20 thôn",
          icon: MapPin,
          visible: true,
          isFloating: false,
        },
        {
          href: "/cong-khai",
          label: "Công khai",
          mobileLabel: "Công khai",
          icon: Globe,
          visible: true,
          isFloating: false,
        },
      ]
    : [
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
          label: "Thêm việc",
          mobileLabel: "Thêm việc",
          icon: PlusCircle,
          visible: !isGuest,
          isFloating: true,
        },
        {
          href: "/grassroots",
          label: "20 Thôn, Buôn",
          mobileLabel: "20 Thôn",
          icon: MapPin,
          visible: isCommuneStaff,
          isFloating: false,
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
        {
          href: "/cong-khai",
          label: "Công khai",
          mobileLabel: "Công khai",
          icon: Globe,
          visible: true,
          isFloating: false,
        },
      ].filter((item) => item.visible);

  async function handleSignOut() {
    await signOut({ callbackUrl: "/login" });
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-surface-warm pb-20 md:pb-8">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b-2 border-blue-500 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-2.5">
          <Link
            href={isVillageRep ? "/grassroots" : "/dashboard"}
            className="group flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            {/* MTTQ Emblem */}
            <Image
              src="/mttq-logo.png"
              alt="Logo Mặt trận Tổ quốc Việt Nam"
              width={38}
              height={38}
              unoptimized
              className="h-9 w-9 shrink-0 object-contain"
            />

            <span className="h-6 w-px shrink-0 bg-stone-300" aria-hidden="true" />

            {/* Wordmark: KPI MẶT TRẬN + XÃ EA SÚP */}
            <div className="flex min-w-0 flex-col leading-none">
              <div className="flex min-w-0 items-baseline gap-1.5">
                <span className="text-base font-black tracking-tight text-blue-600 sm:text-xl">
                  KPI
                </span>
                <span className="truncate text-base font-black tracking-tight text-[#0B245B] sm:text-xl">
                  MẶT TRẬN
                </span>
              </div>
              <span className="mt-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.22em] text-blue-700 sm:text-[10.5px]">
                XÃ EA SÚP
              </span>
            </div>

            {/* Subtle rising chart accent */}
            <svg
              viewBox="0 0 36 28"
              className="hidden h-6 w-7 shrink-0 text-blue-300/80 sm:block"
              fill="none"
              aria-hidden="true"
            >
              <rect x="4" y="17" width="6" height="9" rx="1" fill="currentColor" />
              <rect x="13" y="13" width="6" height="13" rx="1" fill="currentColor" />
              <rect x="22" y="9" width="6" height="17" rx="1" fill="currentColor" />
              <path
                d="M4 13C12 12 20 8 29 2.5M29 2.5H23.5M29 2.5V7.5"
                stroke="#93C5FD"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>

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
            {!isVillageRep && !isGuest ? (
              <Link
                href="/cong-khai"
                title="Xem bảng công khai 20 thôn, buôn"
                aria-label="Xem bảng công khai 20 thôn, buôn"
                className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-stone-200 bg-surface-card px-2 text-xs font-semibold text-stone-700 transition-colors hover:border-accent/40 hover:bg-surface-muted hover:text-accent active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:hidden"
              >
                <Globe className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>Công khai</span>
              </Link>
            ) : null}
            {loadingUser ? (
              <div className="h-9 w-24 animate-pulse rounded-lg bg-stone-200" />
            ) : user ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <NotificationBell />
                {isGuest ? (
                  <div className="hidden text-right sm:block">
                    <p className="text-xs font-bold leading-tight text-stone-900">
                      {user.name}
                    </p>
                    <p className="text-[11px] leading-tight text-stone-600">
                      {user.position}
                      {user.villageName ? ` · ${user.villageName}` : ""}
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setProfileOpen(true)}
                    title="Chỉnh sửa hồ sơ, avatar & mật khẩu"
                    aria-label="Chỉnh sửa hồ sơ cá nhân"
                    className="flex min-h-[44px] items-center gap-2 rounded-lg border border-transparent px-1.5 py-1 text-left transition-colors hover:border-stone-200 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:min-h-[38px]"
                  >
                    <div className="hidden text-right sm:block">
                      <p className="text-xs font-bold leading-tight text-stone-900">
                        {user.name}
                      </p>
                      <p className="text-[11px] leading-tight text-stone-600">
                        {user.position}
                        {user.villageName ? ` · ${user.villageName}` : ""}
                      </p>
                    </div>
                    {user.avatarUrl ? (
                      <Image
                        src={user.avatarUrl}
                        alt={user.name}
                        width={32}
                        height={32}
                        unoptimized
                        className="h-8 w-8 shrink-0 rounded-full border border-stone-200 object-cover"
                      />
                    ) : (
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-extrabold text-white">
                        {user.name.trim().split(/\s+/).slice(-1)[0]?.[0]?.toUpperCase() ?? "C"}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Đăng xuất"
                  aria-label="Đăng xuất"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-stone-200 bg-surface-card text-stone-700 transition-colors hover:bg-surface-muted hover:text-accent active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:min-h-[38px] md:min-w-[38px]"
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
      {(() => {
        const mobileNavItems =
          !isVillageRep && !isGuest
            ? navItems.filter((i) => i.href !== "/cong-khai")
            : navItems;
        return (
          <nav
            aria-label="Điều hướng di động"
            className="fixed bottom-0 inset-x-0 z-40 border-t border-stone-200 bg-surface-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
          >
            <div
              className="grid items-center gap-1 px-1.5 py-1"
              style={{
                gridTemplateColumns: `repeat(${mobileNavItems.length}, minmax(0, 1fr))`,
              }}
            >
              {mobileNavItems.map((item) => {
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
                  aria-label="Công việc"
                  className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-xl bg-accent px-1 py-1 text-[10px] font-bold text-white shadow-sm transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="max-w-full truncate">Công việc</span>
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
        );
      })()}

      {/* Quick AI Chatbot (only when authenticated) */}
      {user ? <QuickAiChatbot user={user} /> : null}

      {/* Self-service Profile Settings Modal */}
      {user && !isGuest ? (
        <ProfileSettingsModal
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          user={user}
          onUpdated={(updated) => setUser(updated)}
        />
      ) : null}
    </div>
  );
}
