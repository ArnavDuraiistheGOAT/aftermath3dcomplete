// Live natural-disaster feeds: NASA EONET (wildfires, storms, volcanoes, floods) + USGS earthquakes (M4.5+, past week).
export type EventKind = "wildfire" | "storm" | "volcano" | "flood" | "earthquake";
export interface LiveEvent { id: string; title: string; kind: EventKind; lat: number; lon: number; date: string; url?: string; mag?: number; source: string }

export const KIND_COLOR: Record<EventKind, string> = { wildfire: "#F97316", storm: "#38BDF8", volcano: "#EF4444", flood: "#2DD4BF", earthquake: "#FACC15" };
export const KIND_LABEL: Record<EventKind, string> = { wildfire: "Wildfire", storm: "Severe storm", volcano: "Volcano", flood: "Flood", earthquake: "Earthquake" };
const EONET: Record<string, EventKind> = { wildfires: "wildfire", severeStorms: "storm", volcanoes: "volcano", floods: "flood" };

async function json(url: string, ms = 10000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); }
}

export async function fetchLiveEvents(): Promise<LiveEvent[]> {
  const [eonet, usgs] = await Promise.all([
    json("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=120"),
    json("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson"),
  ]);
  const out: LiveEvent[] = [];
  for (const e of eonet?.events ?? []) {
    const kind = EONET[e.categories?.[0]?.id]; const g = e.geometry?.[e.geometry.length - 1];
    if (!kind || !g || g.type !== "Point") continue;
    out.push({ id: e.id, title: e.title, kind, lat: g.coordinates[1], lon: g.coordinates[0], date: g.date, url: e.sources?.[0]?.url, source: "NASA EONET" });
  }
  for (const f of usgs?.features ?? []) {
    const [lon, lat] = f.geometry.coordinates;
    out.push({ id: f.id, title: f.properties.title, kind: "earthquake", lat, lon, date: new Date(f.properties.time).toISOString(), url: f.properties.url, mag: f.properties.mag, source: "USGS" });
  }
  return out;
}
