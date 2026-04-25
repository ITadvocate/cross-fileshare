import {
  AlertTriangle,
  ArrowRightLeft,
  Plus,
  CheckCircle2,
  ChevronRight,
  Copy,
  Clipboard,
  Clock,
  Download,
  File,
  Folder,
  FolderPlus,
  HardDrive,
  Loader2,
  Lock,
  MessageCircle,
  MoreHorizontal,
  MoveRight,
  Palette,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldCheck,
  KeyRound,
  Check,
  LogOut,
  UserPlus,
  Trash2,
  Upload,
  XCircle,
  Send
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, FormEvent, PointerEvent as ReactPointerEvent } from "react";
import type {
  AuthStatus,
  EnvironmentSummary,
  FileItem,
  FileListResponse,
  SecureSessionFilesResponse,
  SecureSessionPermission,
  SessionChatMessage,
  SecureTransferSession,
  TransferJob,
  TransferMode
} from "./types";

const API = "";

const THEMES: { id: string; label: string; description: string }[] = [
  { id: "default", label: "Modern", description: "Emerald gradient" },
  { id: "dark", label: "Midnight", description: "Dark slate & glow" },
  { id: "glass", label: "Glass", description: "Frosted translucency" },
  { id: "minimal", label: "Minimal", description: "Flat & monochrome" },
  { id: "bento", label: "Bento", description: "Bold rounded tiles" },
  { id: "indigo", label: "Sunset", description: "Indigo & violet" },
  { id: "ocean", label: "Ocean", description: "Teal & cyan" },
  { id: "paper", label: "Paper", description: "Warm stone" },
  { id: "terminal", label: "Terminal", description: "Mono neon" }
];

function FancyClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  const dayLabel = now.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
  const ariaLabel = `Current time ${hours}:${minutes}:${seconds}, ${dayLabel}`;

  return (
    <div className="fancy-clock" role="timer" aria-label={ariaLabel}>
      <span className="clock-icon" aria-hidden="true">
        <Clock size={14} />
      </span>
      <span className="clock-stack">
        <span className="clock-day">{dayLabel}</span>
        <span className="clock-time">
          <span className="clock-digits">{hours}</span>
          <span className="clock-colon">:</span>
          <span className="clock-digits">{minutes}</span>
          <span className="clock-colon">:</span>
          <span className="clock-digits clock-seconds">{seconds}</span>
        </span>
      </span>
    </div>
  );
}

function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="skeleton-list" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => {
        const widthClass = index % 3 === 0 ? "skeleton-row-wide" : index % 3 === 1 ? "skeleton-row-mid" : "skeleton-row-narrow";
        return <div key={index} className={`skeleton-row ${widthClass}`} />;
      })}
    </div>
  );
}

function CodeReveal({
  code,
  inputRef
}: {
  code: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <span className="code-digits" key={code} aria-label={`Sharing code ${code}`}>
      {code.split("").map((character, index) => {
        const isSeparator = !/[A-Za-z0-9]/.test(character);
        return (
          <span
            key={`${index}-${character}`}
            className={`code-digit ${isSeparator ? "code-digit-sep" : ""}`}
            style={{ animationDelay: `${index * 70}ms` }}
            aria-hidden="true"
          >
            {character}
          </span>
        );
      })}
      <input
        ref={inputRef}
        className="code-reveal-input"
        value={code}
        readOnly
        tabIndex={-1}
        aria-hidden="true"
        onFocus={(event) => event.currentTarget.select()}
      />
    </span>
  );
}

