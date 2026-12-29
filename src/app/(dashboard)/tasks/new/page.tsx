"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  Calendar,
  Clock,
  Eye,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  X,
  Zap,
} from "lucide-react";
import type {
  CatalogItem,
  Complexity,
  HourType,
  UserProfile,
} from "@/components/types";
import {
  buildVietnamIsoString,
  getComplexityLabel,
  getHourTypeLabel,
  getTodayVietnamISO,
  isTodayOrFutureVietnam,
} from "@/components/utils/time";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StateContainer } from "@/components/ui/StateContainer";

export default function NewTaskPage() {
  const router = useRouter();
  const todayVN = getTodayVietnamISO();

  const [me, setMe] = useState<UserProfile | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  // Form state
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>("");
  const [catalogSearch, setCatalogSearch] = useState<string>("");
  const [showCatalogPanel, setShowCatalogPanel] = useState<boolean>(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [scheduledDate, setScheduledDate] = useState(todayVN);
  const [startTime, setStartTime] = useState("08:00");
  const [dueTime, setDueTime] = useState("17:00");
  const [complexity, setComplexity] = useState<Complexity>("NORMAL");
  const [hourType, setHourType] = useState<HourType>("PRODUCT");
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>(120);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function loadInitialData() {
    setLoadingInit(true);
    setInitError(null);
    try {
      const [meRes, catRes, usersRes] = await Promise.all([
        fetch("/api/me", { cache: "no-store" }),
        fetch("/api/catalog", { cache: "no-store" }),
        fetch("/api/users", { cache: "no-store" }),
      ]);

      if (!meRes.ok) {
        throw new Error("Không thể xác thực phiên làm việc.");
      }
      const meData = await meRes.json();
      const currentUser: UserProfile = meData.user;
      setMe(currentUser);
      setAssigneeId(currentUser.id);

      if (catRes.ok) {
        const catData = await catRes.json();
        const items: CatalogItem[] = Array.isArray(catData?.items)
          ? catData.items
          : Array.isArray(catData?.catalog)
            ? catData.catalog
            : [];
        setCatalog(items);
      }

      if (usersRes.ok) {
        const usersData = await usersRes.json();
        const list: UserProfile[] = Array.isArray(usersData?.users)
          ? usersData.users
          : [];
        setUsers(list.filter((u) => u.role !== "GUEST"));
      }
    } catch (e) {
      setInitError(
        e instanceof Error ? e.message : "Lỗi tải danh mục công việc."
      );
    } finally {
      setLoadingInit(false);
    }
  }

  useEffect(() => {
    loadInitialData();
  }, []);

  function applyCatalogItem(item: CatalogItem) {
    setSelectedCatalogId(item.id);
    setTitle(item.title);
    setDescription(item.description);
    setComplexity(item.defaultComplexity);
    setHourType(item.defaultHourType);
    setEstimatedMinutes(item.estimatedMinutes);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!isTodayOrFutureVietnam(scheduledDate)) {
      setSubmitError(
        "Chỉ được phép đăng ký hoặc giao việc từ ngày hôm nay trở đi (giờ Việt Nam UTC+7)."
      );
      return;
    }

    if (dueTime <= startTime) {
      setSubmitError("Giờ kết thúc (hạn xử lý) phải sau giờ bắt đầu.");
      return;
    }

    if (!title.trim() || !description.trim()) {
      setSubmitError("Vui lòng nhập đầy đủ tiêu đề và mô tả nhiệm vụ.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          catalogId: selectedCatalogId || null,
          assigneeId,
          scheduledDate: buildVietnamIsoString(scheduledDate, "00:00"),
          startAt: buildVietnamIsoString(scheduledDate, startTime),
          dueAt: buildVietnamIsoString(scheduledDate, dueTime),
          complexity,
          hourType,
          estimatedMinutes: Number(estimatedMinutes) || 60,
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(
          payload?.error ?? "Không thể tạo nhiệm vụ. Vui lòng kiểm tra lại."
        );
        setSubmitting(false);
        return;
      }

      router.push("/tasks");
      router.refresh();
    } catch {
      setSubmitError("Lỗi kết nối khi lưu nhiệm vụ.");
      setSubmitting(false);
    }
  }

  const isGuest = me?.role === "GUEST";
  const canAssignOthers = me?.role === "EXECUTIVE" || me?.role === "DEPUTY";

  const filteredCatalog = catalog.filter((item) => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.code.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link href="/tasks">
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeft className="h-3.5 w-3.5" />}
            >
              Danh sách
            </Button>
          </Link>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-stone-900">
              Đăng ký &amp; Giao việc theo ngày/giờ
            </h1>
            <p className="text-xs text-stone-600">
              Chọn nhanh từ {catalog.length > 0 ? catalog.length : 38} đầu việc chuẩn VTVL A15.131.04 (&lt; 30 giây)
            </p>
          </div>
        </div>
        {!isGuest ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowCatalogPanel((prev) => !prev)}
            icon={
              showCatalogPanel ? (
                <PanelLeftClose className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              )
            }
          >
            {showCatalogPanel ? "Thu gọn danh mục VTVL" : `Mở danh mục VTVL (${catalog.length})`}
          </Button>
        ) : null}
      </div>

      <StateContainer
        loading={loadingInit}
        error={initError}
        onRetry={loadInitialData}
      >
        {isGuest ? (
          <div className="rounded-xl border border-accent/30 bg-accent-soft p-6 text-center">
            <Eye className="mx-auto h-8 w-8 text-accent" aria-hidden="true" />
            <h2 className="mt-2 text-base font-bold text-stone-900">
              Chế độ Khách (Read-only 100%)
            </h2>
            <p className="mt-1 text-xs text-stone-700">
              Tài khoản Khách không có quyền đăng ký hoặc giao nhiệm vụ mới.
            </p>
            <div className="mt-4">
              <Link href="/dashboard">
                <Button variant="secondary" size="sm">
                  Quay lại Tổng quan
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Compact VTVL Catalog (<30s), collapsible */}
            {showCatalogPanel ? (
              <section className="order-2 rounded-xl border border-stone-200 bg-surface-card p-3.5 lg:order-1 lg:col-span-4">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Zap className="h-4 w-4 text-accent" aria-hidden="true" />
                    <h2 className="text-xs font-bold text-stone-900 sm:text-sm">
                      Danh mục VTVL ({catalog.length})
                    </h2>
                  </div>
                  <Badge tone="neutral">Chọn &lt;30s</Badge>
                </div>

                <input
                  type="search"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Tìm mã CV-01 hoặc tên việc..."
                  aria-label="Tìm nhanh danh mục VTVL"
                  className="mb-2.5 min-h-[38px] w-full rounded-lg border border-stone-300 bg-surface-warm px-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />

                {filteredCatalog.length === 0 ? (
                  <p className="py-6 text-center text-xs text-stone-500">
                    Không tìm thấy đầu việc phù hợp.
                  </p>
                ) : (
                  <div className="max-h-[480px] space-y-1.5 overflow-y-auto pr-1">
                    {filteredCatalog.map((item) => {
                      const selected = selectedCatalogId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => applyCatalogItem(item)}
                          className={`w-full rounded-lg border p-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                            selected
                              ? "border-accent bg-accent-soft/50"
                              : "border-stone-200 bg-surface-warm/70 hover:border-stone-400 hover:bg-surface-muted"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-mono text-[11px] font-bold text-accent">
                              {item.code}
                            </span>
                            <div className="flex items-center gap-1">
                              <Badge tone="neutral">
                                {getHourTypeLabel(item.defaultHourType)}
                              </Badge>
                              <Badge tone="neutral">
                                {item.estimatedMinutes}p
                              </Badge>
                            </div>
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs font-semibold text-stone-900">
                            {item.title}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : null}

            {/* Right (Primary Expanded Space): Task Form */}
            <section
              className={`order-1 rounded-xl border border-stone-200 bg-surface-card p-4 sm:p-6 lg:order-2 ${
                showCatalogPanel ? "lg:col-span-8" : "lg:col-span-12"
              }`}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
                <div className="flex items-center gap-2">
                  <BookOpenCheck
                    className="h-4 w-4 text-accent"
                    aria-hidden="true"
                  />
                  <h2 className="text-sm font-bold text-stone-900 sm:text-base">
                    Thông tin nhiệm vụ (UTC+7)
                  </h2>
                </div>
                {selectedCatalogId ? (
                  <button
                    type="button"
                    onClick={() => setSelectedCatalogId("")}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-surface-warm px-2 py-1 text-[11px] font-semibold text-stone-700 hover:border-stone-400"
                  >
                    <X className="h-3 w-3" />
                    Bỏ gắn mẫu VTVL
                  </button>
                ) : null}
              </div>

              {submitError ? (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-stone-900"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <span>{submitError}</span>
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="task-title"
                    className="mb-1 block text-xs font-semibold text-stone-800"
                  >
                    Tên nhiệm vụ <span className="text-accent">*</span>
                  </label>
                  <input
                    id="task-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Nhập tên nhiệm vụ hoặc chọn từ danh mục bên cạnh..."
                    className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="task-desc"
                    className="mb-1 block text-xs font-semibold text-stone-800"
                  >
                    Nội dung / Yêu cầu kết quả{" "}
                    <span className="text-accent">*</span>
                  </label>
                  <textarea
                    id="task-desc"
                    rows={4}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Mô tả chi tiết đầu ra, văn bản hoặc sản phẩm cần hoàn thành..."
                    className="w-full rounded-lg border border-stone-300 bg-surface-card p-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="task-assignee"
                      className="mb-1 block text-xs font-semibold text-stone-800"
                    >
                      Người thực hiện
                    </label>
                    <select
                      id="task-assignee"
                      value={assigneeId}
                      disabled={!canAssignOthers}
                      onChange={(e) => setAssigneeId(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted disabled:opacity-75"
                    >
                      {canAssignOthers ? (
                        users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} — {u.position}
                          </option>
                        ))
                      ) : (
                        <option value={me?.id ?? ""}>
                          {me?.name ?? "Bản thân"} ({me?.position ?? ""})
                        </option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="task-date"
                      className="mb-1 flex items-center gap-1 text-xs font-semibold text-stone-800"
                    >
                      <Calendar className="h-3.5 w-3.5 text-stone-500" />
                      <span>Ngày thực hiện (&gt;= hôm nay)</span>
                    </label>
                    <input
                      id="task-date"
                      type="date"
                      required
                      min={todayVN}
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="task-start"
                      className="mb-1 flex items-center gap-1 text-xs font-semibold text-stone-800"
                    >
                      <Clock className="h-3.5 w-3.5 text-stone-500" />
                      <span>Giờ bắt đầu</span>
                    </label>
                    <input
                      id="task-start"
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="task-due"
                      className="mb-1 flex items-center gap-1 text-xs font-semibold text-stone-800"
                    >
                      <Clock className="h-3.5 w-3.5 text-accent" />
                      <span>Hạn hoàn thành</span>
                    </label>
                    <input
                      id="task-due"
                      type="time"
                      required
                      value={dueTime}
                      onChange={(e) => setDueTime(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    />
                  </div>

                  <div className="col-span-2 sm:col-span-1">
                    <label
                      htmlFor="task-minutes"
                      className="mb-1 block text-xs font-semibold text-stone-800"
                    >
                      Thời lượng dự kiến (phút)
                    </label>
                    <input
                      id="task-minutes"
                      type="number"
                      min={15}
                      max={960}
                      step={15}
                      required
                      value={estimatedMinutes}
                      onChange={(e) =>
                        setEstimatedMinutes(Number(e.target.value))
                      }
                      className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="task-complexity"
                      className="mb-1 block text-xs font-semibold text-stone-800"
                    >
                      Mức độ phức tạp (NĐ 335/2025)
                    </label>
                    <select
                      id="task-complexity"
                      value={complexity}
                      onChange={(e) =>
                        setComplexity(e.target.value as Complexity)
                      }
                      className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    >
                      <option value="EASY">
                        {getComplexityLabel("EASY")} (Hệ số 1.0)
                      </option>
                      <option value="NORMAL">
                        {getComplexityLabel("NORMAL")} (Hệ số 1.5)
                      </option>
                      <option value="HARD">
                        {getComplexityLabel("HARD")} (Hệ số 2.0 — Lãnh đạo duyệt)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="task-hourtype"
                      className="mb-1 block text-xs font-semibold text-stone-800"
                    >
                      Loại giờ công
                    </label>
                    <select
                      id="task-hourtype"
                      value={hourType}
                      onChange={(e) => setHourType(e.target.value as HourType)}
                      className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    >
                      <option value="PRODUCT">Giờ sản phẩm (PRODUCT)</option>
                      <option value="MEETING">Giờ họp / Điều hành (MEETING)</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-200 pt-4">
                  <Link href="/tasks">
                    <Button variant="secondary" size="md" disabled={submitting}>
                      Hủy bỏ
                    </Button>
                  </Link>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={submitting}
                    icon={<Send className="h-4 w-4" />}
                  >
                    {canAssignOthers && assigneeId !== me?.id
                      ? "Giao nhiệm vụ"
                      : "Đăng ký nhiệm vụ"}
                  </Button>
                </div>
              </form>
            </section>
          </div>
        )}
      </StateContainer>
    </div>
  );
}
