import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const qrOptionsValidator = v.object({
  size: v.number(),
  margin: v.number(),
  errorCorrectionLevel: v.union(
    v.literal("L"),
    v.literal("M"),
    v.literal("Q"),
    v.literal("H"),
  ),
  foreground: v.string(),
  background: v.string(),
  dotsType: v.union(
    v.literal("dots"),
    v.literal("rounded"),
    v.literal("classy"),
    v.literal("classy-rounded"),
    v.literal("square"),
    v.literal("extra-rounded"),
  ),
  cornersSquareType: v.union(
    v.literal("dot"),
    v.literal("square"),
    v.literal("extra-rounded"),
    v.literal("dots"),
    v.literal("rounded"),
    v.literal("classy"),
    v.literal("classy-rounded"),
  ),
  cornersDotType: v.union(
    v.literal("dot"),
    v.literal("square"),
    v.literal("dots"),
    v.literal("rounded"),
    v.literal("classy"),
    v.literal("classy-rounded"),
    v.literal("extra-rounded"),
  ),
  logoSize: v.number(),
  logoMargin: v.number(),
});

export const badgeOptionsValidator = v.object({
  enabled: v.boolean(),
  title: v.string(),
  subtitle: v.string(),
  layout: v.union(v.literal("label"), v.literal("ticket"), v.literal("seal")),
  accentColor: v.string(),
});

export default defineSchema({
  qrProjects: defineTable({
    clientId: v.string(),
    title: v.string(),
    content: v.string(),
    mode: v.union(v.literal("qr"), v.literal("badge")),
    logoUrl: v.optional(v.string()),
    logoKey: v.optional(v.string()),
    qrOptions: qrOptionsValidator,
    badgeOptions: badgeOptionsValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_client", ["clientId"])
    .index("by_client_updated", ["clientId", "updatedAt"]),
});