function ConfettiLayer({ bursts }: { bursts: number[] }) {
  if (bursts.length === 0) return null;
  return (
    <div className="confetti-layer" aria-hidden="true">
      {bursts.map((seed) => (
        <div className="confetti-burst" key={seed}>
          {Array.from({ length: 28 }).map((_, index) => {
            const angle = (index / 28) * Math.PI * 2 + (seed % 7) * 0.05;
            const distance = 140 + ((seed + index * 13) % 90);
            const tx = Math.cos(angle) * distance;
            const ty = Math.sin(angle) * distance - 30;
            const rot = ((seed + index * 41) % 360) - 180;
            const delay = (index % 6) * 18;
            return (
              <span
                key={index}
                className="confetti-piece"
                style={{
                  ["--tx" as string]: `${tx.toFixed(0)}px`,
                  ["--ty" as string]: `${ty.toFixed(0)}px`,
                  ["--rot" as string]: `${rot}deg`,
                  animationDelay: `${delay}ms`
                } as CSSProperties}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

function joinRemotePath(base: string, name: string) {
  const cleanBase = base === "/" ? "" : base.replace(/\/+$/, "");
  return `${cleanBase}/${name}` || "/";
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function formatSize(size: number) {
  if (size === 0) return "-";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = size;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatTimeLeft(expiresAt: string) {
  const totalSeconds = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${url}`, {
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    ...init
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({ error: response.statusText }))) as {
      error?: string;
    };
    if (response.status === 401 && !url.startsWith("/api/auth/")) {
      window.dispatchEvent(new CustomEvent("bridgeshare-auth-expired"));
    }
    throw new Error(body.error || response.statusText);
  }

  return (await response.json()) as T;
}

interface PaneState {
  envId: string;
  path: string;
  selectedPaths: string[];
}

type PaneSide = "source" | "destination";

interface ContextMenuState {
  side: PaneSide | "session";
  item: FileItem | null;
  items: FileItem[];
  x: number;
  y: number;
}

interface FilePaneProps {
  label: string;
  environments: EnvironmentSummary[];
  state: PaneState;
  list?: FileListResponse;
  searchTerm: string;
  loading: boolean;
  error: string | null;
  onChangeEnv: (envId: string) => void;
  onOpenPath: (path: string) => void;
  onSelect: (item: FileItem, additive?: boolean) => void;
  onRefresh: () => void;
  onContextMenu: (item: FileItem | null, x: number, y: number) => void;
}

function StageBadge({ stage }: { stage: EnvironmentSummary["stage"] }) {
  return <span className={`stage stage-${stage}`}>{stage.toUpperCase()}</span>;
}

function FilePane({
  label,
  environments,
  state,
  list,
  searchTerm,
  loading,
  error,
  onChangeEnv,
  onOpenPath,
  onSelect,
  onRefresh,
  onContextMenu
}: FilePaneProps) {
  const selectedEnv = environments.find((env) => env.id === state.envId);
  const parts = state.path.split("/").filter(Boolean);
  const visibleItems = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return list?.items ?? [];
    return (list?.items ?? []).filter((item) => item.name.toLowerCase().includes(term));
  }, [list?.items, searchTerm]);

  return (
    <section className="file-pane" aria-label={`${label} pane`}>
      <div className="pane-head">
        <div>
          <div className="pane-label">{label}</div>
          <select value={state.envId} onChange={(event) => onChangeEnv(event.target.value)}>
            {environments.map((env) => (
              <option key={env.id} value={env.id}>
                {env.name}
              </option>
            ))}
          </select>
          {state.selectedPaths.length > 0 && <div className="selected-count">{state.selectedPaths.length} selected</div>}
        </div>
        <button className="icon-button" title="Refresh" onClick={onRefresh}>
          <RefreshCw size={18} />
        </button>
      </div>

      {selectedEnv && (
        <div className="env-strip">
          <span className="env-icon">{selectedEnv.type === "local" ? <HardDrive size={16} /> : <Server size={16} />}</span>
          <span>{selectedEnv.description}</span>
          <StageBadge stage={selectedEnv.stage} />
        </div>
      )}

      <div className="breadcrumb">
        <button onClick={() => onOpenPath("/")}>Root</button>
        {parts.map((part, index) => {
          const path = `/${parts.slice(0, index + 1).join("/")}`;
          return (
            <span key={path} className="crumb">
              <ChevronRight size={14} />
              <button onClick={() => onOpenPath(path)}>{part}</button>
            </span>
          );
        })}
      </div>

      <div
        className="file-table"
        onContextMenu={(event) => {
          event.preventDefault();
          onContextMenu(null, event.clientX, event.clientY);
        }}
      >
        <div className="table-row table-header">
          <span />
          <span>Name</span>
          <span>Size</span>
          <span>Modified</span>
        </div>

        {loading && <SkeletonRows rows={6} />}

        {!loading && error && (
          <div className="pane-state error-state">
            <XCircle size={24} />
            <span>{error}</span>
          </div>
        )}

        {!loading &&
          !error &&
          list?.parentPath && (
            <button className="table-row file-row parent-row" onClick={() => onOpenPath(list.parentPath!)}>
              <span />
              <span className="file-name">
                <Folder size={18} />
                ..
              </span>
              <span>-</span>
              <span>-</span>
            </button>
          )}

        {!loading &&
          !error &&
          visibleItems.map((item) => {
            const selected = state.selectedPaths.includes(item.path);
            return (
              <div
                key={item.path}
                role="button"
                tabIndex={0}
                draggable
                className={`table-row file-row ${selected ? "selected" : ""}`}
                onClick={(event) => onSelect(item, event.metaKey || event.ctrlKey)}
                onDoubleClick={() => item.type === "directory" && onOpenPath(item.path)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    if (item.type === "directory") onOpenPath(item.path);
                    else onSelect(item);
                  }
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  if (!selected) onSelect(item);
                  onContextMenu(item, event.clientX, event.clientY);
                }}
                onDragStart={(event) => {
                  if (!selected) onSelect(item);
                  event.dataTransfer.effectAllowed = "copy";
                  event.dataTransfer.setData("text/plain", item.path);
                  const ghost = document.createElement("div");
                  ghost.className = "drag-ghost";
                  const fileSvg =
                    "<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'/><polyline points='14 2 14 8 20 8'/></svg>";
                  const count = state.selectedPaths.length > 1 ? state.selectedPaths.length : 1;
                  ghost.innerHTML = `${fileSvg}<span>${count > 1 ? `${count} items` : item.name}</span>`;
                  document.body.appendChild(ghost);
                  event.dataTransfer.setDragImage(ghost, 18, 18);
                  window.setTimeout(() => {
                    if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
                  }, 0);
                }}
              >
                <label className="row-select" onClick={(event) => event.stopPropagation()}>
                  <input type="checkbox" checked={selected} onChange={() => onSelect(item, true)} />
                </label>
                <span className="file-name">
                  {item.type === "directory" ? <Folder size={18} /> : <File size={18} />}
                  {item.name}
                </span>
                <span>{item.type === "directory" ? "-" : formatSize(item.size)}</span>
                <span>{new Date(item.modifiedAt).toLocaleString()}</span>
              </div>
            );
          })}
      </div>
    </section>
  );
}

function SessionFilesPane({
  files,
  selectedPath,
  loading,
  error,
  onSelect,
  onRefresh,
  onDownload,
  onContextMenu
}: {
  files?: SecureSessionFilesResponse;
  selectedPath: string | null;
  loading: boolean;
  error: string | null;
  onSelect: (item: FileItem) => void;
  onRefresh: () => void;
  onDownload: (item?: FileItem) => void;
  onContextMenu: (item: FileItem, x: number, y: number) => void;
}) {
  return (
    <section className="file-pane session-file-pane" aria-label="Session files">
      <div className="pane-head">
        <div>
          <div className="pane-label">Session Files</div>
          <strong>{files?.session.ownerName || "Connected folder"}</strong>
        </div>
        <button className="icon-button" title="Refresh" onClick={onRefresh}>
          <RefreshCw size={18} />
        </button>
      </div>

      <div className="env-strip">
        <span className="env-icon"><ArrowRightLeft size={16} /></span>
        <span>{files?.path || "Waiting for files"}</span>
        <StageBadge stage="team" />
      </div>

      <div className="session-pane-actions">
        <button onClick={() => onDownload()} disabled={!selectedPath}>
          <Download size={16} />
          Download
        </button>
      </div>

      <div className="file-table">
        <div className="table-row table-header session-table-row">
          <span>Name</span>
          <span>Size</span>
          <span>Modified</span>
        </div>

        {loading && <SkeletonRows rows={4} />}

        {!loading && error && (
          <div className="pane-state error-state">
            <XCircle size={24} />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && files?.items.length === 0 && (
          <div className="pane-state">
            <ArrowRightLeft size={24} />
            <span>No files in this session</span>
          </div>
        )}

        {!loading &&
          !error &&
          files?.items.map((item) => {
            const selected = selectedPath === item.path;
            return (
              <button
                key={item.path}
                className={`table-row file-row session-table-row ${selected ? "selected" : ""}`}
                onClick={() => onSelect(item)}
                onDoubleClick={() => item.type === "file" && onDownload(item)}
                onContextMenu={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onSelect(item);
                  onContextMenu(item, event.clientX, event.clientY);
                }}
              >
                <span className="file-name">
                  {item.type === "directory" ? <Folder size={18} /> : <File size={18} />}
                  {item.name}
                </span>
                <span>{item.type === "directory" ? "-" : formatSize(item.size)}</span>
                <span>{new Date(item.modifiedAt).toLocaleString()}</span>
              </button>
            );
          })}
      </div>
    </section>
  );
}

function SessionChatPanel({
  messages,
  value,
  loading,
  sending,
  error,
  onChange,
  onSubmit
}: {
  messages: SessionChatMessage[];
  value: string;
  loading: boolean;
  sending: boolean;
  error: string | null;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="session-chat" aria-label="Session chat">
      <div className="session-chat-head">
        <div>
          <strong>Chat</strong>
          <span>{loading ? "Loading messages" : `${messages.length} messages`}</span>
        </div>
        <MessageCircle size={17} />
      </div>

      <div className="session-chat-list">
        {messages.length === 0 && !loading && (
          <div className="session-chat-empty">
            <MessageCircle size={22} />
            <span>No messages yet</span>
          </div>
        )}
        {messages.map((message) => (
          <div className={`chat-message ${message.mine ? "mine" : ""}`} key={message.id}>
            <div className="chat-meta">
              <strong>{message.mine ? "You" : message.senderName}</strong>
              <span>{new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
            <p>{message.text}</p>
          </div>
        ))}
      </div>

      {error && <div className="session-chat-error">{error}</div>}

      <form className="session-chat-form" onSubmit={onSubmit}>
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Type a message"
          maxLength={1000}
          disabled={sending}
        />
        <button type="submit" disabled={sending || !value.trim()}>
          {sending ? <Loader2 className="spin" size={15} /> : <Send size={15} />}
          Send
        </button>
      </form>
    </section>
  );
}

function TransferQueue({
  jobs,
  onClear
}: {
  jobs: TransferJob[];
  onClear?: (scope: "completed" | "all") => void | Promise<void>;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: MouseEvent) => {
      if (!menuRef.current) return;
      if (!menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const finishedCount = jobs.filter(
    (job) => job.status === "completed" || job.status === "failed"
  ).length;
  const clearableCount = jobs.filter((job) => job.status !== "running").length;

  const runClear = async (scope: "completed" | "all") => {
    setMenuOpen(false);
    if (onClear) await onClear(scope);
  };

  return (
    <section className="queue" aria-label="Transfer queue">
      <div className="queue-head">
        <div>
          <h2>Transfers</h2>
          <span>{jobs.length} jobs</span>
        </div>
        <div className="queue-menu-wrap" ref={menuRef}>
          <button
            type="button"
            className="icon-button"
            title="Transfer options"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MoreHorizontal size={18} />
          </button>
          {menuOpen && (
            <div className="queue-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                className="queue-menu-item"
                disabled={finishedCount === 0}
                onClick={() => runClear("completed")}
              >
                <Trash2 size={14} />
                Clear completed
                {finishedCount > 0 && <span className="queue-menu-count">{finishedCount}</span>}
              </button>
              <button
                type="button"
                role="menuitem"
                className="queue-menu-item danger"
                disabled={clearableCount === 0}
                onClick={() => runClear("all")}
              >
                <XCircle size={14} />
                Clear all history
              </button>
              <div className="queue-menu-hint">Active transfers are kept.</div>
            </div>
          )}
        </div>
      </div>

      <div className="queue-list">
        {jobs.length === 0 && (
          <div className="empty-queue">
            <ArrowRightLeft size={32} />
            <strong>Nothing in flight</strong>
            <span>Transfers will show up here once you start sending or receiving.</span>
          </div>
        )}

        {jobs.map((job) => (
          <div className="job" key={job.id}>
            <div className="job-icon">
              {job.status === "completed" && <CheckCircle2 size={20} />}
              {job.status === "failed" && <XCircle size={20} />}
              {job.status === "running" && <Loader2 className="spin" size={20} />}
              {job.status === "queued" && <ArrowRightLeft size={20} />}
            </div>
            <div className="job-main">
              <div className="job-title">
                <strong>{job.fileName}</strong>
                <span>{job.mode.toUpperCase()}</span>
              </div>
              <div className="job-route">
                {job.sourceEnvName} &rarr; {job.destinationEnvName}
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${job.progress}%` }} />
              </div>
              <div className="job-message">{job.message}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function SecureTransferPanel({
  environments,
  defaultEnvId,
  defaultPath,
  sessions,
  onRefresh,
  onNotice
}: {
  environments: EnvironmentSummary[];
  defaultEnvId: string;
  defaultPath: string;
  sessions: SecureTransferSession[];
  onRefresh: () => Promise<void>;
  onNotice: (message: string | null) => void;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState({
    envId: defaultEnvId,
    path: defaultPath,
    permission: "both",
    expiresMinutes: "30"
  });
  const uploadRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    setForm((current) => ({
      ...current,
      envId: environments.some((env) => env.id === current.envId) ? current.envId : defaultEnvId,
      path: current.path || defaultPath
    }));
  }, [defaultEnvId, defaultPath, environments]);

  const ownerSessions = sessions.filter((session) => session.role === "owner" && session.active);
  const guestSessions = sessions.filter((session) => session.role === "guest" && session.active);

  async function createCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create-code");
    onNotice(null);
    try {
      const created = await requestJson<SecureTransferSession>("/api/secure-sessions", {
        method: "POST",
        body: JSON.stringify({
          envId: form.envId,
          path: form.path,
          permission: form.permission,
          expiresMinutes: Number(form.expiresMinutes || 30)
        })
      });
      setCreatedCode(created.code || null);
      setCreateOpen(false);
      await onRefresh();
    } catch (error) {
      onNotice(error instanceof Error ? error.message : "Unable to create transfer code");
    } finally {
      setBusy(null);
    }
  }

  async function joinSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("join-code");
    onNotice(null);
    try {
      await requestJson<SecureTransferSession>("/api/secure-sessions/join", {
        method: "POST",
        body: JSON.stringify({ code: joinCode })
      });
      setJoinCode("");
      setJoinOpen(false);
      await onRefresh();
    } catch (error) {
      onNotice(error instanceof Error ? error.message : "Unable to join transfer code");
    } finally {
      setBusy(null);
    }
  }

  async function decide(sessionId: string, requestId: string, decision: "approve" | "reject") {
    setBusy(`${decision}-${requestId}`);
    try {
      await requestJson(`/api/secure-sessions/${sessionId}/requests/${requestId}/${decision}`, { method: "POST" });
      await onRefresh();
    } catch (error) {
      onNotice(error instanceof Error ? error.message : `Unable to ${decision} request`);
    } finally {
      setBusy(null);
    }
  }

  async function revoke(sessionId: string) {
    setBusy(`revoke-${sessionId}`);
    try {
      await requestJson(`/api/secure-sessions/${sessionId}/revoke`, { method: "POST" });
      await onRefresh();
    } catch (error) {
      onNotice(error instanceof Error ? error.message : "Unable to revoke transfer code");
    } finally {
      setBusy(null);
    }
  }

  async function uploadToSession(sessionId: string, file?: globalThis.File) {
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    setBusy(`upload-secure-${sessionId}`);
    try {
      const response = await fetch(`/api/secure-sessions/${sessionId}/upload`, {
        method: "POST",
        credentials: "include",
        body: formData
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({ error: response.statusText }))) as { error?: string };
        throw new Error(body.error || response.statusText);
      }
      await onRefresh();
    } catch (error) {
      onNotice(error instanceof Error ? error.message : "Secure upload failed");
    } finally {
      setBusy(null);
      if (uploadRefs.current[sessionId]) uploadRefs.current[sessionId]!.value = "";
    }
  }

  async function downloadFirstFile(sessionId: string) {
    setBusy(`download-secure-${sessionId}`);
    try {
      const data = await requestJson<SecureSessionFilesResponse>(`/api/secure-sessions/${sessionId}/files`);
      const file = data.items.find((item) => item.type === "file");
      if (!file) throw new Error("No downloadable files in this folder");
      window.open(`/api/secure-sessions/${sessionId}/download?path=${encodeURIComponent(file.path)}`, "_blank", "noopener,noreferrer");
    } catch (error) {
      onNotice(error instanceof Error ? error.message : "Secure download failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="secure-panel">
      <div className="secure-head">
        <div>
          <h2>Secure Codes</h2>
          <span>Share short-lived transfer access with approval.</span>
        </div>
        <div className="secure-actions">
          <button onClick={() => setCreateOpen(true)}>
            <KeyRound size={17} />
            Create Code
          </button>
          <button onClick={() => setJoinOpen(true)}>
            <ArrowRightLeft size={17} />
            Join Code
          </button>
        </div>
      </div>

      {createdCode && (
        <div className="code-banner">
          <span>Share code</span>
          <strong>{createdCode}</strong>
          <button onClick={() => setCreatedCode(null)}>Hide</button>
        </div>
      )}

      <div className="secure-grid">
        <div>
          <h3>Hosting</h3>
          {ownerSessions.length === 0 && <p>No active codes.</p>}
          {ownerSessions.map((session) => (
            <div className="secure-card" key={session.id}>
              <div>
                <strong>{session.envName}</strong>
                <span>{session.path} · {session.permission}</span>
              </div>
              {(session.requests || []).filter((request) => request.status === "pending").map((request) => (
                <div className="request-row" key={request.id}>
                  <span>{request.requesterName}</span>
                  <button onClick={() => decide(session.id, request.id, "approve")} disabled={!!busy}>
                    <Check size={15} />
                  </button>
                  <button onClick={() => decide(session.id, request.id, "reject")} disabled={!!busy}>
                    <XCircle size={15} />
                  </button>
                </div>
              ))}
              <button className="text-danger" onClick={() => revoke(session.id)} disabled={!!busy}>Revoke</button>
            </div>
          ))}
        </div>

        <div>
          <h3>Joined</h3>
          {guestSessions.length === 0 && <p>No joined sessions.</p>}
          {guestSessions.map((session) => (
            <div className="secure-card" key={session.id}>
              <div>
                <strong>{session.ownerName}</strong>
                <span>{session.requestStatus} · {session.permission}</span>
              </div>
              {session.requestStatus === "approved" && (
                <div className="request-row">
                  {(session.permission === "upload" || session.permission === "both") && (
                    <>
                      <button onClick={() => uploadRefs.current[session.id]?.click()} disabled={!!busy}>
                        <Upload size={15} />
                        Upload
                      </button>
                      <input
                        ref={(element) => {
                          uploadRefs.current[session.id] = element;
                        }}
                        className="hidden-file-input"
                        type="file"
                        onChange={(event) => uploadToSession(session.id, event.target.files?.[0])}
                      />
                    </>
                  )}
                  {(session.permission === "download" || session.permission === "both") && (
                    <button onClick={() => downloadFirstFile(session.id)} disabled={!!busy}>
                      <Download size={15} />
                      Download
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {createOpen && (
        <div className="modal-backdrop" role="presentation">
          <form className="connection-modal" onSubmit={createCode}>
            <div className="modal-head">
              <div>
                <h2>Create Code</h2>
                <span>Choose the folder and permission.</span>
              </div>
              <button type="button" className="icon-button" title="Close" onClick={() => setCreateOpen(false)}>
                <XCircle size={18} />
              </button>
            </div>
            <label>
              Folder
              <select value={form.envId} onChange={(event) => setForm((current) => ({ ...current, envId: event.target.value }))}>
                {environments.map((env) => <option key={env.id} value={env.id}>{env.name}</option>)}
              </select>
            </label>
            <label>
              Path
              <input value={form.path} onChange={(event) => setForm((current) => ({ ...current, path: event.target.value }))} />
            </label>
            <div className="form-grid">
              <label>
                Permission
                <select
                  value={form.permission}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, permission: event.target.value as SecureSessionPermission }))
                  }
                >
                  <option value="upload">Upload only</option>
                  <option value="download">Download only</option>
                  <option value="both">Upload and download</option>
                </select>
              </label>
              <label>
                Minutes
                <input inputMode="numeric" value={form.expiresMinutes} onChange={(event) => setForm((current) => ({ ...current, expiresMinutes: event.target.value }))} />
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" onClick={() => setCreateOpen(false)}>Cancel</button>
              <button type="submit" disabled={!!busy}>{busy === "create-code" ? <Loader2 className="spin" size={18} /> : <KeyRound size={18} />} Create</button>
            </div>
          </form>
        </div>
      )}

      {joinOpen && (
        <div className="modal-backdrop" role="presentation">
          <form className="connection-modal" onSubmit={joinSession}>
            <div className="modal-head">
              <div>
                <h2>Join Code</h2>
                <span>The owner must approve your request.</span>
              </div>
              <button type="button" className="icon-button" title="Close" onClick={() => setJoinOpen(false)}>
                <XCircle size={18} />
              </button>
            </div>
            <label>
              Transfer code
              <input value={joinCode} onChange={(event) => setJoinCode(event.target.value)} placeholder="123-456" required />
            </label>
            <div className="modal-actions">
              <button type="button" onClick={() => setJoinOpen(false)}>Cancel</button>
              <button type="submit" disabled={!!busy}>{busy === "join-code" ? <Loader2 className="spin" size={18} /> : <ArrowRightLeft size={18} />} Request</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

function AuthScreen({
  setupRequired,
  onAuthenticated
}: {
  setupRequired: boolean;
  onAuthenticated: (code?: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<"home" | "send" | "receive" | "code" | "signin">(setupRequired ? "signin" : "home");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestCode, setGuestCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "send" || mode === "receive") {
        const data = await requestJson<{ session: SecureTransferSession }>("/api/auth/start-session", {
          method: "POST",
          body: JSON.stringify({ name: guestName, intent: mode })
        });
        await onAuthenticated(data.session.code);
      } else if (mode === "code") {
        await requestJson("/api/auth/guest-code", {
          method: "POST",
          body: JSON.stringify({ name: guestName, code: guestCode })
        });
      } else {
        await requestJson(setupRequired ? "/api/auth/setup" : "/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ username, password })
        });
        await onAuthenticated();
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <form className="auth-panel" onSubmit={submit}>
        <div className="brand auth-brand">
          <div className="brand-mark">
            <ArrowRightLeft size={23} />
          </div>
          <div>
            <strong>BridgeShare</strong>
            <span>Private File Sharing</span>
          </div>
        </div>

        <div>
          <h1>
            {mode === "home"
              ? "Start Transfer"
              : mode === "send"
                ? "Send Files"
                : mode === "receive"
                  ? "Receive Files"
                  : mode === "code"
                    ? "Join Transfer"
                    : setupRequired
                      ? "Create Admin"
                      : "Admin Sign In"}
          </h1>
          <p>
            {mode === "home"
              ? "Choose how you want to start."
              : mode === "send"
                ? "Create a code so another person can connect and receive files."
                : mode === "receive"
                  ? "Create a code so another person can connect and send files."
                  : mode === "code"
                    ? "Enter a shared code to join a transfer."
                    : setupRequired
              ? "Set the first administrator for this deployment."
                : "Owners and admins can sign in here."}
          </p>
        </div>

        {error && (
          <div className="modal-error">
            <AlertTriangle size={17} />
            {error}
          </div>
        )}

        {mode === "home" ? (
          <div className="auth-choice-grid">
            <button type="button" onClick={() => setMode("send")}>
              <Upload size={22} />
              <strong>Send files</strong>
              <span>Start a session and share a code.</span>
            </button>
            <button type="button" onClick={() => setMode("receive")}>
              <Download size={22} />
              <strong>Receive files</strong>
              <span>Let someone upload files to you.</span>
            </button>
            <button type="button" onClick={() => setMode("code")}>
              <KeyRound size={22} />
              <strong>Join with code</strong>
              <span>Connect to another person.</span>
            </button>
          </div>
        ) : mode === "code" || mode === "send" || mode === "receive" ? (
          <>
            <label>
              Your name
              <input value={guestName} onChange={(event) => setGuestName(event.target.value)} autoComplete="name" required />
            </label>

            {mode === "code" && (
              <label>
                Sharing code
                <input value={guestCode} onChange={(event) => setGuestCode(event.target.value)} placeholder="123-456" required />
              </label>
            )}
          </>
        ) : (
          <>
            <label>
              Username
              <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required />
            </label>

            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={setupRequired ? "new-password" : "current-password"}
                minLength={setupRequired ? 8 : undefined}
                required
              />
            </label>
          </>
        )}

        {mode !== "home" && (
          <button className="auth-submit" disabled={busy}>
            {busy ? <Loader2 className="spin" size={18} /> : <ShieldCheck size={18} />}
            {mode === "send"
              ? "Create Send Code"
              : mode === "receive"
                ? "Create Receive Code"
                : mode === "code"
                  ? "Join Transfer"
                  : setupRequired
                    ? "Create Account"
                    : "Sign In"}
          </button>
        )}

        {mode !== "home" && (
          <button
            className="auth-switch"
            type="button"
            onClick={() => {
              setError(null);
              setMode("home");
            }}
          >
            Back
          </button>
        )}

        {mode === "home" && (
          <button className="auth-admin-link" type="button" onClick={() => setMode("signin")}>
            {setupRequired ? "Create admin account" : "Admin sign in"}
          </button>
        )}
      </form>
    </div>
  );
}

export function App() {
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [environments, setEnvironments] = useState<EnvironmentSummary[]>([]);
  const [source, setSource] = useState<PaneState>({
    envId: "workspace-files",
    path: "/",
    selectedPaths: []
  });
  const [destination, setDestination] = useState<PaneState>({
    envId: "shared-files",
    path: "/",
    selectedPaths: []
  });
  const [sourceList, setSourceList] = useState<FileListResponse>();
  const [destinationList, setDestinationList] = useState<FileListResponse>();
  const [sourceLoading, setSourceLoading] = useState(false);
  const [destinationLoading, setDestinationLoading] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [destinationError, setDestinationError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<TransferJob[]>([]);
  const [secureSessions, setSecureSessions] = useState<SecureTransferSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeSessionFiles, setActiveSessionFiles] = useState<SecureSessionFilesResponse>();
  const [activeSessionLoading, setActiveSessionLoading] = useState(false);
  const [activeSessionError, setActiveSessionError] = useState<string | null>(null);
  const [selectedSessionFilePath, setSelectedSessionFilePath] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<SessionChatMessage[]>([]);
  const [chatText, setChatText] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatToast, setChatToast] = useState<SessionChatMessage | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [quickCode, setQuickCode] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);
  const [quickJoinCode, setQuickJoinCode] = useState("");
  const [quickBusy, setQuickBusy] = useState<string | null>(null);
  const [tipDismissed, setTipDismissed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("bridgeshare-tip-dismissed") === "1";
  });
  const dismissTip = () => {
    setTipDismissed(true);
    try {
      window.localStorage.setItem("bridgeshare-tip-dismissed", "1");
    } catch {
      /* ignore */
    }
  };
  const [searchTerm, setSearchTerm] = useState("");
  const [paneSplit, setPaneSplit] = useState(50);
  const [transferHeight, setTransferHeight] = useState(250);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [connectionSaving, setConnectionSaving] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [userOpen, setUserOpen] = useState(false);
  const [userSaving, setUserSaving] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);
  const [theme, setTheme] = useState<string>(() => {
    if (typeof window === "undefined") return "default";
    try {
      return window.localStorage.getItem("bridgeshare-theme") || "default";
    } catch {
      return "default";
    }
  });
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [connectionForm, setConnectionForm] = useState({
    name: "",
    type: "sftp",
    stage: "client",
    host: "",
    port: "22",
    username: "",
    password: ""
  });
  const [userForm, setUserForm] = useState({
    username: "",
    password: "",
    role: "user"
  });
  const sourceUploadRef = useRef<HTMLInputElement>(null);
  const destinationUploadRef = useRef<HTMLInputElement>(null);
  const quickSendRef = useRef<HTMLInputElement>(null);
  const quickSessionUploadRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const activeSessionUploadRef = useRef<HTMLInputElement>(null);
  const quickCodeInputRef = useRef<HTMLInputElement>(null);
  const seenChatIdsRef = useRef<Set<string>>(new Set());
  const chatReadyRef = useRef(false);
  const seenCompletedJobsRef = useRef<Set<string>>(new Set());
  const jobsReadyRef = useRef(false);
  const [confettiBursts, setConfettiBursts] = useState<number[]>([]);

  const resizeVars = {
    "--pane-split": `${paneSplit}%`,
    "--transfer-height": `${transferHeight}px`
  } as CSSProperties;

  function playChatSound() {
    try {
      const AudioContextConstructor =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) return;
      const audio = new AudioContextConstructor();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(740, audio.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(520, audio.currentTime + 0.16);
      gain.gain.setValueAtTime(0.0001, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, audio.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.18);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.2);
      window.setTimeout(() => {
        audio.close().catch(() => undefined);
      }, 260);
    } catch {
      /* Some browsers block audio until the user has interacted with the page. */
    }
  }

  const loadAuth = useCallback(async () => {
    try {
      setAuth(await requestJson<AuthStatus>("/api/auth/status"));
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const loadEnvironments = useCallback(async () => {
    const data = await requestJson<EnvironmentSummary[]>("/api/environments");
    setEnvironments(data);
    if (data.length > 0) {
      setSource((current) => (data.some((env) => env.id === current.envId) ? current : { envId: data[0].id, path: "/", selectedPaths: [] }));
      setDestination((current) =>
        data.some((env) => env.id === current.envId)
          ? current
          : { envId: data[Math.min(1, data.length - 1)].id, path: "/", selectedPaths: [] }
      );
    }
  }, []);

  const loadPane = useCallback(
    async (pane: "source" | "destination", state: PaneState) => {
      const setLoading = pane === "source" ? setSourceLoading : setDestinationLoading;
      const setError = pane === "source" ? setSourceError : setDestinationError;
      const setList = pane === "source" ? setSourceList : setDestinationList;
      setLoading(true);
      setError(null);
      try {
        const data = await requestJson<FileListResponse>(
          `/api/files?envId=${encodeURIComponent(state.envId)}&path=${encodeURIComponent(state.path)}`
        );
        setList(data);
      } catch (error) {
        setError(error instanceof Error ? error.message : "Failed to load files");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const loadJobs = useCallback(async () => {
    const data = await requestJson<TransferJob[]>("/api/jobs");
    setJobs(data);
  }, []);

  const clearJobs = useCallback(
    async (scope: "completed" | "all") => {
      try {
        const result = await requestJson<{ removed: number }>(
          `/api/jobs?scope=${scope}`,
          { method: "DELETE" }
        );
        await loadJobs();
        if (result.removed > 0) {
          setNotice(
            scope === "completed"
              ? `Cleared ${result.removed} finished job${result.removed === 1 ? "" : "s"}.`
              : `Cleared ${result.removed} job${result.removed === 1 ? "" : "s"}.`
          );
        } else {
          setNotice("Nothing to clear.");
        }
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Failed to clear transfers.");
      }
    },
    [loadJobs]
  );

  const loadSecureSessions = useCallback(async () => {
    const data = await requestJson<SecureTransferSession[]>("/api/secure-sessions");
    setSecureSessions(data);
  }, []);

  const loadActiveSessionFiles = useCallback(async (sessionId: string) => {
    setActiveSessionLoading(true);
    setActiveSessionError(null);
    try {
      const data = await requestJson<SecureSessionFilesResponse>(`/api/secure-sessions/${sessionId}/files`);
      setActiveSessionFiles(data);
      setSelectedSessionFilePath((current) => (data.items.some((item) => item.path === current) ? current : null));
    } catch (error) {
      setActiveSessionError(error instanceof Error ? error.message : "Failed to load session files");
      setActiveSessionFiles(undefined);
    } finally {
      setActiveSessionLoading(false);
    }
  }, []);

  const loadActiveSessionChat = useCallback(async (sessionId: string, showLoading = false) => {
    if (showLoading) setChatLoading(true);
    setChatError(null);
    try {
      const data = await requestJson<SessionChatMessage[]>(`/api/secure-sessions/${sessionId}/messages`);
      setChatMessages(data);
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "Failed to load chat");
    } finally {
      if (showLoading) setChatLoading(false);
    }
  }, []);

  const approvedActiveSessions = useMemo(
    () =>
      secureSessions.filter(
        (session) =>
          session.active &&
          ((session.role === "guest" && session.requestStatus === "approved") ||
            (session.role === "owner" && (session.requests || []).some((request) => request.status === "approved")))
      ),
    [secureSessions]
  );

  const activeSession = useMemo(
    () => approvedActiveSessions.find((session) => session.id === activeSessionId) || approvedActiveSessions[0] || null,
    [activeSessionId, approvedActiveSessions]
  );

  useEffect(() => {
    loadAuth();
  }, [loadAuth]);

  useEffect(() => {
    const previousTheme = document.documentElement.getAttribute("data-theme");
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem("bridgeshare-theme", theme);
    } catch {
      /* ignore storage errors */
    }
    if (previousTheme && previousTheme !== theme) {
      document.documentElement.classList.add("theme-changing");
      const timeout = window.setTimeout(() => {
        document.documentElement.classList.remove("theme-changing");
      }, 360);
      return () => {
        window.clearTimeout(timeout);
        document.documentElement.classList.remove("theme-changing");
      };
    }
  }, [theme]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    const seen = seenCompletedJobsRef.current;
    const newlyCompleted = jobs.filter((job) => job.status === "completed" && !seen.has(job.id));
    jobs.forEach((job) => {
      if (job.status === "completed") seen.add(job.id);
    });
    if (!jobsReadyRef.current) {
      jobsReadyRef.current = true;
      return;
    }
    if (newlyCompleted.length === 0) return;
    const seed = Date.now();
    setConfettiBursts((current) => [...current, seed]);
    const timeout = window.setTimeout(() => {
      setConfettiBursts((current) => current.filter((value) => value !== seed));
    }, 1300);
    return () => window.clearTimeout(timeout);
  }, [jobs]);

  useEffect(() => {
    if (!themeMenuOpen) return;
    function handleClick(event: globalThis.MouseEvent) {
      const target = event.target as Element | null;
      if (!target?.closest?.(".theme-switcher")) {
        setThemeMenuOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setThemeMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [themeMenuOpen]);

  useEffect(() => {
    function handleAuthExpired() {
      setAuth({ authenticated: false, setupRequired: false, user: null });
      setEnvironments([]);
      setJobs([]);
      setSecureSessions([]);
      setActiveSessionId(null);
      setActiveSessionFiles(undefined);
      setChatMessages([]);
      setChatText("");
      setChatToast(null);
      setNotice(null);
    }

    window.addEventListener("bridgeshare-auth-expired", handleAuthExpired);
    return () => window.removeEventListener("bridgeshare-auth-expired", handleAuthExpired);
  }, []);

  useEffect(() => {
    if (!auth?.authenticated) return;
    loadEnvironments().catch((error) => setNotice(error instanceof Error ? error.message : "Failed to load environments"));
  }, [auth?.authenticated, loadEnvironments]);

  useEffect(() => {
    if (!auth?.authenticated) return;
    loadPane("source", source);
  }, [auth?.authenticated, loadPane, source.envId, source.path]);

  useEffect(() => {
    if (!auth?.authenticated) return;
    loadPane("destination", destination);
  }, [auth?.authenticated, destination.envId, destination.path, loadPane]);

  useEffect(() => {
    if (!auth?.authenticated) return;
    loadJobs();
    loadSecureSessions();
    const interval = window.setInterval(() => {
      loadJobs();
      loadSecureSessions();
    }, 1000);
    return () => window.clearInterval(interval);
  }, [auth?.authenticated, loadJobs, loadSecureSessions]);

  useEffect(() => {
    if (!approvedActiveSessions.length) {
      setActiveSessionId(null);
      setActiveSessionFiles(undefined);
      setSelectedSessionFilePath(null);
      setChatMessages([]);
      setChatText("");
      setChatToast(null);
      seenChatIdsRef.current = new Set();
      chatReadyRef.current = false;
      return;
    }
    if (!activeSessionId || !approvedActiveSessions.some((session) => session.id === activeSessionId)) {
      setActiveSessionId(approvedActiveSessions[0].id);
    }
  }, [activeSessionId, approvedActiveSessions]);

  useEffect(() => {
    if (!activeSession?.id) return;
    seenChatIdsRef.current = new Set();
    chatReadyRef.current = false;
    setChatToast(null);
    loadActiveSessionFiles(activeSession.id);
    loadActiveSessionChat(activeSession.id, true);
  }, [activeSession?.id, loadActiveSessionChat, loadActiveSessionFiles]);

  useEffect(() => {
    const previousIds = seenChatIdsRef.current;
    const incoming = chatMessages.filter((message) => !message.mine && !previousIds.has(message.id));
    seenChatIdsRef.current = new Set(chatMessages.map((message) => message.id));

    if (!chatReadyRef.current) {
      chatReadyRef.current = true;
      return;
    }

    const newest = incoming[incoming.length - 1];
    if (!newest) return;
    setChatToast(newest);
    playChatSound();
    const timeout = window.setTimeout(() => {
      setChatToast((current) => (current?.id === newest.id ? null : current));
    }, 4500);
    return () => window.clearTimeout(timeout);
  }, [chatMessages]);

  useEffect(() => {
    if (!activeSession?.id) return;
    const interval = window.setInterval(() => {
      loadActiveSessionFiles(activeSession.id);
      loadActiveSessionChat(activeSession.id);
    }, 3000);
    return () => window.clearInterval(interval);
  }, [activeSession?.id, loadActiveSessionChat, loadActiveSessionFiles]);

  useEffect(() => {
    function closeContextMenu() {
      setContextMenu(null);
    }

    window.addEventListener("click", closeContextMenu);
    window.addEventListener("keydown", closeContextMenu);
    return () => {
      window.removeEventListener("click", closeContextMenu);
      window.removeEventListener("keydown", closeContextMenu);
    };
  }, []);

  const selectedSources = useMemo(
    () => (sourceList?.items ?? []).filter((item) => source.selectedPaths.includes(item.path)),
    [source.selectedPaths, sourceList?.items]
  );

  const selectedDestinations = useMemo(
    () => (destinationList?.items ?? []).filter((item) => destination.selectedPaths.includes(item.path)),
    [destination.selectedPaths, destinationList?.items]
  );

  async function refreshAll() {
    await Promise.all([
      loadPane("source", source),
      loadPane("destination", destination),
      loadJobs(),
      loadSecureSessions(),
      activeSession?.id ? loadActiveSessionFiles(activeSession.id) : Promise.resolve(),
      activeSession?.id ? loadActiveSessionChat(activeSession.id) : Promise.resolve()
    ]);
  }

  function selectFileItem(side: PaneSide, item: FileItem, additive = false) {
    const update = (current: PaneState) => {
      const alreadySelected = current.selectedPaths.includes(item.path);
      if (!additive) return { ...current, selectedPaths: [item.path] };
      return {
        ...current,
        selectedPaths: alreadySelected
          ? current.selectedPaths.filter((path) => path !== item.path)
          : [...current.selectedPaths, item.path]
      };
    };

    if (side === "source") setSource(update);
    else setDestination(update);
  }

  function openFileContextMenu(side: PaneSide, item: FileItem | null, x: number, y: number) {
    const selectedItems = side === "source" ? selectedSources : selectedDestinations;
    const items = item ? (selectedItems.some((selected) => selected.path === item.path) ? selectedItems : [item]) : [];
    setContextMenu({ side, item, items, x, y });
  }

  function openSessionContextMenu(item: FileItem, x: number, y: number) {
    setContextMenu({ side: "session", item, items: [item], x, y });
  }

  function beginPaneResize(event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    const container = event.currentTarget.parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    document.body.classList.add("is-resizing");

    const handleMove = (moveEvent: globalThis.PointerEvent) => {
      const nextSplit = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      setPaneSplit(clampNumber(nextSplit, 25, 75));
    };

    const stopResize = () => {
      document.body.classList.remove("is-resizing");
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
  }

  function beginTransferResize(event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    const container = event.currentTarget.parentElement;
    if (!container) return;
    document.body.classList.add("is-resizing");

    const handleMove = (moveEvent: globalThis.PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nextHeight = rect.bottom - moveEvent.clientY;
      setTransferHeight(clampNumber(nextHeight, 150, 520));
    };

    const stopResize = () => {
      document.body.classList.remove("is-resizing");
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
  }

  function runContextAction(action: "open" | "copy" | "move" | "download" | "delete" | "new-folder" | "upload" | "refresh") {
    const menu = contextMenu;
    if (!menu) return;
    setContextMenu(null);

    if (action === "open" && menu.item?.type === "directory") {
      if (menu.side === "session") return;
      if (menu.side === "source") setSource((current) => ({ ...current, path: menu.item!.path, selectedPaths: [] }));
      else setDestination((current) => ({ ...current, path: menu.item!.path, selectedPaths: [] }));
      return;
    }
    if (action === "copy") {
      if (menu.side === "session") return;
      if (!showAdvanced && activeSession && menu.side === "source") {
        sendSelectedToActiveSession(menu.items);
        return;
      }
      transfer("copy", menu.side === "source" ? "left-to-right" : "right-to-left", menu.items);
      return;
    }
    if (action === "move") {
      if (menu.side === "session") return;
      transfer("move", menu.side === "source" ? "left-to-right" : "right-to-left", menu.items);
      return;
    }
    if (action === "download") {
      if (menu.side === "session") {
        if (menu.item) downloadSessionFile(menu.item);
        return;
      }
      downloadSelected(menu.side, menu.items);
      return;
    }
    if (action === "delete") {
      if (menu.side === "session") return;
      deleteSelected(menu.side, menu.items);
      return;
    }
    if (action === "new-folder") {
      if (menu.side === "session") return;
      createFolder(menu.side);
      return;
    }
    if (action === "upload") {
      if (menu.side === "session") return;
      if (menu.side === "source") sourceUploadRef.current?.click();
      else destinationUploadRef.current?.click();
      return;
    }
    if (action === "refresh") {
      if (menu.side === "session") return;
      if (menu.side === "source") loadPane("source", source);
      else loadPane("destination", destination);
    }
  }

  async function transfer(mode: TransferMode, direction: "left-to-right" | "right-to-left", contextItems?: FileItem[]) {
    const fromState = direction === "left-to-right" ? source : destination;
    const toState = direction === "left-to-right" ? destination : source;
    const selectedItems = contextItems ?? (direction === "left-to-right" ? selectedSources : selectedDestinations);
    if (selectedItems.length === 0) {
      setNotice("Select a file or folder first.");
      return;
    }

    setBusyAction(`${mode}-${direction}`);
    setNotice(null);
    try {
      for (const selected of selectedItems) {
        await requestJson<TransferJob>("/api/transfer", {
          method: "POST",
          body: JSON.stringify({
            mode,
            sourceEnvId: fromState.envId,
            sourcePath: selected.path,
            destinationEnvId: toState.envId,
            destinationPath: joinRemotePath(toState.path, selected.name)
          })
        });
      }
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Transfer failed");
    } finally {
      setBusyAction(null);
    }
  }

  async function deleteSelected(side: "source" | "destination", contextItems?: FileItem[]) {
    const pane = side === "source" ? source : destination;
    const selectedItems = contextItems ?? (side === "source" ? selectedSources : selectedDestinations);
    if (selectedItems.length === 0) {
      setNotice("Select a file or folder first.");
      return;
    }

    const confirmed = window.confirm(
      `Delete ${selectedItems.length === 1 ? selectedItems[0].name : `${selectedItems.length} selected items`}? This action deletes immediately.`
    );
    if (!confirmed) return;

    setBusyAction(`delete-${side}`);
    setNotice(null);
    try {
      for (const selected of selectedItems) {
        await requestJson("/api/files", {
          method: "DELETE",
          body: JSON.stringify({ envId: pane.envId, path: selected.path })
        });
      }
      if (side === "source") {
        setSource((current) => ({ ...current, selectedPaths: [] }));
      } else {
        setDestination((current) => ({ ...current, selectedPaths: [] }));
      }
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Delete failed");
    } finally {
      setBusyAction(null);
    }
  }

  async function createFolder(side: "source" | "destination") {
    const pane = side === "source" ? source : destination;
    const name = window.prompt("Folder name");
    if (!name) return;

    setBusyAction(`folder-${side}`);
    setNotice(null);
    try {
      await requestJson("/api/files/folder", {
        method: "POST",
        body: JSON.stringify({ envId: pane.envId, path: pane.path, name })
      });
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Folder creation failed");
    } finally {
      setBusyAction(null);
    }
  }

  async function uploadBrowserFile(side: "source" | "destination", file?: globalThis.File) {
    if (!file) return;

    const pane = side === "source" ? source : destination;
    const formData = new FormData();
    formData.append("envId", pane.envId);
    formData.append("path", pane.path);
    formData.append("file", file);

    setBusyAction(`upload-${side}`);
    setNotice(null);
    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        credentials: "include",
        body: formData
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({ error: response.statusText }))) as { error?: string };
        throw new Error(body.error || response.statusText);
      }
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setBusyAction(null);
      if (side === "source" && sourceUploadRef.current) sourceUploadRef.current.value = "";
      if (side === "destination" && destinationUploadRef.current) destinationUploadRef.current.value = "";
    }
  }

  function downloadSelected(side: "source" | "destination", contextItems?: FileItem[]) {
    const pane = side === "source" ? source : destination;
    const selectedItems = contextItems ?? (side === "source" ? selectedSources : selectedDestinations);
    const files = selectedItems.filter((item) => item.type === "file");
    if (selectedItems.length === 0) {
      setNotice("Select a file first.");
      return;
    }
    if (files.length === 0) {
      setNotice("Browser download currently supports files only.");
      return;
    }

    for (const selected of files) {
      const url = `/api/download?envId=${encodeURIComponent(pane.envId)}&path=${encodeURIComponent(selected.path)}`;
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  async function addConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setConnectionSaving(true);
    setConnectionError(null);
    try {
      const created = await requestJson<EnvironmentSummary>("/api/environments", {
        method: "POST",
        body: JSON.stringify({
          name: connectionForm.name,
          type: connectionForm.type,
          stage: connectionForm.stage,
          host: connectionForm.host,
          port: Number(connectionForm.port || 22),
          username: connectionForm.username,
          password: connectionForm.password
        })
      });
      setEnvironments((current) => [...current, created]);
      setDestination({ envId: created.id, path: "/", selectedPaths: [] });
      setConnectionOpen(false);
      setConnectionForm({
        name: "",
        type: "sftp",
        stage: "client",
        host: "",
        port: "22",
        username: "",
        password: ""
      });
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : "Unable to add connection");
    } finally {
      setConnectionSaving(false);
    }
  }

  async function logout() {
    await requestJson("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setAuth({ authenticated: false, setupRequired: false, user: null });
    setEnvironments([]);
    setJobs([]);
    setSecureSessions([]);
  }

  async function addUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUserSaving(true);
    setUserError(null);
    try {
      await requestJson("/api/users", {
        method: "POST",
        body: JSON.stringify(userForm)
      });
      setUserOpen(false);
      setUserForm({ username: "", password: "", role: "user" });
    } catch (error) {
      setUserError(error instanceof Error ? error.message : "Unable to create user");
    } finally {
      setUserSaving(false);
    }
  }

  const sharedEnvId = useMemo(
    () => environments.find((env) => env.id === "shared-files")?.id || environments[0]?.id || "shared-files",
    [environments]
  );

  async function ensureShareFolder(parentPath: string, name: string) {
    try {
      await requestJson("/api/files/folder", {
        method: "POST",
        body: JSON.stringify({ envId: sharedEnvId, path: parentPath, name })
      });
    } catch {
      // Folder may already exist; the next operation will fail clearly if it is genuinely unavailable.
    }
  }

  async function createReceiveCode() {
    setQuickBusy("receive");
    setNotice(null);
    try {
      await ensureShareFolder("/", "code-shares");
      const folder = `receive-${Date.now()}`;
      await ensureShareFolder("/code-shares", folder);
      const created = await requestJson<SecureTransferSession>("/api/secure-sessions", {
        method: "POST",
        body: JSON.stringify({
          envId: sharedEnvId,
          path: `/code-shares/${folder}`,
          permission: "both",
          expiresMinutes: 30
        })
      });
      setQuickCode(created.code || null);
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to create receive code");
    } finally {
      setQuickBusy(null);
    }
  }

  async function createSendCode(file?: globalThis.File) {
    if (!file) return;
    setQuickBusy("send");
    setNotice(null);
    try {
      await ensureShareFolder("/", "code-shares");
      const folder = `send-${Date.now()}`;
      await ensureShareFolder("/code-shares", folder);

      const formData = new FormData();
      formData.append("envId", sharedEnvId);
      formData.append("path", `/code-shares/${folder}`);
      formData.append("file", file);
      const uploadResponse = await fetch("/api/upload", {
        method: "POST",
        credentials: "include",
        body: formData
      });
      if (!uploadResponse.ok) {
        const body = (await uploadResponse.json().catch(() => ({ error: uploadResponse.statusText }))) as { error?: string };
        throw new Error(body.error || uploadResponse.statusText);
      }

      const created = await requestJson<SecureTransferSession>("/api/secure-sessions", {
        method: "POST",
        body: JSON.stringify({
          envId: sharedEnvId,
          path: `/code-shares/${folder}`,
          permission: "both",
          expiresMinutes: 30
        })
      });
      setQuickCode(created.code || null);
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to create send code");
    } finally {
      setQuickBusy(null);
      if (quickSendRef.current) quickSendRef.current.value = "";
    }
  }

  async function joinQuickCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuickBusy("join");
    setNotice(null);
    try {
      await requestJson<SecureTransferSession>("/api/secure-sessions/join", {
        method: "POST",
        body: JSON.stringify({ code: quickJoinCode })
      });
      setQuickJoinCode("");
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to join code");
    } finally {
      setQuickBusy(null);
    }
  }

  async function approveQuick(sessionId: string, requestId: string) {
    setQuickBusy(`approve-${requestId}`);
    try {
      await requestJson(`/api/secure-sessions/${sessionId}/requests/${requestId}/approve`, { method: "POST" });
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to approve request");
    } finally {
      setQuickBusy(null);
    }
  }

  async function downloadQuick(sessionId: string) {
    setQuickBusy(`download-${sessionId}`);
    try {
      const data = await requestJson<SecureSessionFilesResponse>(`/api/secure-sessions/${sessionId}/files`);
      const file = data.items.find((item) => item.type === "file");
      if (!file) throw new Error("No file is available yet");
      window.open(`/api/secure-sessions/${sessionId}/download?path=${encodeURIComponent(file.path)}`, "_blank", "noopener,noreferrer");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to download file");
    } finally {
      setQuickBusy(null);
    }
  }

  async function uploadQuickToSession(sessionId: string, file?: globalThis.File) {
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    setQuickBusy(`session-upload-${sessionId}`);
    setNotice(null);
    try {
      const response = await fetch(`/api/secure-sessions/${sessionId}/upload`, {
        method: "POST",
        credentials: "include",
        body: formData
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({ error: response.statusText }))) as { error?: string };
        throw new Error(body.error || response.statusText);
      }
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to upload file");
    } finally {
      setQuickBusy(null);
      if (quickSessionUploadRefs.current[sessionId]) quickSessionUploadRefs.current[sessionId]!.value = "";
    }
  }

  async function uploadActiveSessionFile(file?: globalThis.File) {
    if (!file || !activeSession) return;
    const formData = new FormData();
    formData.append("file", file);
    setQuickBusy(`session-upload-${activeSession.id}`);
    setNotice(null);
    try {
      const response = await fetch(`/api/secure-sessions/${activeSession.id}/upload`, {
        method: "POST",
        credentials: "include",
        body: formData
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({ error: response.statusText }))) as { error?: string };
        throw new Error(body.error || response.statusText);
      }
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to upload file");
    } finally {
      setQuickBusy(null);
      if (activeSessionUploadRef.current) activeSessionUploadRef.current.value = "";
    }
  }

  async function sendSelectedToActiveSession(contextItems?: FileItem[]) {
    if (!activeSession) {
      setNotice("Open an active session first.");
      return;
    }
    const selectedItems = contextItems ?? selectedSources;
    if (selectedItems.length === 0) {
      setNotice("Select a file or folder from the left window first.");
      return;
    }
    setQuickBusy(`copy-${activeSession.id}`);
    setNotice(null);
    try {
      for (const selected of selectedItems) {
        await requestJson<TransferJob>(`/api/secure-sessions/${activeSession.id}/copy`, {
          method: "POST",
          body: JSON.stringify({
            sourceEnvId: source.envId,
            sourcePath: selected.path
          })
        });
      }
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to send selected file");
    } finally {
      setQuickBusy(null);
    }
  }

  async function sendActiveSessionMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeSession) return;
    const text = chatText.trim();
    if (!text) return;

    setChatSending(true);
    setChatError(null);
    try {
      const created = await requestJson<SessionChatMessage>(`/api/secure-sessions/${activeSession.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ text })
      });
      setChatMessages((current) => [...current.filter((message) => message.id !== created.id), created].slice(-200));
      setChatText("");
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "Unable to send message");
    } finally {
      setChatSending(false);
    }
  }

  function downloadSessionFile(item?: FileItem) {
    if (!activeSession) return;
    const file = item || activeSessionFiles?.items.find((candidate) => candidate.path === selectedSessionFilePath);
    if (!file) {
      setNotice("Select a session file first.");
      return;
    }
    if (file.type === "directory") {
      setNotice("Browser download currently supports files only.");
      return;
    }
    window.open(`/api/secure-sessions/${activeSession.id}/download?path=${encodeURIComponent(file.path)}`, "_blank", "noopener,noreferrer");
  }

  async function endActiveSession() {
    if (!activeSession) return;
    if (activeSession.role !== "owner") {
      setNotice("Only the code owner can end this session.");
      return;
    }
    setQuickBusy(`revoke-${activeSession.id}`);
    try {
      await requestJson(`/api/secure-sessions/${activeSession.id}/revoke`, { method: "POST" });
      await refreshAll();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to end session");
    } finally {
      setQuickBusy(null);
    }
  }

  async function copyQuickCode() {
    if (!quickCode) return;

    const markCopied = () => {
      setCodeCopied(true);
      window.setTimeout(() => setCodeCopied(false), 1600);
    };

    const selectVisibleCode = () => {
      const input = quickCodeInputRef.current;
      if (!input) return;
      input.focus();
      input.select();
    };

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(quickCode);
      } else {
        throw new Error("Clipboard API unavailable");
      }
      markCopied();
    } catch {
      selectVisibleCode();
      try {
        if (document.execCommand("copy")) {
          markCopied();
        }
      } catch {
        selectVisibleCode();
      }
    }
  }

  if (authLoading || !auth) {
    return (
      <div className="auth-shell">
        <Loader2 className="spin" size={28} />
      </div>
    );
  }

  if (!auth.authenticated) {
    return (
      <AuthScreen
        setupRequired={auth.setupRequired}
        onAuthenticated={async (code) => {
          if (code) setQuickCode(code);
          await loadAuth();
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      <ConfettiLayer bursts={confettiBursts} />
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <ArrowRightLeft size={23} />
          </div>
          <div>
            <strong>BridgeShare</strong>
            <span>Private File Sharing</span>
          </div>
        </div>

        <nav className="nav-list">
          <button className={!showAdvanced ? "active" : ""} onClick={() => setShowAdvanced(false)}>
            <ArrowRightLeft size={18} />
            Share
          </button>
          <button className={showAdvanced ? "active" : ""} onClick={() => setShowAdvanced(true)}>
            <Settings size={18} />
            Places
          </button>
        </nav>

        {showAdvanced && <div className="connection-list">
          <div className="side-title-row">
            <div className="side-title">Environments</div>
            <button className="mini-add" title="Add connection" onClick={() => setConnectionOpen(true)}>
              <Plus size={15} />
            </button>
          </div>
          {environments.map((env) => (
            <div className="connection" key={env.id}>
              <span>{env.type === "local" ? <HardDrive size={16} /> : <Server size={16} />}</span>
              <div>
                <strong>{env.name}</strong>
                <small>{env.type === "local" ? env.description : `${env.type.toUpperCase()} ${env.host || ""}`}</small>
              </div>
              {env.type !== "local" && <Lock size={14} />}
            </div>
          ))}
        </div>}
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1>Share Files</h1>
            <p>Send or receive files with a short code and approval.</p>
          </div>
          <div className="topbar-actions">
            <FancyClock />
            <span className="user-chip">{auth.user?.username}</span>
            {showAdvanced && <button className="add-connection" onClick={() => setConnectionOpen(true)}>
              <Plus size={18} />
              Add Connection
            </button>}
            {auth.user?.role === "admin" && (
              <button className="secondary-action" onClick={() => setUserOpen(true)}>
                <UserPlus size={18} />
                Add User
              </button>
            )}
            <div className="theme-switcher">
              <button
                type="button"
                className="icon-button"
                title="Theme"
                aria-haspopup="menu"
                aria-expanded={themeMenuOpen}
                onClick={(event) => {
                  event.stopPropagation();
                  setThemeMenuOpen((open) => !open);
                }}
              >
                <Palette size={18} />
              </button>
              {themeMenuOpen && (
                <div className="theme-menu" role="menu" onClick={(event) => event.stopPropagation()}>
                  <div className="theme-menu-head">
                    <span>Appearance</span>
                  </div>
                  {THEMES.map((option) => {
                    const active = theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        className={`theme-menu-item ${active ? "active" : ""}`}
                        onClick={() => {
                          setTheme(option.id);
                          setThemeMenuOpen(false);
                        }}
                      >
                        <span className={`theme-swatch theme-swatch-${option.id}`} aria-hidden="true" />
                        <span className="theme-menu-text">
                          <strong>{option.label}</strong>
                          <small>{option.description}</small>
                        </span>
                        {active && <Check size={14} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <button className="icon-button" title="Sign out" onClick={logout}>
              <LogOut size={18} />
            </button>
            {showAdvanced && <div className="search-box">
              <Search size={18} />
              <input
                placeholder="Search current folder"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>}
          </div>
        </header>

        {(notice || chatToast) && (
          <div className="toast-stack" aria-live="polite">
            {chatToast && (
              <button className="chat-toast" type="button" onClick={() => setChatToast(null)}>
                <MessageCircle size={18} />
                <span>
                  <strong>{chatToast.senderName}</strong>
                  {chatToast.text}
                </span>
              </button>
            )}
            {notice && (
              <div className="notice" role="alert">
                <AlertTriangle size={18} />
                <span>{notice}</span>
                <button
                  type="button"
                  className="notice-close"
                  aria-label="Dismiss notification"
                  onClick={() => setNotice(null)}
                >
                  <XCircle size={14} />
                </button>
              </div>
            )}
          </div>
        )}

        {!showAdvanced && (
          <div className="share-home">
            {!tipDismissed && !quickCode && (
              <div className="share-tip" role="note">
                <span className="share-tip-dot" aria-hidden="true" />
                <span className="share-tip-text">
                  <strong>Tip</strong>
                  <span>Generate a one-time code, share it, and approve when they connect.</span>
                </span>
                <button
                  type="button"
                  className="share-tip-close"
                  aria-label="Dismiss tip"
                  onClick={dismissTip}
                >
                  <XCircle size={14} />
                </button>
              </div>
            )}
            {quickCode && (
              <div className="share-code-strip">
                <div className="share-code-strip-label">
                  <ShieldCheck size={16} />
                  <span>Share this code</span>
                </div>
                <CodeReveal code={quickCode} inputRef={quickCodeInputRef} />
                <button type="button" className="share-code-strip-copy" onClick={copyQuickCode}>
                  <Clipboard size={14} />
                  {codeCopied ? "Copied" : "Copy"}
                </button>
              </div>
            )}

            <div className="share-actions-grid">
              <button className="share-card-action" onClick={() => quickSendRef.current?.click()} disabled={!!quickBusy}>
                <Upload size={28} />
                <strong>Send Files</strong>
                <span>Choose a file and share a code.</span>
              </button>
              <input
                ref={quickSendRef}
                className="hidden-file-input"
                type="file"
                onChange={(event) => createSendCode(event.target.files?.[0])}
              />

              <button className="share-card-action" onClick={createReceiveCode} disabled={!!quickBusy}>
                <Download size={28} />
                <strong>Receive Files</strong>
                <span>Create a code so someone can upload to you.</span>
              </button>

              <form className="join-card" onSubmit={joinQuickCode}>
                <KeyRound size={28} />
                <strong>Enter Code</strong>
                <input
                  value={quickJoinCode}
                  onChange={(event) => setQuickJoinCode(event.target.value)}
                  placeholder="123-456"
                  required
                />
                <button disabled={!!quickBusy}>
                  {quickBusy === "join" ? <Loader2 className="spin" size={18} /> : <ArrowRightLeft size={18} />}
                  Connect
                </button>
              </form>
            </div>

            <section className="people-sessions">
              <div className="session-section-head">
                <div>
                  <h2>Active Sessions</h2>
                  <p>After approval, both people can send and receive until the timer ends.</p>
                </div>
                {approvedActiveSessions.length > 1 && (
                  <select value={activeSession?.id || ""} onChange={(event) => setActiveSessionId(event.target.value)}>
                    {approvedActiveSessions.map((session) => (
                      <option key={session.id} value={session.id}>
                        {session.role === "owner" ? "Your session" : session.ownerName} · {formatTimeLeft(session.expiresAt)}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {secureSessions.filter((session) => session.active).length === 0 && (
                <div className="empty-sessions">
                  <ArrowRightLeft size={28} />
                  <strong>No live sessions yet</strong>
                  <span>Start one above with Send Files, Receive Files, or Enter Code.</span>
                </div>
              )}

              {secureSessions.filter((session) => session.active && session.role === "owner").map((session) =>
                (session.requests || []).filter((request) => request.status === "pending").map((request) => (
                  <div className="people-session pending-session" key={request.id}>
                    <div>
                      <strong>{request.requesterName} wants to connect</strong>
                      <span>Your code · expires in {formatTimeLeft(session.expiresAt)}</span>
                    </div>
                    <div className="people-request">
                      <button onClick={() => approveQuick(session.id, request.id)} disabled={!!quickBusy}>
                        <Check size={16} />
                        Allow
                      </button>
                    </div>
                  </div>
                ))
              )}

              {secureSessions.filter((session) => session.active && session.role === "guest" && session.requestStatus === "pending").map((session) => (
                <div className="people-session pending-session" key={session.id}>
                  <div>
                    <strong>Waiting for approval</strong>
                    <span>{session.ownerName} · expires in {formatTimeLeft(session.expiresAt)}</span>
                  </div>
                </div>
              ))}

              {activeSession && (
                <div className="active-session-room resize-stack" style={resizeVars}>
                  <div className="active-session-bar">
                    <div>
                      <strong>{activeSession.role === "owner" ? "Your transfer room" : `Connected to ${activeSession.ownerName}`}</strong>
                      <span>{activeSession.permission} · {formatTimeLeft(activeSession.expiresAt)} left</span>
                    </div>
                    <div className="active-session-actions">
                      <button onClick={() => activeSessionUploadRef.current?.click()} disabled={!!quickBusy}>
                        <Upload size={16} />
                        Choose and Send
                      </button>
                      <button onClick={() => loadActiveSessionFiles(activeSession.id)} disabled={activeSessionLoading}>
                        <RefreshCw size={16} />
                        Refresh
                      </button>
                      {activeSession.role === "owner" && (
                        <button className="danger-lite" onClick={endActiveSession} disabled={!!quickBusy}>
                          <XCircle size={16} />
                          End
                        </button>
                      )}
                      <input
                        ref={activeSessionUploadRef}
                        className="hidden-file-input"
                        type="file"
                        onChange={(event) => uploadActiveSessionFile(event.target.files?.[0])}
                      />
                      <input
                        ref={sourceUploadRef}
                        className="hidden-file-input"
                        type="file"
                        onChange={(event) => uploadBrowserFile("source", event.target.files?.[0])}
                      />
                    </div>
                  </div>

                  <div className="session-workspace resizable-panes" style={resizeVars}>
                    <div className="session-left">
                      <div className="session-toolbar">
                        <button onClick={() => sourceUploadRef.current?.click()} disabled={!!busyAction}>
                          <Upload size={16} />
                          Add to Left
                        </button>
                        <button onClick={() => sendSelectedToActiveSession()} disabled={!!quickBusy || selectedSources.length === 0}>
                          <ArrowRightLeft size={16} />
                          Send Selected{selectedSources.length > 1 ? ` (${selectedSources.length})` : ""}
                        </button>
                      </div>
                      <FilePane
                        label="Left Window"
                        environments={environments}
                        state={source}
                        list={sourceList}
                        searchTerm={searchTerm}
                        loading={sourceLoading}
                        error={sourceError}
                        onChangeEnv={(envId) => setSource({ envId, path: "/", selectedPaths: [] })}
                        onOpenPath={(path) => setSource((current) => ({ ...current, path, selectedPaths: [] }))}
                        onSelect={(item, additive) => selectFileItem("source", item, additive)}
                        onRefresh={() => loadPane("source", source)}
                        onContextMenu={(item, x, y) => openFileContextMenu("source", item, x, y)}
                      />
                    </div>

                    <button
                      type="button"
                      className="resize-divider resize-divider-vertical"
                      aria-label="Resize file windows"
                      title="Resize file windows"
                      onPointerDown={beginPaneResize}
                    />

                    <SessionFilesPane
                      files={activeSessionFiles}
                      selectedPath={selectedSessionFilePath}
                      loading={activeSessionLoading}
                      error={activeSessionError}
                      onSelect={(item) => setSelectedSessionFilePath(item.path)}
                      onRefresh={() => activeSession && loadActiveSessionFiles(activeSession.id)}
                      onDownload={downloadSessionFile}
                      onContextMenu={openSessionContextMenu}
                    />
                  </div>

                  <SessionChatPanel
                    messages={chatMessages}
                    value={chatText}
                    loading={chatLoading}
                    sending={chatSending}
                    error={chatError}
                    onChange={setChatText}
                    onSubmit={sendActiveSessionMessage}
                  />

                  <button
                    type="button"
                    className="resize-divider resize-divider-horizontal"
                    aria-label="Resize transfers"
                    title="Resize transfers"
                    onPointerDown={beginTransferResize}
                  />

                  <TransferQueue jobs={jobs.slice(0, 8)} onClear={clearJobs} />
                </div>
              )}
            </section>
          </div>
        )}

        {showAdvanced && <div className="action-bar">
          <button onClick={() => transfer("copy", "left-to-right")} disabled={!!busyAction} title="Copy left to right">
            <Copy size={18} />
            Copy
          </button>
          <button onClick={() => transfer("move", "left-to-right")} disabled={!!busyAction} title="Move left to right">
            <MoveRight size={18} />
            Move
          </button>
          <button onClick={() => transfer("copy", "right-to-left")} disabled={!!busyAction} title="Copy right to left">
            <Upload size={18} />
            Pull
          </button>
          <button onClick={() => createFolder("source")} disabled={!!busyAction} title="New folder in left pane">
            <FolderPlus size={18} />
            New Left
          </button>
          <button onClick={() => createFolder("destination")} disabled={!!busyAction} title="New folder in right pane">
            <FolderPlus size={18} />
            New Right
          </button>
          <button onClick={() => sourceUploadRef.current?.click()} disabled={!!busyAction} title="Upload browser file to left pane">
            <Upload size={18} />
            Upload Left
          </button>
          <button onClick={() => destinationUploadRef.current?.click()} disabled={!!busyAction} title="Upload browser file to right pane">
            <Upload size={18} />
            Upload Right
          </button>
          <button onClick={() => downloadSelected("source")} disabled={!!busyAction} title="Download selected file from left pane">
            <Download size={18} />
            Download Left
          </button>
          <button onClick={() => downloadSelected("destination")} disabled={!!busyAction} title="Download selected file from right pane">
            <Download size={18} />
            Download Right
          </button>
          <button className="danger" onClick={() => deleteSelected("source")} disabled={!!busyAction} title="Delete selected in left pane">
            <Trash2 size={18} />
            Delete Left
          </button>
          <button className="danger" onClick={() => deleteSelected("destination")} disabled={!!busyAction} title="Delete selected in right pane">
            <Trash2 size={18} />
            Delete Right
          </button>
          <input
            ref={sourceUploadRef}
            className="hidden-file-input"
            type="file"
            onChange={(event) => uploadBrowserFile("source", event.target.files?.[0])}
          />
          <input
            ref={destinationUploadRef}
            className="hidden-file-input"
            type="file"
            onChange={(event) => uploadBrowserFile("destination", event.target.files?.[0])}
          />
        </div>}

        {showAdvanced && <SecureTransferPanel
          environments={environments}
          defaultEnvId={destination.envId}
          defaultPath={destination.path}
          sessions={secureSessions}
          onRefresh={refreshAll}
          onNotice={setNotice}
        />}

        {showAdvanced && <div className="workspace resize-stack" style={resizeVars}>
          <div className="panes resizable-panes" style={resizeVars}>
            <FilePane
              label="Source"
              environments={environments}
              state={source}
              list={sourceList}
              searchTerm={searchTerm}
              loading={sourceLoading}
              error={sourceError}
              onChangeEnv={(envId) => setSource({ envId, path: "/", selectedPaths: [] })}
              onOpenPath={(path) => setSource((current) => ({ ...current, path, selectedPaths: [] }))}
              onSelect={(item, additive) => selectFileItem("source", item, additive)}
              onRefresh={() => loadPane("source", source)}
              onContextMenu={(item, x, y) => openFileContextMenu("source", item, x, y)}
            />

            <button
              type="button"
              className="resize-divider resize-divider-vertical"
              aria-label="Resize file windows"
              title="Resize file windows"
              onPointerDown={beginPaneResize}
            />

            <FilePane
              label="Destination"
              environments={environments}
              state={destination}
              list={destinationList}
              searchTerm={searchTerm}
              loading={destinationLoading}
              error={destinationError}
              onChangeEnv={(envId) => setDestination({ envId, path: "/", selectedPaths: [] })}
              onOpenPath={(path) => setDestination((current) => ({ ...current, path, selectedPaths: [] }))}
              onSelect={(item, additive) => selectFileItem("destination", item, additive)}
              onRefresh={() => loadPane("destination", destination)}
              onContextMenu={(item, x, y) => openFileContextMenu("destination", item, x, y)}
            />
          </div>

          <button
            type="button"
            className="resize-divider resize-divider-horizontal"
            aria-label="Resize transfers"
            title="Resize transfers"
            onPointerDown={beginTransferResize}
          />

          <TransferQueue jobs={jobs} onClear={clearJobs} />
        </div>}
      </main>

      {contextMenu && (
        <div
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          {contextMenu.side === "session" ? (
            <>
              {contextMenu.item?.type === "file" && (
                <button type="button" onClick={() => runContextAction("download")}>
                  <Download size={15} />
                  Download
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  if (activeSession) loadActiveSessionFiles(activeSession.id);
                }}
              >
                <RefreshCw size={15} />
                Refresh
              </button>
            </>
          ) : contextMenu.item && !showAdvanced && activeSession && contextMenu.side === "source" ? (
            <>
              {contextMenu.item.type === "directory" && (
                <button type="button" onClick={() => runContextAction("open")}>
                  <Folder size={15} />
                  Open
                </button>
              )}
              <button type="button" onClick={() => runContextAction("copy")}>
                <ArrowRightLeft size={15} />
                Send to session
              </button>
              {contextMenu.item.type === "file" && (
                <button type="button" onClick={() => runContextAction("download")}>
                  <Download size={15} />
                  Download
                </button>
              )}
              <button type="button" className="danger-item" onClick={() => runContextAction("delete")}>
                <Trash2 size={15} />
                Delete
              </button>
            </>
          ) : contextMenu.item ? (
            <>
              {contextMenu.item.type === "directory" && (
                <button type="button" onClick={() => runContextAction("open")}>
                  <Folder size={15} />
                  Open
                </button>
              )}
              <button type="button" onClick={() => runContextAction("copy")}>
                <Copy size={15} />
                Copy to other side
              </button>
              <button type="button" onClick={() => runContextAction("move")}>
                <MoveRight size={15} />
                Move to other side
              </button>
              {contextMenu.item.type === "file" && (
                <button type="button" onClick={() => runContextAction("download")}>
                  <Download size={15} />
                  Download
                </button>
              )}
              <button type="button" className="danger-item" onClick={() => runContextAction("delete")}>
                <Trash2 size={15} />
                Delete
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => runContextAction("upload")}>
                <Upload size={15} />
                Upload here
              </button>
              <button type="button" onClick={() => runContextAction("new-folder")}>
                <FolderPlus size={15} />
                New folder
              </button>
              <button type="button" onClick={() => runContextAction("refresh")}>
                <RefreshCw size={15} />
                Refresh
              </button>
            </>
          )}
        </div>
      )}

      {connectionOpen && (
        <div className="modal-backdrop" role="presentation">
          <form className="connection-modal" onSubmit={addConnection}>
            <div className="modal-head">
              <div>
                <h2>Add Connection</h2>
                <span>Saved for this deployment</span>
              </div>
              <button type="button" className="icon-button" title="Close" onClick={() => setConnectionOpen(false)}>
                <XCircle size={18} />
              </button>
            </div>

            {connectionError && (
              <div className="modal-error">
                <AlertTriangle size={17} />
                {connectionError}
              </div>
            )}

            <label>
              Connection name
              <input
                required
                value={connectionForm.name}
                onChange={(event) => setConnectionForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Client SFTP"
              />
            </label>

            <div className="form-grid">
              <label>
                Protocol
                <select
                  value={connectionForm.type}
                  onChange={(event) => setConnectionForm((current) => ({ ...current, type: event.target.value }))}
                >
                  <option value="sftp">SFTP</option>
                  <option value="ftp">FTP - next</option>
                  <option value="ftps">FTPS - next</option>
                  <option value="scp">SCP - next</option>
                  <option value="s3">S3 - next</option>
                </select>
              </label>
              <label>
                Category
                <select
                  value={connectionForm.stage}
                  onChange={(event) => setConnectionForm((current) => ({ ...current, stage: event.target.value }))}
                >
                  <option value="client">Client</option>
                  <option value="remote">Remote</option>
                  <option value="team">Team</option>
                  <option value="personal">Personal</option>
                </select>
              </label>
            </div>

            <label>
              Port
              <input
                inputMode="numeric"
                value={connectionForm.port}
                onChange={(event) => setConnectionForm((current) => ({ ...current, port: event.target.value }))}
              />
            </label>

            <label>
              Host
              <input
                required
                value={connectionForm.host}
                onChange={(event) => setConnectionForm((current) => ({ ...current, host: event.target.value }))}
                placeholder="sftp.company.com"
              />
            </label>

            <label>
              Username
              <input
                required
                value={connectionForm.username}
                onChange={(event) => setConnectionForm((current) => ({ ...current, username: event.target.value }))}
                placeholder="deploy-user"
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={connectionForm.password}
                onChange={(event) => setConnectionForm((current) => ({ ...current, password: event.target.value }))}
              />
            </label>

            <div className="modal-actions">
              <button type="button" onClick={() => setConnectionOpen(false)}>
                Cancel
              </button>
              <button type="submit" disabled={connectionSaving}>
                {connectionSaving ? <Loader2 className="spin" size={18} /> : <Server size={18} />}
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {userOpen && (
        <div className="modal-backdrop" role="presentation">
          <form className="connection-modal" onSubmit={addUser}>
            <div className="modal-head">
              <div>
                <h2>Add User</h2>
                <span>Create a separate login and connection vault</span>
              </div>
              <button type="button" className="icon-button" title="Close" onClick={() => setUserOpen(false)}>
                <XCircle size={18} />
              </button>
            </div>

            {userError && (
              <div className="modal-error">
                <AlertTriangle size={17} />
                {userError}
              </div>
            )}

            <label>
              Username
              <input
                required
                value={userForm.username}
                onChange={(event) => setUserForm((current) => ({ ...current, username: event.target.value }))}
                autoComplete="off"
              />
            </label>

            <label>
              Password
              <input
                required
                minLength={8}
                type="password"
                value={userForm.password}
                onChange={(event) => setUserForm((current) => ({ ...current, password: event.target.value }))}
                autoComplete="new-password"
              />
            </label>

            <label>
              Role
              <select
                value={userForm.role}
                onChange={(event) => setUserForm((current) => ({ ...current, role: event.target.value }))}
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </label>

            <div className="modal-actions">
              <button type="button" onClick={() => setUserOpen(false)}>
                Cancel
              </button>
              <button type="submit" disabled={userSaving}>
                {userSaving ? <Loader2 className="spin" size={18} /> : <UserPlus size={18} />}
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
