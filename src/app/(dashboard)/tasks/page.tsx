"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Edit3,
  Lock,
  Paperclip,
  PlusCircle,
  Search,
  Send,
} from "lucide-react";
import type {
  DashboardMode,
  ReportPeriod,
  TaskItem,
  TaskStatus,
  UserProfile,
} from "@/components/types";
import {
  formatVietnamDateTime,
  getComplexityLabel,
  getHourTypeLabel,
  isDefinitionLockedClient,
  isResultLockedClient,
} from "@/components/utils/time";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StateContainer } from "@/components/ui/StateContainer";
import { TaskStatusBadge } from "@/components/TaskStatusBadge";
import {
  DeleteTaskModal,
  EditTaskModal,
  ReviewTaskModal,
  SubmitResultModal,
} from "@/components/tasks/TaskActionModals";
import { TaskSocialPanel } from "@/components/social/TaskSocialPanel";

const STATUS_FILTERS: { value: "ALL" | TaskStatus; label: string }[] = [
  { value: "ALL", label: "Tất cả" },
  { value: "SCHEDULED", label: "Đã lên lịch" },
  { value: "IN_PROGRESS", label: "Đang thực hiện" },
  { value: "PENDING_REVIEW", label: "Chờ duyệt" },
  { value: "COMPLETED", label: "Hoàn thành" },
  { value: "COMPLETED_OVERDUE", label: "HT (Quá hạn)" },
  { value: "INCOMPLETE_OVERDUE", label: "Chưa HT (Quá hạn)" },
  { value: "RETURNED", label: "Trả lại" },
];

const VIEW_MODE_STORAGE_KEY = "easup_view_mode";
const TASKS_FILTERS_STORAGE_KEY = "easup_tasks_filters";
const VALID_PERIODS: ReportPeriod[] = [
  "day",
  "week",
  "month",
  "prev_month",
  "year",
  "prev_year",
  "all",
];
const VALID_STATUS_FILTERS = new Set<string>(STATUS_FILTERS.map((s) => s.value));

