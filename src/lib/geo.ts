const valid = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

/** Extrai latitude e longitude de coordenadas digitadas ou de um link do Google Maps. */
export function parseCoords(input: string): { lat: number; lng: number } | null {
  const s = decodeURIComponent(input.trim());
  const pats = [
    /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
    /@(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)/,
    /[?&](?:q|query|ll|destination|center)=(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)/,
    /^(-?\d{1,2}(?:[.]\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:[.]\d+)?)$/,
  ];
  for (const re of pats) {
    const m = s.match(re);
    if (m) {
      const lat = Number(m[1]), lng = Number(m[2]);
      if (valid(lat, lng)) return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
    }
  }
  return null;
}

const SHORT_HOSTS = new Set(["maps.app.goo.gl", "goo.gl", "g.co"]);

/** Resolve links curtos do Google Maps (maps.app.goo.gl) seguindo os redirecionamentos. */
export async function resolveCoords(input: string) {
  const direct = parseCoords(input);
  if (direct) return direct;
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (!SHORT_HOSTS.has(url.hostname)) return null;
  let current = url.toString();
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(current, { redirect: "manual", signal: AbortSignal.timeout(5000), headers: { "User-Agent": "Mozilla/5.0 (MeuCantinho)" } });
      const loc = res.headers.get("location");
      if (!loc) {
        const html = res.status === 200 ? (await res.text()).slice(0, 200_000) : "";
        return parseCoords(html.match(/https:\/\/www\.google\.[^"'\s]+\/maps[^"'\s]+/)?.[0] ?? "") ?? null;
      }
      current = new URL(loc, current).toString();
      const c = parseCoords(current);
      if (c) return c;
    } catch {
      return null;
    }
  }
  return null;
}

export function mapsSearchUrl(q: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
