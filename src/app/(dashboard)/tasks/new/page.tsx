"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  Calendar,
  ChevronDown,
  Clock,
  Eye,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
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
import {
  EvidenceUploader,
  type UploadedEvidence,
} from "@/components/tasks/EvidenceUploader";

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
  const [mobileShowCatalog, setMobileShowCatalog] = useState<boolean>(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState<string[]>([]);
  const [assigneeDropdownOpen, setAssigneeDropdownOpen] = useState(false);
  const [scheduledDate, setScheduledDate] = useState(todayVN);
  const [startTime, setStartTime] = useState("08:00");
  const [dueTime, setDueTime] = useState("17:00");
  const [complexity, setComplexity] = useState<Complexity>("NORMAL");
  const [hourType, setHourType] = useState<HourType>("PRODUCT");
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>(120);
  const [markAsDone, setMarkAsDone] = useState<boolean>(false);
  const [resultSummary, setResultSummary] = useState<string>("");
  const [uploadedEvidences, setUploadedEvidences] = useState<
    UploadedEvidence[]
  >([]);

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
      setSelectedAssigneeIds([currentUser.id]);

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

    if (!markAsDone && !isTodayOrFutureVietnam(scheduledDate)) {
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

    if (selectedAssigneeIds.length === 0) {
      setSubmitError("Vui lòng chọn ít nhất 01 người thực hiện.");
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
          assigneeId: selectedAssigneeIds[0],
          assigneeIds: selectedAssigneeIds,
          scheduledDate: buildVietnamIsoString(scheduledDate, "00:00"),
          startAt: buildVietnamIsoString(scheduledDate, startTime),
          dueAt: buildVietnamIsoString(scheduledDate, dueTime),
          complexity,
          hourType,
          estimatedMinutes: Number(estimatedMinutes) || 60,
          markAsDone,
          ...(markAsDone && resultSummary.trim()
            ? { resultSummary: resultSummary.trim() }
            : {}),
          ...(markAsDone && uploadedEvidences.length > 0
            ? {
                evidences: uploadedEvidences.map((ev) => ({
                  fileName: ev.fileName,
                  fileUrl: ev.fileUrl,
                })),
              }
            : {}),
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
  const canAssignOthers =
    me?.role === "EXECUTIVE" ||
    me?.role === "DEPUTY" ||
    Boolean(me?.permissions?.canAssignAll || me?.permissions?.canManageStaffTasks);

  function toggleAssignee(id: string) {
    setSelectedAssigneeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function getAssigneeSummaryLabel(): string {
    if (selectedAssigneeIds.length === 0) {
      return "Chọn người thực hiện...";
    }
    const selectedUsers = users.filter((u) =>
      selectedAssigneeIds.includes(u.id)
    );
    if (selectedUsers.length === 1) {
      return `${selectedUsers[0].name} — ${selectedUsers[0].position}`;
    }
    if (selectedUsers.length > 1) {
      const firstTwo = selectedUsers
        .slice(0, 2)
        .map((u) => u.name)
        .join(", ");
      return `Đã chọn ${selectedUsers.length} người (${firstTwo}${
        selectedUsers.length > 2 ? "..." : ""
      })`;
    }
    return `${me?.name ?? "Bản thân"}`;
  }

  const filteredCatalog = catalog.filter((item) => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.code.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q)
    );
  });

  const catalogListContent = (
    <>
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
                    <Badge tone="neutral">{item.estimatedMinutes}p</Badge>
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
    </>
  );

  return (
    <div className="space-y-5">
      {/* Mobile Header */}
      <div className="md:hidden">
        <h1 className="text-center text-base font-extrabold uppercase tracking-tight text-stone-900">
          THÊM MỚI CÔNG VIỆC VÀ BÁO CÁO
        </h1>
      </div>

      {/* Desktop Header */}
      <div className="hidden flex-wrap items-center justify-between gap-3 md:flex">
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
            {/* Mobile: VTVL Catalog hidden by default, shown when checkbox is ticked */}
            <section className="order-2 rounded-xl border border-stone-200 bg-surface-card p-3.5 lg:hidden">
              <label className="flex min-h-[44px] cursor-pointer select-none items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span className="text-xs font-bold text-stone-900 sm:text-sm">
                    Danh mục VTVL ({catalog.length})
                  </span>
                  <Badge tone="neutral">Chọn &lt;30s</Badge>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-surface-warm px-2.5 py-1.5 text-xs font-semibold text-stone-800">
                  <input
                    type="checkbox"
                    checked={mobileShowCatalog}
                    onChange={(e) => setMobileShowCatalog(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-accent"
                  />
                  Hiện
                </span>
              </label>

              {mobileShowCatalog ? (
                <div className="mt-3 border-t border-stone-200 pt-3">
                  {catalogListContent}
                </div>
              ) : null}
            </section>

            {/* Desktop Left: Compact VTVL Catalog (<30s), collapsible */}
            {showCatalogPanel ? (
              <section className="hidden rounded-xl border border-stone-200 bg-surface-card p-3.5 lg:order-1 lg:col-span-4 lg:block">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Zap className="h-4 w-4 text-accent" aria-hidden="true" />
                    <h2 className="text-xs font-bold text-stone-900 sm:text-sm">
                      Danh mục VTVL ({catalog.length})
                    </h2>
                  </div>
                  <Badge tone="neutral">Chọn &lt;30s</Badge>
                </div>

                {catalogListContent}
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
                    Thông tin Công việc
                  </h2>
                </div>
                <label
                  className={`inline-flex min-h-[36px] cursor-pointer select-none items-center gap-2 rounded-lg border px-3 py-1 text-xs font-bold transition-colors ${
                    markAsDone
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-stone-300 bg-surface-warm text-stone-800 hover:bg-surface-muted"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={markAsDone}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setMarkAsDone(next);
                      if (!next && !isTodayOrFutureVietnam(scheduledDate)) {
                        setScheduledDate(todayVN);
                      }
                    }}
                    className="h-4 w-4 shrink-0 accent-blue-600"
                  />
                  <span>Đã làm</span>
                </label>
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
                  <div className="relative">
                    <label className="mb-1 block text-xs font-semibold text-stone-800">
                      Người thực hiện
                    </label>
                    {canAssignOthers ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setAssigneeDropdownOpen((prev) => !prev)
                          }
                          aria-expanded={assigneeDropdownOpen}
                          className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg border border-stone-300 bg-surface-card px-3 text-left text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                        >
                          <span className="truncate">
                            {getAssigneeSummaryLabel()}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-stone-500 transition-transform ${
                              assigneeDropdownOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>

                        {assigneeDropdownOpen ? (
                          <div className="absolute left-0 right-0 z-30 mt-1.5 rounded-xl border border-stone-200 bg-surface-card p-3 shadow-lg">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 border-b border-stone-100 pb-2">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedAssigneeIds(
                                      users.map((u) => u.id)
                                    )
                                  }
                                  className="rounded bg-stone-900 px-2 py-1 text-[11px] font-semibold text-white"
                                >
                                  Chọn tất cả ({users.length})
                                </button>
                                {me?.id ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedAssigneeIds([me.id])
                                    }
                                    className="rounded bg-surface-muted px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-200"
                                  >
                                    Chỉ mình tôi
                                  </button>
                                ) : null}
                              </div>
                              <button
                                type="button"
                                onClick={() => setAssigneeDropdownOpen(false)}
                                className="rounded border border-stone-300 px-2 py-0.5 text-[11px] font-semibold text-stone-700 hover:bg-surface-muted"
                              >
                                Xong
                              </button>
                            </div>

                            <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                              {users.map((u) => {
                                const checked = selectedAssigneeIds.includes(
                                  u.id
                                );
                                return (
                                  <label
                                    key={u.id}
                                    className={`flex min-h-[36px] cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs transition-colors ${
                                      checked
                                        ? "bg-accent-soft/50 text-stone-900"
                                        : "hover:bg-surface-warm text-stone-700"
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleAssignee(u.id)}
                                      className="h-4 w-4 shrink-0 accent-accent"
                                    />
                                    <span className="truncate font-semibold">
                                      {u.name}
                                    </span>
                                    <span className="truncate text-[11px] text-stone-500">
                                      — {u.position}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <div className="flex min-h-[40px] w-full items-center rounded-lg border border-stone-300 bg-surface-muted px-3 text-sm text-stone-700 opacity-85">
                        <span className="truncate">
                          {me?.name ?? "Bản thân"} ({me?.position ?? ""})
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="task-date"
                      className="mb-1 flex items-center gap-1 text-xs font-semibold text-stone-800"
                    >
                      <Calendar className="h-3.5 w-3.5 text-stone-500" />
                      <span>
                        {markAsDone
                          ? "Ngày đã thực hiện (quá khứ / hôm nay)"
                          : "Ngày thực hiện (>= hôm nay)"}
                      </span>
                    </label>
                    <input
                      id="task-date"
                      type="date"
                      required
                      min={markAsDone ? undefined : todayVN}
                      max={markAsDone ? todayVN : undefined}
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

                {markAsDone ? (
                  <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/70 p-3">
                    <div>
                      <label
                        htmlFor="task-result-summary"
                        className="mb-1 block text-xs font-bold text-blue-800"
                      >
                        Kết quả đã hoàn thành (tùy chọn — bỏ trống sẽ lấy theo Nội dung)
                      </label>
                      <input
                        id="task-result-summary"
                        type="text"
                        value={resultSummary}
                        onChange={(e) => setResultSummary(e.target.value)}
                        placeholder="Nhập tóm tắt kết quả công việc đã hoàn thành..."
                        className="min-h-[38px] w-full rounded-lg border border-blue-200 bg-white px-3 text-xs text-stone-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      />
                    </div>
                    <EvidenceUploader
                      items={uploadedEvidences}
                      onChange={setUploadedEvidences}
                      disabled={submitting}
                    />
                  </div>
                ) : null}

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
                    Nhập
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
