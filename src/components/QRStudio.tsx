"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import {
  BadgeCheck,
  Copy,
  Download,
  ImagePlus,
  MoreHorizontal,
  Plus,
  Save,
  Trash2,
  Wand2,
} from "lucide-react";
import QRCodeStyling from "qr-code-styling";
import type { CornerDotType, CornerSquareType, DotType } from "qr-code-styling";
import { useMutation, useQuery } from "convex/react";
import { clsx } from "clsx";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import { useUploadThing } from "@/utils/uploadthing";
import {
  getClientId,
  getLegacyClientId,
  rememberSharedClientId,
} from "@/lib/client-id";
import {
  downloadQr,
  QRPreview,
  type StudioQrOptions,
} from "@/components/QRPreview";

type QrProject = Doc<"qrProjects">;
type BadgeOptions = QrProject["badgeOptions"];
type ProjectDraft = Pick<
  QrProject,
  | "title"
  | "content"
  | "mode"
  | "logoUrl"
  | "logoKey"
  | "qrOptions"
  | "badgeOptions"
>;

const dotTypes: DotType[] = [
  "rounded",
  "dots",
  "classy",
  "classy-rounded",
  "square",
];
const cornerSquareTypes: CornerSquareType[] = ["extra-rounded", "dot", "square"];
const cornerDotTypes: CornerDotType[] = ["dot", "square", "rounded"];
const correctionLevels: StudioQrOptions["errorCorrectionLevel"][] = [
  "L",
  "M",
  "Q",
  "H",
];
const badgeLayouts: BadgeOptions["layout"][] = ["label", "ticket", "seal"];
const defaultQrOptions: StudioQrOptions = {
  size: 760,
  margin: 26,
  errorCorrectionLevel: "H",
  foreground: "#1f2a24",
  background: "#fbf4e4",
  dotsType: "rounded",
  cornersSquareType: "extra-rounded",
  cornersDotType: "dot",
  logoSize: 0.22,
  logoMargin: 8,
};

function draftFromProject(project: QrProject): ProjectDraft {
  return {
    title: project.title,
    content: project.content,
    mode: project.mode,
    logoUrl: project.logoUrl,
    logoKey: project.logoKey,
    qrOptions: project.qrOptions,
    badgeOptions: project.badgeOptions,
  };
}

function signature(draft: ProjectDraft) {
  return JSON.stringify(draft);
}

function fileName(title: string) {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 42) || "qr-code";
}

function copyText(value: string) {
  void navigator.clipboard?.writeText(value);
}

