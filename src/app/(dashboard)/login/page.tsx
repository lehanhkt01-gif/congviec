"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Mail,
  Phone,
  UserPlus,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  EA_SUP_VILLAGES,
  GRASSROOTS_ORGS,
  GRASSROOTS_ORG_MAP,
  type GrassrootsOrgCode,
} from "@/lib/constants/villages";

type AuthTab = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AuthTab>("login");

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loadingCreds, setLoadingCreds] = useState(false);

  // Grassroots registration state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regVillageCode, setRegVillageCode] = useState<string>(
    EA_SUP_VILLAGES[0]?.code ?? "THON_1"
  );
  const [regOrgCode, setRegOrgCode] = useState<GrassrootsOrgCode>("BAN_CTMT");
  const [regPosition, setRegPosition] = useState<string>(
    GRASSROOTS_ORG_MAP.BAN_CTMT.repTitle
  );
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [loadingReg, setLoadingReg] = useState(false);

  const [error, setError] = useState<string | null>(null);

  function switchTab(tab: AuthTab) {
    setActiveTab(tab);
    setError(null);
  }

  function handleOrgChange(nextOrg: GrassrootsOrgCode) {
    const prevDefault = GRASSROOTS_ORG_MAP[regOrgCode].repTitle;
    setRegOrgCode(nextOrg);
    if (!regPosition.trim() || regPosition === prevDefault) {
      setRegPosition(GRASSROOTS_ORG_MAP[nextOrg].repTitle);
    }
  }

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

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!regName.trim() || !regEmail.trim()) {
      setError("Vui lòng nhập đầy đủ họ và tên và email đăng nhập.");
      return;
    }

    if (regPassword.length < 6) {
      setError("Mật khẩu phải có ít nhất 6 ký tự.");
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setError("Mật khẩu nhập lại không khớp. Vui lòng kiểm tra lại.");
      return;
    }

    setLoadingReg(true);
    try {
      const res = await fetch("/api/auth/register-grassroots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim().toLowerCase(),
          phone: regPhone.trim() || undefined,
          villageCode: regVillageCode,
          orgCode: regOrgCode,
          position: regPosition.trim() || undefined,
          password: regPassword,
          confirmPassword: regConfirmPassword,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Không thể đăng ký tài khoản.");
        setLoadingReg(false);
        return;
      }

      const signInRes = await signIn("credentials", {
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        redirect: false,
      });

      if (signInRes?.error) {
        setEmail(regEmail.trim().toLowerCase());
        setPassword(regPassword);
        setActiveTab("login");
        setError(null);
        setLoadingReg(false);
        return;
      }

      router.replace("/grassroots");
      router.refresh();
    } catch {
      setError("Lỗi kết nối hệ thống. Vui lòng thử lại.");
      setLoadingReg(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-warm px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-surface-card p-6 shadow-sm sm:p-8">
        {/* Agency Header */}
        <div className="mb-5 border-b border-stone-200 pb-4 text-center">
          <Image
            src="/mttq-logo.png"
            alt="Logo Mặt trận Tổ quốc Việt Nam"
            width={68}
            height={68}
            unoptimized
            className="mx-auto mb-3 h-[68px] w-[68px] object-contain"
          />
          <h1 className="text-base font-extrabold tracking-tight text-stone-900 sm:text-lg">
            UỶ BAN MTTQ VÀ CÁC ĐOÀN THỂ
          </h1>
          <p className="mt-0.5 text-sm font-bold text-accent">XÃ EA SÚP</p>
          <p className="mt-2 text-xs leading-relaxed text-stone-600">
            <span className="block">
              Hệ thống Quản lý Công việc &amp; Đánh giá KPI
            </span>
            <span className="block font-medium text-stone-500">
              (NĐ 335/2025 &amp; 05-HD/TU)
            </span>
          </p>
        </div>

        {/* Auth Mode Tabs */}
        <div
          role="tablist"
          aria-label="Chế độ xác thực"
          className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-stone-200 bg-surface-warm p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "login"}
            onClick={() => switchTab("login")}
            className={`min-h-[40px] rounded-lg px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              activeTab === "login"
                ? "bg-accent text-white shadow-sm"
                : "text-stone-700 hover:bg-surface-muted hover:text-stone-900"
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "register"}
            onClick={() => switchTab("register")}
            className={`min-h-[40px] rounded-lg px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              activeTab === "register"
                ? "bg-accent text-white shadow-sm"
                : "text-stone-700 hover:bg-surface-muted hover:text-stone-900"
            }`}
          >
            Đăng ký thôn/buôn
          </button>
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

        {activeTab === "login" ? (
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
                  type={showLoginPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  disabled={loadingCreds}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card pl-9 pr-11 text-sm text-stone-900 placeholder:text-stone-400 transition-colors hover:border-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  aria-label={
                    showLoginPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                  }
                  className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-stone-500 transition-colors hover:bg-surface-muted hover:text-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {showLoginPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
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
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="reg-name"
                className="mb-1 block text-xs font-semibold text-stone-800"
              >
                Họ và tên <span className="text-accent">*</span>
              </label>
              <div className="relative">
                <UserRound
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  id="reg-name"
                  type="text"
                  required
                  disabled={loadingReg}
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="VD: Nguyễn Văn A"
                  className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1 block text-xs font-semibold text-stone-800"
                >
                  Email đăng nhập <span className="text-accent">*</span>
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-email"
                    type="email"
                    required
                    disabled={loadingReg}
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="thon@easupso.com"
                    className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card pl-9 pr-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-phone"
                  className="mb-1 block text-xs font-semibold text-stone-800"
                >
                  Số điện thoại
                </label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-phone"
                    type="tel"
                    disabled={loadingReg}
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="09xxxxxxxx"
                    className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card pl-9 pr-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-village"
                  className="mb-1 block text-xs font-semibold text-stone-800"
                >
                  Thôn / Buôn <span className="text-accent">*</span>
                </label>
                <select
                  id="reg-village"
                  value={regVillageCode}
                  disabled={loadingReg}
                  onChange={(e) => setRegVillageCode(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-2.5 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted"
                >
                  {EA_SUP_VILLAGES.map((v) => (
                    <option key={v.code} value={v.code}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="reg-org"
                  className="mb-1 block text-xs font-semibold text-stone-800"
                >
                  Khối cơ sở <span className="text-accent">*</span>
                </label>
                <select
                  id="reg-org"
                  value={regOrgCode}
                  disabled={loadingReg}
                  onChange={(e) =>
                    handleOrgChange(e.target.value as GrassrootsOrgCode)
                  }
                  className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-2.5 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted"
                >
                  {GRASSROOTS_ORGS.map((org) => (
                    <option key={org.code} value={org.code}>
                      {org.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-position"
                className="mb-1 block text-xs font-semibold text-stone-800"
              >
                Chức danh
              </label>
              <input
                id="reg-position"
                type="text"
                disabled={loadingReg}
                value={regPosition}
                onChange={(e) => setRegPosition(e.target.value)}
                placeholder="Trưởng Ban Công tác Mặt trận"
                className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-password"
                  className="mb-1 block text-xs font-semibold text-stone-800"
                >
                  Mật khẩu <span className="text-accent">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showRegPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    disabled={loadingReg}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Ít nhất 6 ký tự"
                    className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card pl-3 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    aria-label={
                      showRegPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                    }
                    className="absolute right-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-stone-500 transition-colors hover:bg-surface-muted hover:text-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {showRegPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-confirm-password"
                  className="mb-1 block text-xs font-semibold text-stone-800"
                >
                  Nhập lại mật khẩu <span className="text-accent">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-confirm-password"
                    type={showRegConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    disabled={loadingReg}
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu"
                    className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card pl-3 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegConfirmPassword((prev) => !prev)}
                    aria-label={
                      showRegConfirmPassword
                        ? "Ẩn mật khẩu nhập lại"
                        : "Hiện mật khẩu nhập lại"
                    }
                    className="absolute right-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-stone-500 transition-colors hover:bg-surface-muted hover:text-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {showRegConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loadingReg}
              icon={<UserPlus className="h-4 w-4" />}
              className="w-full"
            >
              Đăng ký tài khoản cơ sở
            </Button>
          </form>
        )}

        <div className="mt-5 border-t border-stone-200 pt-4">
          <Link
            href="/cong-khai"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-stone-300 bg-surface-warm px-4 py-2 text-sm font-semibold text-stone-800 transition-colors hover:border-accent/40 hover:bg-surface-muted hover:text-accent active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            <Globe className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>Xem bảng công khai 20 thôn, buôn</span>
          </Link>
        </div>
      </div>

      <p className="mt-6 text-center text-[11px] text-stone-500">
        Múi giờ chuẩn nghiệp vụ: Asia/Ho_Chi_Minh (UTC+7)
      </p>
    </div>
  );
}