export default function TasksPage() {
  const [me, setMe] = useState<UserProfile | null>(null);
  const [mode, setMode] = useState<DashboardMode>("personal");
  const [modeReady, setModeReady] = useState<boolean>(false);
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [statusFilter, setStatusFilter] = useState<"ALL" | TaskStatus>("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState("");
  const [expandedDescriptions, setExpandedDescriptions] = useState<Record<string, boolean>>({});
  const [expandedResults, setExpandedResults] = useState<Record<string, boolean>>({});

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [deletingTask, setDeletingTask] = useState<TaskItem | null>(null);
  const [submittingTask, setSubmittingTask] = useState<TaskItem | null>(null);
  const [reviewingTask, setReviewingTask] = useState<TaskItem | null>(null);
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);

  useEffect(() => {
    const target = new URLSearchParams(window.location.search).get("taskId");
    if (target) setFocusedTaskId(target);

    const onFocusEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ taskId?: string }>).detail;
      if (detail?.taskId) setFocusedTaskId(detail.taskId);
    };
    window.addEventListener("easup:focus-task", onFocusEvent);
    return () => window.removeEventListener("easup:focus-task", onFocusEvent);
  }, []);

  useEffect(() => {
    if (!focusedTaskId || loading) return;
    const el = document.getElementById(`task-${focusedTaskId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [focusedTaskId, loading, tasks.length]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (saved === "agency" || saved === "personal") {
        setMode(saved);
      }
      const savedFiltersRaw = window.localStorage.getItem(TASKS_FILTERS_STORAGE_KEY);
      if (savedFiltersRaw) {
        const parsed = JSON.parse(savedFiltersRaw) as {
          period?: string;
          statusFilter?: string;
          assigneeFilter?: string;
        };
        if (parsed.period && VALID_PERIODS.includes(parsed.period as ReportPeriod)) {
          setPeriod(parsed.period as ReportPeriod);
        }
        if (parsed.statusFilter && VALID_STATUS_FILTERS.has(parsed.statusFilter)) {
          setStatusFilter(parsed.statusFilter as "ALL" | TaskStatus);
        }
        if (typeof parsed.assigneeFilter === "string" && parsed.assigneeFilter.trim()) {
          setAssigneeFilter(parsed.assigneeFilter);
        }
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setModeReady(true);
    }

    fetch("/api/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.user) {
          setMe(payload.user);
          if (payload.user.role !== "GUEST") {
            fetch("/api/users", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((uJson) => {
                if (Array.isArray(uJson?.users)) {
                  setStaffList(
                    uJson.users.filter((u: UserProfile) => u.role !== "GUEST")
                  );
                }
              })
              .catch(() => {});
          }
        }
      })
      .catch(() => {});
  }, []);

  function handleModeChange(nextMode: DashboardMode) {
    setMode(nextMode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage access errors
    }
  }

  useEffect(() => {
    if (!modeReady) return;
    try {
      window.localStorage.setItem(
        TASKS_FILTERS_STORAGE_KEY,
        JSON.stringify({ period, statusFilter, assigneeFilter })
      );
    } catch {
      // Ignore storage access errors
    }
  }, [modeReady, period, statusFilter, assigneeFilter]);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ mode, period });
      if (statusFilter !== "ALL") {
        params.set("status", statusFilter);
      }
      const res = await fetch(`/api/tasks?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Không thể tải danh sách công việc.");
      }
      const json = await res.json();
      setTasks(Array.isArray(json?.tasks) ? json.tasks : []);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Lỗi kết nối khi tải công việc."
      );
    } finally {
      setLoading(false);
    }
  }, [mode, period, statusFilter]);

  useEffect(() => {
    if (!modeReady) return;
    fetchTasks();
  }, [fetchTasks, modeReady]);

  const isGuest = me?.role === "GUEST";
  const isLeader = me?.role === "EXECUTIVE" || me?.role === "DEPUTY";

  const filteredTasks = tasks.filter((t) => {
    if (assigneeFilter !== "ALL") {
      const matchesAssignee =
        t.assigneeId === assigneeFilter ||
        Boolean(t.coAssignees?.some((c) => c.userId === assigneeFilter));
      if (!matchesAssignee) return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.code.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      (t.assignee?.name ?? "").toLowerCase().includes(q) ||
      Boolean(
        t.coAssignees?.some((c) => c.name.toLowerCase().includes(q))
      )
    );
  });

  // In "Toàn cơ quan" mode, group multi-assignee tasks from the same batch into 1 card
  const displayTasks = (() => {
    if (mode !== "agency") return filteredTasks;
    const seen = new Set<string>();
    const grouped: TaskItem[] = [];
    for (const t of filteredTasks) {
      const key = t.groupKey ?? t.id;
      if (seen.has(key)) continue;
      seen.add(key);
      grouped.push(t);
    }
    return grouped;
  })();

  return (
    <div className="space-y-4 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="min-w-0">
          <h1 className="text-base font-extrabold tracking-tight text-stone-900 sm:text-lg">
            Danh sách Nhiệm vụ
          </h1>
          <p className="text-xs text-stone-600">
            Khóa cứng sửa/xóa sau hạn gốc · Cửa sổ nộp kết quả đến 23:59:59 T+1
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <div className="grid w-full grid-cols-2 rounded-lg border border-stone-200 bg-surface-muted p-0.5 sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => handleModeChange("agency")}
              className={`min-h-[38px] rounded-md px-3 text-xs font-bold transition-colors sm:min-h-[34px] ${
                mode === "agency"
                  ? "bg-accent text-white"
                  : "text-stone-700 hover:text-stone-900"
              }`}
            >
              Toàn cơ quan
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("personal")}
              className={`min-h-[38px] rounded-md px-3 text-xs font-bold transition-colors sm:min-h-[34px] ${
                mode === "personal"
                  ? "bg-accent text-white"
                  : "text-stone-700 hover:text-stone-900"
              }`}
            >
              Cá nhân
            </button>
          </div>

          {!isGuest ? (
            <Link href="/tasks/new" className="hidden sm:inline-block">
              <Button
                variant="primary"
                size="sm"
                icon={<PlusCircle className="h-3.5 w-3.5" />}
              >
                Thêm việc
              </Button>
            </Link>
          ) : null}
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-xl border border-stone-200 bg-surface-card p-3 sm:p-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo mã, tên nhiệm vụ, cán bộ thực hiện..."
              aria-label="Tìm kiếm nhiệm vụ"
              className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-warm pl-9 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          {!isGuest && staffList.length > 0 ? (
            <select
              aria-label="Lọc danh sách cán bộ"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="min-h-[40px] max-w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-800 focus:border-accent focus:outline-none sm:max-w-[230px]"
            >
              <option value="ALL">Tất cả cán bộ ({staffList.length})</option>
              {staffList.map((staff) => (
                <option key={staff.id} value={staff.id}>
                  {staff.name}
                </option>
              ))}
            </select>
          ) : null}

          <select
            aria-label="Kỳ thời gian"
            value={period}
            onChange={(e) => setPeriod(e.target.value as ReportPeriod)}
            className="min-h-[40px] rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-800 focus:border-accent focus:outline-none"
          >
            <option value="day">Hôm nay</option>
            <option value="week">Tuần này</option>
            <option value="month">Tháng này</option>
            <option value="prev_month">Tháng trước</option>
            <option value="year">Năm nay</option>
            <option value="prev_year">Năm trước</option>
            <option value="all">Tất cả thời gian</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-1 sm:flex-wrap sm:pb-0">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st.value}
              type="button"
              onClick={() => setStatusFilter(st.value)}
              className={`min-h-[34px] shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                statusFilter === st.value
                  ? "bg-stone-900 text-white"
                  : "bg-surface-muted text-stone-700 hover:bg-stone-200"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Task List */}
      <StateContainer
        loading={loading}
        error={error}
        empty={!loading && !error && displayTasks.length === 0}
        emptyTitle="Không có nhiệm vụ nào trong kỳ đang chọn"
        emptyDescription={
          period === "month"
            ? "Đang lọc theo Tháng hiện tại. Dữ liệu các tháng trước vẫn được lưu đầy đủ trong hệ thống."
            : "Thử thay đổi bộ lọc trạng thái hoặc chuyển kỳ báo cáo để xem các nhiệm vụ khác."
        }
        emptyAction={
          <div className="flex flex-wrap items-center justify-center gap-2">
            {period !== "prev_month" ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPeriod("prev_month")}
              >
                Xem tháng trước
              </Button>
            ) : null}
            {period !== "all" ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPeriod("all")}
              >
                Xem tất cả
              </Button>
            ) : null}
            {!isGuest ? (
              <Link href="/tasks/new">
                <Button variant="primary" size="sm">
                  Đăng ký nhiệm vụ mới
                </Button>
              </Link>
            ) : null}
          </div>
        }
        onRetry={fetchTasks}
      >
        <div className="space-y-3">
          {displayTasks.map((task) => {
            const coAssignees = task.coAssignees ?? [];
            const isGroupedMulti = coAssignees.length > 1;
            const myEntryInGroup = isGroupedMulti
              ? coAssignees.find((c) => c.userId === me?.id)
              : undefined;
            const myTaskForSubmit = myEntryInGroup
              ? tasks.find((x) => x.id === myEntryInGroup.taskId) ?? task
              : task;

            const defLocked = isDefinitionLockedClient(
              task.dueAt,
              task.isDefinitionLocked
            );
            const resLocked = isResultLockedClient(
              myTaskForSubmit.resultLockAt,
              myTaskForSubmit.isResultLocked,
              myTaskForSubmit.status
            );

            const within24h =
              Date.now() - new Date(task.createdAt).getTime() <=
              24 * 60 * 60 * 1000;

            const hasManagePerm =
              me?.role === "EXECUTIVE" ||
              ((me?.role === "DEPUTY" || me?.role === "STAFF") &&
                Boolean(me?.permissions?.canManageStaffTasks));

            const canEditDef =
              !isGuest &&
              (hasManagePerm ||
                (me?.id === task.creatorId && within24h) ||
                (!defLocked &&
                  ((me?.role === "DEPUTY" &&
                    (me?.id === task.creatorId ||
                      me?.id === task.assigneeId)) ||
                    (me?.id === task.creatorId &&
                      me?.id === task.assigneeId))));

            const canSubmit =
              !isGuest &&
              !resLocked &&
              me?.id === myTaskForSubmit.assigneeId &&
              myTaskForSubmit.status !== "COMPLETED" &&
              myTaskForSubmit.status !== "COMPLETED_OVERDUE";

            const canReview =
              !isGuest &&
              task.status === "PENDING_REVIEW" &&
              (isLeader ||
                (me?.role === "STAFF" &&
                  task.complexity !== "HARD" &&
                  task.assigneeId === me?.id));

            return (
              <article
                key={task.id}
                id={`task-${task.id}`}
                className={`rounded-xl border bg-surface-card p-3.5 transition-all sm:p-4 ${
                  focusedTaskId === task.id
                    ? "border-accent ring-2 ring-accent/30"
                    : "border-stone-200 hover:border-stone-300"
                }`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-stone-500">
                        {task.code}
                      </span>
                      <Badge tone="neutral">
                        {getComplexityLabel(task.complexity)}
                      </Badge>
                      <Badge tone="neutral">
                        {getHourTypeLabel(task.hourType)}
                      </Badge>
                      {task.kpiPenaltyPercent > 0 ? (
                        <Badge tone="accent">
                          Trừ {task.kpiPenaltyPercent}% KPI
                        </Badge>
                      ) : null}
                    </div>
                    <h2 className="break-words text-sm font-bold text-stone-900 sm:text-base">
                      {task.title}
                    </h2>
                    {task.description ? (
                      (() => {
                        const isDescLong =
                          task.description.length > 140 ||
                          task.description.includes("\n");
                        const isDescExpanded = Boolean(
                          expandedDescriptions[task.id]
                        );
                        return (
                          <div
                            role={isDescLong ? "button" : undefined}
                            tabIndex={isDescLong ? 0 : undefined}
                            aria-expanded={isDescLong ? isDescExpanded : undefined}
                            onClick={
                              isDescLong
                                ? () =>
                                    setExpandedDescriptions((prev) => ({
                                      ...prev,
                                      [task.id]: !prev[task.id],
                                    }))
                                : undefined
                            }
                            onKeyDown={
                              isDescLong
                                ? (e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      setExpandedDescriptions((prev) => ({
                                        ...prev,
                                        [task.id]: !prev[task.id],
                                      }));
                                    }
                                  }
                                : undefined
                            }
                            className={isDescLong ? "cursor-pointer select-text" : undefined}
                          >
                            <p
                              className={`break-words whitespace-pre-line text-xs text-stone-600 ${
                                isDescExpanded ? "" : "line-clamp-3"
                              }`}
                            >
                              {task.description}
                            </p>
                            {isDescLong ? (
                              <span className="mt-0.5 inline-block text-[11px] font-semibold text-accent hover:underline">
                                {isDescExpanded ? "Thu gọn" : "Xem thêm"}
                              </span>
                            ) : null}
                          </div>
                        );
                      })()
                    ) : null}
                  </div>

                  <div className="shrink-0">
                    <TaskStatusBadge
                      status={task.status}
                      dueAt={task.dueAt}
                      overdueMinutes={task.overdueMinutes}
                      isDefinitionLocked={task.isDefinitionLocked}
                      showLockBadge
                    />
                  </div>
                </div>

                {/* Metadata row */}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stone-100 pt-2.5 text-[11px] text-stone-600">
                  {isGroupedMulti ? (
                    <span>
                      Cùng thực hiện ({coAssignees.length}):{" "}
                      <strong className="text-stone-900">
                        {coAssignees
                          .map(
                            (c) =>
                              `${c.name}${
                                c.status === "COMPLETED" ||
                                c.status === "COMPLETED_OVERDUE"
                                  ? " (Đã xong)"
                                  : c.status === "PENDING_REVIEW"
                                    ? " (Chờ duyệt)"
                                    : ""
                              }`
                          )
                          .join(", ")}
                      </strong>
                    </span>
                  ) : (
                    <span>
                      Thực hiện:{" "}
                      <strong className="text-stone-900">
                        {task.assignee?.name ?? "—"}
                      </strong>
                    </span>
                  )}
                  {(task.creatorId !== task.assigneeId || isGroupedMulti) &&
                  task.creator ? (
                    <span>
                      Người tạo/giao:{" "}
                      <strong className="text-stone-900">
                        {task.creator.name}
                      </strong>{" "}
                      ({formatVietnamDateTime(task.createdAt)})
                    </span>
                  ) : null}
                  <span>Bắt đầu: {formatVietnamDateTime(task.startAt)}</span>
                  <span>Hạn gốc: {formatVietnamDateTime(task.dueAt)}</span>
                  <span>
                    Khóa KQ (T+1): {formatVietnamDateTime(task.resultLockAt)}
                  </span>
                </div>

                {task.resultSummary ? (
                  (() => {
                    const isResultLong =
                      task.resultSummary.length > 140 ||
                      task.resultSummary.includes("\n");
                    const isResultExpanded = Boolean(expandedResults[task.id]);
                    return (
                      <div
                        role={isResultLong ? "button" : undefined}
                        tabIndex={isResultLong ? 0 : undefined}
                        aria-expanded={isResultLong ? isResultExpanded : undefined}
                        onClick={
                          isResultLong
                            ? () =>
                                setExpandedResults((prev) => ({
                                  ...prev,
                                  [task.id]: !prev[task.id],
                                }))
                            : undefined
                        }
                        onKeyDown={
                          isResultLong
                            ? (e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setExpandedResults((prev) => ({
                                    ...prev,
                                    [task.id]: !prev[task.id],
                                  }));
                                }
                              }
                            : undefined
                        }
                        className={`mt-2.5 rounded-lg bg-surface-warm p-2.5 text-xs text-stone-700 ${
                          isResultLong
                            ? "cursor-pointer transition-colors hover:bg-stone-100"
                            : ""
                        }`}
                      >
                        <div
                          className={`break-words whitespace-pre-line ${
                            isResultExpanded ? "" : "line-clamp-3"
                          }`}
                        >
                          <span className="font-bold text-stone-900">
                            Kết quả:{" "}
                          </span>
                          {task.resultSummary}
                        </div>
                        {isResultLong ? (
                          <span className="mt-1 inline-block text-[11px] font-semibold text-accent hover:underline">
                            {isResultExpanded ? "Thu gọn" : "Xem thêm"}
                          </span>
                        ) : null}
                      </div>
                    );
                  })()
                ) : null}

                {task.evidences && task.evidences.length > 0 ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {task.evidences.map((ev) => (
                      <a
                        key={ev.id}
                        href={ev.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-surface-warm px-2 py-1 text-[11px] font-medium text-blue-700 hover:border-blue-300 hover:bg-blue-50"
                      >
                        <Paperclip className="h-3 w-3 shrink-0" />
                        <span className="max-w-[200px] truncate">
                          {ev.fileName}
                        </span>
                      </a>
                    ))}
                  </div>
                ) : null}

                {task.reviewNote ? (
                  <div className="mt-2 rounded-lg border border-accent/20 bg-accent-soft/40 p-2.5 text-xs text-stone-800">
                    <span className="font-bold text-accent">
                      Ý kiến duyệt:{" "}
                    </span>
                    {task.reviewNote.replace(/\s*\([^)]*\)/g, "")}
                  </div>
                ) : null}

                {!isGuest &&
                resLocked &&
                task.status !== "COMPLETED" &&
                task.status !== "COMPLETED_OVERDUE" ? (
                  <div className="mt-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-accent">
                      <Lock className="h-3 w-3" /> Đã khóa nộp kết quả (quá T+1)
                    </span>
                  </div>
                ) : null}

                {/* Compact 1-row Social Reactions, Comments & Task Actions */}
                <TaskSocialPanel
                  taskId={task.id}
                  initialReactionCount={
                    (task as TaskItem & { reactionCount?: number })
                      .reactionCount ?? 0
                  }
                  initialLikedByMe={
                    (task as TaskItem & { likedByMe?: boolean }).likedByMe ??
                    false
                  }
                  initialCommentCount={
                    (task as TaskItem & { commentCount?: number })
                      .commentCount ?? 0
                  }
                  isGuest={isGuest}
                  defaultOpen={focusedTaskId === task.id}
                  rightActions={
                    !isGuest ? (
                      <>
                        {canEditDef ? (
                          <button
                            type="button"
                            onClick={() => setEditingTask(task)}
                            title="Sửa / Xóa nhiệm vụ"
                            aria-label="Sửa nhiệm vụ"
                            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-stone-200 bg-surface-card text-stone-700 transition-colors hover:bg-surface-muted hover:text-stone-900 active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[36px] sm:min-w-[36px]"
                          >
                            <Edit3 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : null}

                        {canSubmit ? (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setSubmittingTask(myTaskForSubmit)}
                            icon={<Send className="h-3.5 w-3.5" />}
                          >
                            Nộp kết quả
                          </Button>
                        ) : null}

                        {canReview ? (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setReviewingTask(task)}
                            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          >
                            Duyệt / Trả lại
                          </Button>
                        ) : null}
                      </>
                    ) : null
                  }
                />
              </article>
            );
          })}
        </div>
      </StateContainer>

      {/* Action Modals */}
      <EditTaskModal
        task={editingTask}
        onClose={() => setEditingTask(null)}
        onSaved={fetchTasks}
        onRequestDelete={
          editingTask
            ? () => {
                const target = editingTask;
                setEditingTask(null);
                setDeletingTask(target);
              }
            : undefined
        }
      />
      <DeleteTaskModal
        task={deletingTask}
        onClose={() => setDeletingTask(null)}
        onDeleted={fetchTasks}
      />
      <SubmitResultModal
        task={submittingTask}
        onClose={() => setSubmittingTask(null)}
        onSubmitted={fetchTasks}
      />
      <ReviewTaskModal
        task={reviewingTask}
        onClose={() => setReviewingTask(null)}
        onReviewed={fetchTasks}
      />
    </div>
  );
}
