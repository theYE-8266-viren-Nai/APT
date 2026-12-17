// Re-draw a photo on a canvas and save it as a new JPEG. This drops all metadata
// (GPS position, camera, time) and shrinks it to at most 1600 px on the long side.
export const MAX_SIDE = 1600;

export async function prepareEvidence(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("not-image");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.8));
  if (!blob) throw new Error("encode-failed");
  if (blob.size > 5 * 1024 * 1024) throw new Error("too-big");
  return blob;
}

// crypto.randomUUID only exists on https and localhost; phones testing over a LAN IP need the fallback.
export function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const evidencePath = (reportId: string) => `reports/${reportId}/${uuid()}.jpg`;
