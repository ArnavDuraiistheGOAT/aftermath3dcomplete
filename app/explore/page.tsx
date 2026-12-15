"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, ExternalLink } from "lucide-react";
import { EVENTS, NEIGHBORHOODS, Neighborhood, applyHazard, customCityNeighborhood } from "@/data/neighborhoodPacks";
import { fetchLiveAt } from "@/lib/api";
import { LiveEvent, EventKind, KIND_COLOR, KIND_LABEL, fetchLiveEvents } from "@/lib/liveEvents";
import { nearestTarget } from "@/components/EarthGlobe";

const EarthGlobe = dynamic(() => import("@/components/EarthGlobe"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-cyan">Loading Earth…</div> });
const ExplorerWorkspace = dynamic(() => import("@/components/ExplorerWorkspace"), { ssr: false });

type Sel = { type: "site"; n: Neighborhood } | { type: "event"; e: LiveEvent } | { type: "point"; lat: number; lon: number };
// Which preset hazard physics to apply when a live event is explored at street level (modeled, not observed damage).
const PRESET: Partial<Record<EventKind, string>> = { wildfire: "maui-lahaina", storm: "ian-fmb", flood: "hel-asheville" };

export default function ExplorePage() {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [feed, setFeed] = useState("Loading live disaster feeds…");
  const [sel, setSel] = useState<Sel | null>(null);
  const [miss, setMiss] = useState("");
  const [loading, setLoading] = useState(false);
  const [entered, setEntered] = useState<{ key: number; mode: "disaster" | "elnino"; zoneId?: string; override?: Neighborhood; note: string } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchLiveEvents().then((ev) => { setEvents(ev); setFeed(ev.length ? `${ev.length} live events (NASA EONET + USGS M4.5+ quakes)` : "Live feeds unavailable: showing archived disasters only"); });
  }, []);

  const where = sel?.type === "site" ? sel.n : sel?.type === "event" ? sel.e : sel;
  const focus = where ? { lat: where.lat, lon: where.lon } : null;
  const pick = (s: Sel) => { setSel(s); setMiss(""); setEntered(null); };
  const onEarth = (lat: number, lon: number) => {
    const t = nearestTarget(lat, lon, events);
    if (t.km < 250) return pick(t.type === "site" ? { type: "site", n: t.n } : { type: "event", e: t.e });
    pick({ type: "point", lat, lon });
  };

  const enter = async () => {
    if (!sel) return;
    setLoading(true); setMiss("");
    const lat = (where as { lat: number }).lat, lon = (where as { lon: number }).lon;
    const live = await fetchLiveAt(lat, lon);
    const label = sel.type === "site" ? sel.n.name : sel.type === "event" ? sel.e.title : `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
    const preset = sel.type === "site" && sel.n.hazard !== "elnino" ? sel.n.id : sel.type === "event" ? PRESET[sel.e.kind] : undefined;
    let out: { mode: "disaster" | "elnino"; zoneId?: string; override?: Neighborhood; note: string };
    if (preset && live) out = { mode: "disaster", zoneId: preset, override: applyHazard(live, preset), note: "Real OpenStreetMap footprints and addresses. Damage is modeled from this hazard type, not observed." };
    else if (preset) out = { mode: "disaster", zoneId: preset, note: "Backend offline: showing the archived block-level model." };
    else if (live) out = { mode: "elnino", override: live, note: "Real OpenStreetMap footprints and addresses. Use the surge and rain sliders to simulate flood risk." };
    else if (sel.type === "site") out = { mode: "elnino", zoneId: sel.n.id, note: "Backend offline: showing the built-in model." };
    else { setMiss("No mapped buildings found here (ocean, wilderness, or the live-data backend is offline)."); setLoading(false); return; }
    if (!live && sel.type !== "site" && preset) out.override = undefined;
    setEntered({ key: Date.now(), ...out, override: out.override ?? (live ? undefined : sel.type === "point" ? customCityNeighborhood(label, lat, lon) : undefined) });
    setLoading(false);
    setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth" }), 80);
  };

  const ev = sel?.type === "site" ? EVENTS.find((e) => e.id === sel.n.eventId) : null;
  return (
    <main className="min-h-screen bg-void">
      <header className="flex items-center gap-4 border-b border-white/10 bg-[#0B0F19]/90 px-4 py-3">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-slate-300 hover:text-white"><ArrowLeft className="h-4 w-4" /> Home</Link>
        <h1 className="font-semibold">Aftermath3D · Earth</h1>
        <span className="hidden text-xs text-slate-400 sm:block">{feed}</span>
        <Link href="/how-it-works" className="ml-auto text-sm text-cyan hover:underline">How it works</Link>
      </header>

      <div className="grid h-[74vh] min-h-[520px] lg:grid-cols-[1fr_390px]">
        <div className="relative">
          <EarthGlobe events={events} selectedKey={sel?.type === "site" ? sel.n.id : sel?.type === "event" ? sel.e.id : null} focus={focus}
            pin={sel?.type === "point" ? sel : null} onPickSite={(n) => pick({ type: "site", n })} onPickEvent={(e) => pick({ type: "event", e })} onClickEarth={onEarth} />
          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-3 gap-y-1 rounded bg-black/55 px-2 py-1 text-xs text-slate-300">
            {(Object.keys(KIND_COLOR) as EventKind[]).map((k) => <span key={k}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: KIND_COLOR[k] }} />{KIND_LABEL[k]}</span>)}
            <span>Pulsing = archived disaster</span>
          </div>
        </div>

        <aside className="overflow-y-auto border-t border-white/10 bg-[#0B0F19]/95 p-4 lg:border-l lg:border-t-0">
          {sel ? (
            <div className="space-y-3">
              {sel.type === "site" && ev && <span className="rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: ev.accent, color: ev.accent }}>{ev.name} · {ev.year}</span>}
              {sel.type === "event" && <span className="rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: KIND_COLOR[sel.e.kind], color: KIND_COLOR[sel.e.kind] }}>Live · {KIND_LABEL[sel.e.kind]}</span>}
              {sel.type === "point" && <span className="rounded-full border border-white/30 px-2 py-0.5 text-xs text-slate-300">Any location</span>}
              <h2 className="text-2xl font-bold leading-tight">{sel.type === "site" ? sel.n.name : sel.type === "event" ? sel.e.title : "Explore this spot"}</h2>
              <p className="text-xs text-slate-400">{(where as { lat: number }).lat.toFixed(3)}°, {(where as { lon: number }).lon.toFixed(3)}°{sel.type === "event" && ` · ${new Date(sel.e.date).toLocaleDateString()}`}</p>
              <p className="text-slate-300">
                {sel.type === "site" ? sel.n.blurb : sel.type === "event" ? `Reported by ${sel.e.source}${sel.e.mag ? ` · magnitude ${sel.e.mag}` : ""}.` : "Pick any place on Earth to load its real buildings and test flood risk."}
              </p>
              {sel.type === "event" && sel.e.url && <a href={sel.e.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-cyan hover:underline">Source <ExternalLink className="h-3 w-3" /></a>}
              <button onClick={enter} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan px-4 py-2.5 font-semibold text-[#041016] hover:bg-cyan-glow disabled:opacity-60">
                {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Loading real buildings…</> : sel.type === "event" ? "Model this hazard on nearby homes" : "Enter the neighborhood in 3D"}
              </button>
              {miss && <p className="text-sm text-crimson">{miss}</p>}
              {sel.type === "site" && (
                <div className="flex flex-wrap gap-1.5">{NEIGHBORHOODS.filter((n) => n.eventId === sel.n.eventId && n.id !== sel.n.id).map((n) => (
                  <button key={n.id} onClick={() => pick({ type: "site", n })} className="rounded-md bg-white/5 px-2.5 py-1 text-sm text-slate-300 hover:bg-white/10">{n.name}</button>))}</div>
              )}
              <p className="rounded-lg border border-amber/40 bg-amber/10 p-2 text-xs text-amber">Damage levels and repair costs are modeled estimates, not inspections of any property. The events on the globe are real; house-level impact is simulated.</p>
            </div>
          ) : (
            <div className="space-y-3 text-slate-300">
              <h2 className="text-xl font-semibold">Pick anywhere on Earth</h2>
              <p>Dots are real disasters happening now. Pulsing dots are archived events with full neighborhoods. Click a dot, or any spot on the globe, and enter its streets in 3D.</p>
              <ul className="space-y-1 text-sm">{EVENTS.filter((e) => e.hazard !== "elnino").map((e) => <li key={e.id} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: e.accent }} />{e.name} ({e.year})</li>)}</ul>
            </div>
          )}
        </aside>
      </div>

      <div ref={ref} className="mx-auto max-w-[1600px] px-3 pb-20 pt-6">
        {entered && (
          <div className="overflow-hidden rounded-2xl border border-cyan/40 bg-[#0B0F19]/90 shadow-cyanGlow">
            <p className="px-4 py-2 text-sm text-cyan">{entered.note}</p>
            <ExplorerWorkspace key={entered.key} initialMode={entered.mode} initialZoneId={entered.zoneId} override={entered.override} />
          </div>
        )}
      </div>
    </main>
  );
}
