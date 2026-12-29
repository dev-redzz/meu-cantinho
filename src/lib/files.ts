import "server-only";
import sharp from "sharp";

const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_RECEIPT = 8 * 1024 * 1024;

export async function processPhoto(file: File) {
  if (!file || file.size === 0) throw new Error("Arquivo vazio.");
  if (file.size > MAX_IMAGE) throw new Error("Cada foto pode ter no máximo 10 MB.");
  if (!file.type.startsWith("image/")) throw new Error("Envie apenas imagens (JPG, PNG ou WEBP).");
  const input = Buffer.from(await file.arrayBuffer());
  try {
    const meta = await sharp(input, { failOn: "error" }).metadata();
    const MAX = 2560;
    const big = Math.max(meta.width ?? 0, meta.height ?? 0) > MAX;
    let img = sharp(input, { failOn: "error" }).rotate().resize({ width: MAX, height: MAX, fit: "inside", withoutEnlargement: true, kernel: "lanczos3" });
    if (big) img = img.sharpen({ sigma: 0.6 });
    const { data, info } = await img.webp({ quality: 90, smartSubsample: true, effort: 5 }).toBuffer({ resolveWithObject: true });
    return { data, mime: "image/webp", width: info.width, height: info.height };
  } catch {
    throw new Error("Não foi possível ler esta imagem. Tente outro arquivo.");
  }
}

export async function processReceipt(file: File) {
  if (!file || file.size === 0) throw new Error("Selecione o comprovante.");
  if (file.size > MAX_RECEIPT) throw new Error("O comprovante pode ter no máximo 8 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.subarray(0, 4).toString() === "%PDF") {
    return { data: buf, mime: "application/pdf", name: safeName(file.name, "pdf") };
  }
  if (file.type.startsWith("image/")) {
    try {
      const data = await sharp(buf, { failOn: "error" }).rotate().resize({ width: 1600, height: 2200, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      return { data, mime: "image/webp", name: safeName(file.name, "webp") };
    } catch {
      throw new Error("Não foi possível ler esta imagem.");
    }
  }
  throw new Error("Envie o comprovante em PDF ou imagem.");
}

function safeName(name: string, ext: string) {
  const base = name.replace(/\.[^.]+$/, "").replace(/[^\w\- ]+/g, "").slice(0, 60) || "comprovante";
  return `${base}.${ext}`;
}
