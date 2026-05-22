import { createUploadthing, type FileRouter } from "uploadthing/next";
import { z } from "zod";

const f = createUploadthing();

export const ourFileRouter = {
  logoUploader: f({
    image: {
      maxFileSize: "4MB",
      maxFileCount: 1,
    },
  })
    .input(
      z.object({
        clientId: z.string().optional(),
        projectId: z.string().optional(),
      }),
    )
    .middleware(async ({ input }) => {
      return {
        clientId: input.clientId ?? "anonymous",
        projectId: input.projectId ?? null,
      };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      return {
        clientId: metadata.clientId,
        projectId: metadata.projectId,
        name: file.name,
        key: file.key,
        url: file.ufsUrl,
      };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
