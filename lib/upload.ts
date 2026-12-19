import sharp from "sharp";
import { saveImage } from "./store";

export async function uploadPhoto(data: string) {
  if (!/^data:image\/(webp|jpeg|png);base64,/.test(data)) return;
  const image = sharp(Buffer.from(data.split(",")[1], "base64"), {
    limitInputPixels: 16000000,
  });
  const meta = await image.metadata().catch(() => null);
  if (!meta || !["webp", "jpeg", "png"].includes(meta.format)) return;
  const bytes = await image
    .rotate()
    .resize({
      width: 1440,
      height: 1440,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 83 })
    .toBuffer()
    .catch(() => null);
  if (bytes) return saveImage(bytes);
}