export function QRStudio() {
  const [clientId, setClientId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<Id<"qrProjects"> | null>(null);
  const [draft, setDraft] = useState<ProjectDraft | null>(null);
  const [openMenuId, setOpenMenuId] = useState<Id<"qrProjects"> | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    id: Id<"qrProjects">;
    remaining: number;
  } | null>(null);
  const qrRef = useRef<QRCodeStyling | null>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const lastSavedSignature = useRef("");
  const latestDraftSignature = useRef("");
  const hydratedProjectId = useRef<Id<"qrProjects"> | null>(null);
  const createProject = useMutation(api.qrProjects.create);
  const updateProject = useMutation(api.qrProjects.update);
  const removeProject = useMutation(api.qrProjects.remove);
  const duplicateProject = useMutation(api.qrProjects.duplicate);
  const migrateClientProjects = useMutation(api.qrProjects.migrateClientProjects);
  const { startUpload, isUploading } = useUploadThing("logoUploader");
  const projects = useQuery(
    api.qrProjects.list,
    clientId ? { clientId } : "skip",
  );

  const selectedProject = useMemo(() => {
    if (!selectedId) return null;
    return projects?.find((project) => project._id === selectedId) ?? null;
  }, [projects, selectedId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const sharedClientId = getClientId();
      const legacyClientId = getLegacyClientId();

      void (async () => {
        if (legacyClientId && legacyClientId !== sharedClientId) {
          await migrateClientProjects({
            fromClientId: legacyClientId,
            toClientId: sharedClientId,
          });
        }
        rememberSharedClientId();
        setClientId(sharedClientId);
      })();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [migrateClientProjects]);

  useEffect(() => {
    if (!clientId || projects === undefined) return;

    if (projects.length === 0) {
      void createProject({ clientId }).then((id) => {
        setSelectedId(id);
      });
      return;
    }

    if (!selectedId || !projects.some((project) => project._id === selectedId)) {
      const timer = window.setTimeout(() => setSelectedId(projects[0]._id), 0);
      return () => window.clearTimeout(timer);
    }
  }, [clientId, createProject, projects, selectedId]);

  useEffect(() => {
    if (!selectedProject) return;
    if (hydratedProjectId.current === selectedProject._id) return;

    const frame = window.requestAnimationFrame(() => {
      const nextDraft = draftFromProject(selectedProject);
      setDraft(nextDraft);
      lastSavedSignature.current = signature(nextDraft);
      hydratedProjectId.current = selectedProject._id;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedProject]);

  useEffect(() => {
    if (!pendingDelete) return;

    const timer = window.setInterval(() => {
      setPendingDelete((current) => {
        if (!current) return null;
        if (current.remaining <= 1) return null;
        return { ...current, remaining: current.remaining - 1 };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [pendingDelete]);

  useEffect(() => {
    if (!clientId || !selectedId || !draft) return;

    const nextSignature = signature(draft);
    latestDraftSignature.current = nextSignature;
    if (nextSignature === lastSavedSignature.current) return;

    const timer = window.setTimeout(() => {
      void updateProject({
        id: selectedId,
        clientId,
        ...draft,
        logoUrl: draft.logoUrl ?? null,
        logoKey: draft.logoKey ?? null,
      }).then(() => {
        if (latestDraftSignature.current === nextSignature) {
          lastSavedSignature.current = nextSignature;
        }
      });
    }, 450);

    return () => window.clearTimeout(timer);
  }, [clientId, draft, selectedId, updateProject]);

  const patchDraft = useCallback((patch: Partial<ProjectDraft>) => {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }, []);

  const patchQr = useCallback((patch: Partial<StudioQrOptions>) => {
    setDraft((current) =>
      current
        ? { ...current, qrOptions: { ...current.qrOptions, ...patch } }
        : current,
    );
  }, []);

  const patchBadge = useCallback((patch: Partial<BadgeOptions>) => {
    setDraft((current) =>
      current
        ? { ...current, badgeOptions: { ...current.badgeOptions, ...patch } }
        : current,
    );
  }, []);

  const handleCreate = useCallback(() => {
    if (!clientId) return;
    void createProject({ clientId, title: "New badge" }).then((id) => {
      setSelectedId(id);
    });
  }, [clientId, createProject]);

  const handleDuplicate = useCallback((id: Id<"qrProjects">) => {
    if (!clientId) return;
    void duplicateProject({ id, clientId }).then((newId) => {
      setSelectedId(newId);
      setOpenMenuId(null);
    });
  }, [clientId, duplicateProject]);

  const handleDelete = useCallback(async (project: QrProject) => {
    if (!clientId || !projects || projects.length <= 1) return;

    if (pendingDelete?.id !== project._id) {
      setPendingDelete({ id: project._id, remaining: 5 });
      return;
    }

    if (project.logoKey) {
      const response = await fetch("/api/uploadthing/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: project.logoKey }),
      });

      if (!response.ok) {
        return;
      }
    }

    await removeProject({ id: project._id, clientId });
    setSelectedId(projects.find((item) => item._id !== project._id)?._id ?? null);
    setPendingDelete(null);
    setOpenMenuId(null);
  }, [clientId, pendingDelete?.id, projects, removeProject]);

  const handleBadgeExport = useCallback(async () => {
    if (!badgeRef.current || !draft) return;

    const dataUrl = await toPng(badgeRef.current, {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: draft.qrOptions.background,
    });
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${fileName(draft.title)}-badge.png`;
    link.click();
  }, [draft]);

  if (!clientId || projects === undefined || !draft) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#eef2f5] text-[#111827]">
        <div className="rounded-lg border border-white/70 bg-white/55 px-8 py-6 text-lg font-semibold shadow-xl shadow-slate-900/10 backdrop-blur-2xl">
          Loading the press
        </div>
      </main>
    );
  }

  const canDelete = projects.length > 1;
  const badgeEnabled = draft.mode === "badge" || draft.badgeOptions.enabled;

  return (
    <main className="min-h-screen overflow-auto bg-[linear-gradient(135deg,#f8fafc_0%,#e8eef4_42%,#dfe8ee_100%)] text-[#111827] lg:h-screen lg:overflow-hidden">
      <div className="grid min-h-screen grid-cols-1 lg:h-screen lg:min-h-0 lg:grid-cols-[280px_minmax(0,1fr)_360px] lg:overflow-hidden">
        <aside className="glass-panel min-h-0 overflow-y-auto border-b lg:h-screen lg:border-b-0 lg:border-r">
          <div className="sticky top-0 z-10 flex items-center justify-between bg-white/35 px-5 py-5 backdrop-blur-2xl">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                QR Code Studio
              </p>
              <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
                Studio
              </h1>
            </div>
            <button
              type="button"
              onClick={handleCreate}
              className="grid size-10 place-items-center rounded-lg border border-white/70 bg-white/70 text-slate-900 shadow-sm shadow-slate-900/10 backdrop-blur-xl transition hover:bg-white"
              title="Create project"
            >
              <Plus size={19} />
            </button>
          </div>

          <div className="space-y-2 px-3 pb-5">
            {projects.map((project) => {
              const isPendingDelete = pendingDelete?.id === project._id;
              const displayProject =
                project._id === selectedId && draft
                  ? { title: draft.title, content: draft.content }
                  : project;

              return (
              <div
                key={project._id}
                className={clsx(
                  "relative flex w-full items-start gap-2 border px-4 py-3 text-left transition",
                  project._id === selectedId
                    ? "rounded-lg border-white/80 bg-white/80 text-slate-950 shadow-lg shadow-slate-900/10"
                    : "rounded-lg border-white/40 bg-white/35 text-slate-700 hover:bg-white/55",
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(project._id);
                    setOpenMenuId(null);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate text-sm font-semibold">
                    {displayProject.title}
                  </span>
                  <span className="mt-1 block truncate text-xs opacity-70">
                    {displayProject.content}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setOpenMenuId((current) =>
                      current === project._id ? null : project._id,
                    )
                  }
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-white/70 hover:text-slate-950"
                  title="Project actions"
                >
                  <MoreHorizontal size={18} />
                </button>
                {openMenuId === project._id ? (
                  <div className="project-menu">
                    <button
                      type="button"
                      onClick={() => {
                        copyText(project.content);
                        setOpenMenuId(null);
                      }}
                    >
                      <Copy size={15} />
                      Copy URL/text
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(project._id)}
                    >
                      <Copy size={15} />
                      Duplicate
                    </button>
                    <button
                      type="button"
                      disabled={!canDelete}
                      onClick={() => void handleDelete(project)}
                      className={clsx(isPendingDelete && "danger-confirm")}
                    >
                      <Trash2 size={15} />
                      {isPendingDelete
                        ? `Confirm delete ${pendingDelete.remaining}s`
                        : "Delete"}
                    </button>
                  </div>
                ) : null}
              </div>
              );
            })}
          </div>
        </aside>

        <section className="flex min-h-[560px] flex-col overflow-hidden lg:h-screen lg:min-h-0">
          <div className="grid min-h-0 flex-1 justify-items-center overflow-hidden px-4 py-4 sm:px-6 sm:py-5">
            <div
              ref={badgeRef}
              className={clsx(
                "artboard w-full max-w-[640px] rounded-lg border border-white/75 bg-white/55 p-4 shadow-2xl shadow-slate-900/15 backdrop-blur-2xl sm:p-5",
                badgeEnabled && "badge-artboard",
                draft.badgeOptions.layout === "ticket" && "ticket-layout",
                draft.badgeOptions.layout === "seal" && "seal-layout",
              )}
              style={
                {
                  "--accent": draft.badgeOptions.accentColor,
                  "--paper": draft.qrOptions.background,
                } as React.CSSProperties
              }
            >
              {badgeEnabled ? (
                <div className="badge-shell">
                  <div className="badge-copy">
                    <p className="badge-kicker">Scan badge</p>
                    <h3>{draft.badgeOptions.title || draft.title}</h3>
                    <p>{draft.badgeOptions.subtitle || draft.content}</p>
                  </div>
                  <div className="qr-frame">
                    <QRPreview
                      content={draft.content}
                      logoUrl={draft.logoUrl}
                      options={draft.qrOptions}
                      onReady={(qr) => {
                        qrRef.current = qr;
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="mx-auto max-w-[520px]">
                  <QRPreview
                    content={draft.content}
                    logoUrl={draft.logoUrl}
                    options={draft.qrOptions}
                    onReady={(qr) => {
                      qrRef.current = qr;
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </section>

        <aside className="glass-panel min-h-0 overflow-y-auto border-t lg:h-screen lg:border-l lg:border-t-0">
          <div className="space-y-6 p-5">
            <Panel icon={<Save size={17} />} title="Content">
              <Label text="Project title">
                <input
                  value={draft.title}
                  onChange={(event) => patchDraft({ title: event.target.value })}
                  className="field"
                />
              </Label>
              <Label text="URL or text">
                <textarea
                  value={draft.content}
                  onChange={(event) =>
                    patchDraft({ content: event.target.value })
                  }
                  className="field min-h-24 resize-none"
                />
              </Label>
            </Panel>

            <Panel icon={<ImagePlus size={17} />} title="Logo">
              <label className="upload-tile">
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={isUploading}
                  onChange={async (event) => {
                    const files = Array.from(event.target.files ?? []);
                    if (!files.length) return;

                    try {
                      const uploaded = await startUpload(files, {
                        clientId,
                        projectId: selectedId ?? undefined,
                      });
                      const file = uploaded?.[0];
                      if (!file) return;
                      patchDraft({
                        logoUrl: file.ufsUrl,
                        logoKey: file.key,
                      });
                    } catch (error) {
                      console.error(error);
                    } finally {
                      event.target.value = "";
                    }
                  }}
                />
                <span className="grid size-9 place-items-center rounded-lg bg-white/80 text-slate-700 shadow-sm">
                  <ImagePlus size={17} />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    {isUploading ? "Uploading..." : "Choose logo"}
                  </span>
                  <span className="block text-xs text-slate-500">
                    PNG, JPG, SVG or WebP up to 4MB
                  </span>
                </span>
              </label>
              {draft.logoUrl ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft({ logoUrl: undefined, logoKey: undefined })
                    }
                    className="text-button"
                  >
                    Remove logo
                  </button>
                  <Range
                    label="Logo size"
                    min={0.12}
                    max={0.35}
                    step={0.01}
                    value={draft.qrOptions.logoSize}
                    onChange={(value) => patchQr({ logoSize: value })}
                  />
                  <Range
                    label="Logo margin"
                    min={0}
                    max={20}
                    step={1}
                    value={draft.qrOptions.logoMargin}
                    onChange={(value) => patchQr({ logoMargin: value })}
                  />
                </>
              ) : null}
            </Panel>

            <Panel
              icon={<Wand2 size={17} />}
              title="QR style"
              action={
                <button
                  type="button"
                  onClick={() => patchQr(defaultQrOptions)}
                  className="text-button no-underline"
                >
                  Reset
                </button>
              }
            >
              <div className="grid grid-cols-2 gap-3">
                <Label text="Ink">
                  <input
                    type="color"
                    value={draft.qrOptions.foreground}
                    onChange={(event) =>
                      patchQr({ foreground: event.target.value })
                    }
                    className="color-field"
                  />
                </Label>
                <Label text="Paper">
                  <input
                    type="color"
                    value={draft.qrOptions.background}
                    onChange={(event) =>
                      patchQr({ background: event.target.value })
                    }
                    className="color-field"
                  />
                </Label>
              </div>
              <Select
                label="Dots"
                value={draft.qrOptions.dotsType}
                options={dotTypes}
                onChange={(value) => patchQr({ dotsType: value as DotType })}
              />
              <Select
                label="Corners"
                value={draft.qrOptions.cornersSquareType}
                options={cornerSquareTypes}
                onChange={(value) =>
                  patchQr({ cornersSquareType: value as CornerSquareType })
                }
              />
              <Select
                label="Center dots"
                value={draft.qrOptions.cornersDotType}
                options={cornerDotTypes}
                onChange={(value) =>
                  patchQr({ cornersDotType: value as CornerDotType })
                }
              />
              <Select
                label="Correction"
                value={draft.qrOptions.errorCorrectionLevel}
                options={correctionLevels}
                onChange={(value) =>
                  patchQr({
                    errorCorrectionLevel:
                      value as StudioQrOptions["errorCorrectionLevel"],
                  })
                }
              />
              <Range
                label="Margin"
                min={0}
                max={60}
                step={1}
                value={draft.qrOptions.margin}
                onChange={(value) => patchQr({ margin: value })}
              />
            </Panel>

            <Panel icon={<BadgeCheck size={17} />} title="Badge">
              <label className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-900">
                <span>Badge mode</span>
                <input
                  type="checkbox"
                  checked={badgeEnabled}
                  onChange={(event) =>
                    patchDraft({
                      mode: event.target.checked ? "badge" : "qr",
                      badgeOptions: {
                        ...draft.badgeOptions,
                        enabled: event.target.checked,
                      },
                    })
                  }
                  className="switch-input"
                />
              </label>
              {badgeEnabled ? (
                <>
                  <Select
                    label="Layout"
                    value={draft.badgeOptions.layout}
                    options={badgeLayouts}
                    onChange={(value) =>
                      patchBadge({ layout: value as BadgeOptions["layout"] })
                    }
                  />
                  <Label text="Badge title">
                    <input
                      value={draft.badgeOptions.title}
                      onChange={(event) =>
                        patchBadge({ title: event.target.value })
                      }
                      className="field"
                    />
                  </Label>
                  <Label text="Badge subtitle">
                    <input
                      value={draft.badgeOptions.subtitle}
                      onChange={(event) =>
                        patchBadge({ subtitle: event.target.value })
                      }
                      className="field"
                    />
                  </Label>
                  <Label text="Accent">
                    <input
                      type="color"
                      value={draft.badgeOptions.accentColor}
                      onChange={(event) =>
                        patchBadge({ accentColor: event.target.value })
                      }
                      className="color-field"
                    />
                  </Label>
                </>
              ) : null}
            </Panel>

            <Panel icon={<Download size={17} />} title="Export">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void downloadQr(qrRef.current, fileName(draft.title), "png")}
                  className="action-button"
                >
                  PNG
                </button>
                <button
                  type="button"
                  onClick={() => void downloadQr(qrRef.current, fileName(draft.title), "svg")}
                  className="action-button"
                >
                  SVG
                </button>
                <button
                  type="button"
                  onClick={() => void handleBadgeExport()}
                  className="action-button col-span-2"
                >
                  Badge PNG
                </button>
              </div>
              <button
                type="button"
                onClick={() => copyText(draft.content)}
                className="text-button"
              >
                Copy URL/text
              </button>
            </Panel>
          </div>
        </aside>
      </div>
    </main>
  );
}

function Panel({
  icon,
  title,
  action,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-lg border border-white/65 bg-white/45 p-4 shadow-lg shadow-slate-900/5 backdrop-blur-2xl">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.12em] text-slate-700">
          {icon}
          {title}
        </h3>
        {action}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Label({
  text,
  children,
}: {
  text: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1 text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
      <span>{text}</span>
      {children}
    </label>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <Label text={label}>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="field"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </Label>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block space-y-2 text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
      <span className="flex items-center justify-between">
        {label}
        <span className="text-slate-900">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-slate-950"
      />
    </label>
  );
}
