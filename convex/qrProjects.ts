import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { Doc, Id } from "./_generated/dataModel";
import { badgeOptionsValidator, qrOptionsValidator } from "./schema";

const defaultQrOptions = {
  size: 760,
  margin: 26,
  errorCorrectionLevel: "H" as const,
  foreground: "#1f2a24",
  background: "#fbf4e4",
  dotsType: "rounded",
  cornersSquareType: "extra-rounded",
  cornersDotType: "dot",
  logoSize: 0.22,
  logoMargin: 8,
} as const;

const defaultBadgeOptions = {
  enabled: false,
  title: "Fresh QR",
  subtitle: "Scan to open",
  layout: "label" as const,
  accentColor: "#e4572e",
} as const;

async function ownedProject(
  ctx: { db: { get: (id: Id<"qrProjects">) => Promise<Doc<"qrProjects"> | null> } },
  id: Id<"qrProjects">,
  clientId: string,
) {
  const project = await ctx.db.get(id);
  if (!project || project.clientId !== clientId) {
    throw new Error("Project not found");
  }
  return project;
}

export const list = query({
  args: { clientId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("qrProjects")
      .withIndex("by_client_updated", (q) => q.eq("clientId", args.clientId))
      .order("desc")
      .collect();
  },
});

export const get = query({
  args: { id: v.id("qrProjects"), clientId: v.string() },
  handler: async (ctx, args) => {
    return await ownedProject(ctx, args.id, args.clientId);
  },
});

export const create = mutation({
  args: {
    clientId: v.string(),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("qrProjects", {
      clientId: args.clientId,
      title: args.title ?? "Fresh QR",
      content: args.content ?? "https://example.com",
      mode: "qr",
      qrOptions: defaultQrOptions,
      badgeOptions: defaultBadgeOptions,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const migrateClientProjects = mutation({
  args: {
    fromClientId: v.string(),
    toClientId: v.string(),
  },
  handler: async (ctx, args) => {
    if (args.fromClientId === args.toClientId) {
      return 0;
    }

    const projects = await ctx.db
      .query("qrProjects")
      .withIndex("by_client", (q) => q.eq("clientId", args.fromClientId))
      .collect();

    await Promise.all(
      projects.map((project) =>
        ctx.db.patch(project._id, {
          clientId: args.toClientId,
          updatedAt: Date.now(),
        }),
      ),
    );

    return projects.length;
  },
});

export const update = mutation({
  args: {
    id: v.id("qrProjects"),
    clientId: v.string(),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    mode: v.optional(v.union(v.literal("qr"), v.literal("badge"))),
    logoUrl: v.optional(v.union(v.string(), v.null())),
    logoKey: v.optional(v.union(v.string(), v.null())),
    qrOptions: v.optional(qrOptionsValidator),
    badgeOptions: v.optional(badgeOptionsValidator),
  },
  handler: async (ctx, args) => {
    await ownedProject(ctx, args.id, args.clientId);
    const patch: Partial<Doc<"qrProjects">> = { updatedAt: Date.now() };

    if (args.title !== undefined) patch.title = args.title;
    if (args.content !== undefined) patch.content = args.content;
    if (args.mode !== undefined) patch.mode = args.mode;
    if (args.qrOptions !== undefined) patch.qrOptions = args.qrOptions;
    if (args.badgeOptions !== undefined) patch.badgeOptions = args.badgeOptions;
    if (args.logoUrl !== undefined) patch.logoUrl = args.logoUrl ?? undefined;
    if (args.logoKey !== undefined) patch.logoKey = args.logoKey ?? undefined;

    await ctx.db.patch(args.id, patch);
  },
});

export const remove = mutation({
  args: { id: v.id("qrProjects"), clientId: v.string() },
  handler: async (ctx, args) => {
    await ownedProject(ctx, args.id, args.clientId);
    await ctx.db.delete(args.id);
  },
});

export const duplicate = mutation({
  args: { id: v.id("qrProjects"), clientId: v.string() },
  handler: async (ctx, args) => {
    const project = await ownedProject(ctx, args.id, args.clientId);
    const now = Date.now();
    return await ctx.db.insert("qrProjects", {
      clientId: project.clientId,
      title: `${project.title} copy`,
      content: project.content,
      mode: project.mode,
      logoUrl: project.logoUrl,
      logoKey: project.logoKey,
      qrOptions: project.qrOptions,
      badgeOptions: project.badgeOptions,
      createdAt: now,
      updatedAt: now,
    });
  },
});
