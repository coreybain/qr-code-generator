import { UTApi } from "uploadthing/server";

export async function POST(request: Request) {
  const { key } = (await request.json()) as { key?: string };

  if (!key) {
    return Response.json({ success: true, deletedCount: 0 });
  }

  if (!process.env.UPLOADTHING_TOKEN) {
    return Response.json(
      { success: false, error: "UPLOADTHING_TOKEN is not configured" },
      { status: 500 },
    );
  }

  const utapi = new UTApi();
  const result = await utapi.deleteFiles(key);

  return Response.json(result);
}
