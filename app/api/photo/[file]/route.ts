import { photo } from "@/lib/store";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ file: string }> },
) {
  const image = await photo((await ctx.params).file);
  if (!image) return new Response(null, { status: 404 });
  return new Response(image, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
