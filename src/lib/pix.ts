import QRCode from "qrcode";

function tlv(id: string, value: string) {
  return id + String(value.length).padStart(2, "0") + value;
}

function crc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

const clean = (s: string, max: number) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().slice(0, max) || "X";

/** Gera o "Pix copia e cola" estático (padrão BR Code do Banco Central). */
export function pixPayload(opts: { key: string; name: string; city: string; amountCents?: number; txid?: string }) {
  const account = tlv("00", "br.gov.bcb.pix") + tlv("01", opts.key.trim());
  let p = tlv("00", "01") + tlv("26", account) + tlv("52", "0000") + tlv("53", "986");
  if (opts.amountCents && opts.amountCents > 0) p += tlv("54", (opts.amountCents / 100).toFixed(2));
  p += tlv("58", "BR") + tlv("59", clean(opts.name, 25)) + tlv("60", clean(opts.city, 15));
  p += tlv("62", tlv("05", (opts.txid ?? "***").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***"));
  p += "6304";
  return p + crc16(p);
}

export async function pixQrDataUrl(payload: string) {
  return QRCode.toDataURL(payload, { margin: 1, width: 280, color: { dark: "#0A1F5C", light: "#ffffff" } });
}
