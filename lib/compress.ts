export async function compress(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw Error("Use a JPEG, PNG or WebP under 12 MB.");
  const img = await createImageBitmap(file);
  const ratio = Math.min(1, 1400 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * ratio);
  canvas.height = Math.round(img.height * ratio);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  const src = canvas.toDataURL("image/jpeg", 0.82);
  if (src.length > 3000000) throw Error("Try a smaller image.");
  return src;
}
