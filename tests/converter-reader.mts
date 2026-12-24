// Test-only excerpt from Nick's XLS to ESX Converter, src/lib/sketch.ts.
// Native geometry and dimension reader. No project data or packaging code.
export type Pt = { x: number; y: number };
const attrs = (tag: string) => {
  const o: Record<string, string> = {};
  for (const m of tag.matchAll(/([\w-]+)="([^"]*)"/g)) o[m[1]!] = m[2]!;
  return o;
};
const unesc = (s: string) => s.replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&apos;", "'").replaceAll("&amp;", "&");
const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** Coordinate units per foot observed in a verified native sample (4" wall = 508). Version-specific, re-validated per file. */
export const NATIVE_UNITS_PER_FT = 1524;

export type NativeRoom = {
  id: string; name: string; key: string;
  /** Parent room id for a subroom (mainRoomID ≠ 0); subrooms use key GRP0 and map to the parent's group. */
  parentId: string; group: string;
  /** Native SKETCHLEVEL name (or "Level n") containing the room's vertices. */
  level: string;
  closed: boolean; vertexIds: string[];
  /** Traced outline in feet (centerline), only when units aren't unsupported and every vertex resolved. */
  points: Pt[] | null;
  /** Centerline polygon area in SF — NOT the printed floor SF (wall thickness/subroom/opening rules differ). */
  centerlineSf: number | null;
  ceilingFt: number | null;
  /** Native group measurements (DIM_VARS_SUM: F/C/W SF, PF/PC LF, V CF). Main rooms only — group totals already include subrooms. */
  dims: NativeDims | null;
  problems: string[];
};
export type NativeDims = { F?: number; C?: number; W?: number; PF?: number; PC?: number; V?: number };
export function groupDims(xml: string) {
  const out = new Map<string, NativeDims>();
  const stack: { name: string; id: string }[] = [];
  for (const m of xml.matchAll(/<(\/?)([A-Za-z_][\w.-]*)\b([^>]*?)(\/?)>/g)) {
    const [, close, name, rest, self] = m;
    if (close) { const k = stack.map((x) => x.name).lastIndexOf(name!); if (k >= 0) stack.length = k; continue; }
    if (name === "DIM_VARS_SUM") {
      const dim = stack[stack.length - 1], grp = stack[stack.length - 2];
      if (dim?.name === "DIM" && grp?.name === "GROUP" && !out.has(grp.id)) {
        const a = attrs(`<x ${rest}>`); const d: NativeDims = {};
        for (const k of ["F", "C", "W", "PF", "PC", "V"] as const) if (a[k] !== undefined && a[k] !== "" && Number.isFinite(Number(a[k]))) d[k] = Number(a[k]);
        out.set(grp.id, d);
      }
    }
    if (!self) stack.push({ name: name!, id: name === "GROUP" ? attrs(`<x ${rest}>`)["id"] ?? "" : "" });
  }
  return out;
}
export type NativeSketch = {
  present: boolean;
  counts: Record<string, number>;
  levels: number;
  rooms: NativeRoom[];
  roofs: number;
  openings: { id: string; wallId: string; kind: "unknown"; attrs: string[] }[];
  /** Wall centerlines in feet for preview; shared = used by 2+ rooms; opening = wall carries an opening (position along it not parsed). */
  wallSegs: { a: Pt; b: Pt; shared: boolean; opening: boolean; level: string }[];
  /** Native SKETCHLEVEL order (name or index), from vertex containment. */
  levelNames: string[];
  units: { perFt: number; status: "verified" | "unverified" | "unsupported"; note: string };
  /** Every SKETCH* element in document order, verbatim — equal signature ⇒ geometry unchanged. */
  signature: string;
};

const num = (id: string | undefined) => (id ?? "").replace(/^\D+/, "");
const ids = (v: string | undefined) => (v ?? "").trim().split(/\s+/).filter(Boolean).map(num);

/** Trace one closed cycle through walls (edges a–b); every vertex must have degree 2. */
export function traceCycle(edges: [string, string][]): { closed: boolean; order: string[]; why: string } {
  if (!edges.length) return { closed: false, order: [], why: "no walls" };
  const adj = new Map<string, string[]>();
  for (const [a, b] of edges) { adj.set(a, [...(adj.get(a) ?? []), b]); adj.set(b, [...(adj.get(b) ?? []), a]); }
  const bad = [...adj].filter(([, n]) => n.length !== 2);
  if (bad.length) return { closed: false, order: [], why: `vertex degree ≠ 2 at ${bad.length} point(s)` };
  const start = edges[0]![0];
  const order = [start];
  let prev = "", cur = start;
  for (;;) {
    const nb = adj.get(cur)!;
    const next = nb[0] !== prev ? nb[0]! : nb[1]!;
    if (next === start) break;
    if (order.includes(next)) return { closed: false, order, why: "walls form more than one loop" };
    order.push(next); prev = cur; cur = next;
  }
  return order.length === adj.size ? { closed: true, order, why: "" } : { closed: false, order, why: "walls form more than one loop" };
}

export function nativeSketch(xml: string): NativeSketch {
  const counts: Record<string, number> = {};
  for (const m of xml.matchAll(/<(SKETCH\w*)\b/g)) counts[m[1]!] = (counts[m[1]!] ?? 0) + 1;
  const pool = (xml.match(/<COORDINATE3\b[^>]*>([^<]*)<\/COORDINATE3>/)?.[1] ?? "").trim().split(/\s+/).filter(Boolean).map(Number);
  const vert = new Map<string, { x: number; y: number }>();
  for (const m of xml.matchAll(/<SKETCHLEVELVERTEX\b[^>]*>/g)) {
    const a = attrs(m[0]); const i = Number(a["vertex"]);
    if (Number.isInteger(i) && pool.length >= i * 3 + 3) vert.set(num(a["id"]), { x: pool[i * 3]!, y: pool[i * 3 + 1]! });
  }
  const vLevel = new Map<string, string>(); const levelNames: string[] = [];
  [...xml.matchAll(/<SKETCHLEVEL\b([^>]*)>([\s\S]*?)<\/SKETCHLEVEL>/g)].forEach((m, i) => {
    const la = attrs(`<x ${m[1]}>`); const name = unesc(la["name"] || la["desc"] || "") || `Level ${i + 1}`;
    levelNames.push(name);
    for (const v of m[2]!.matchAll(/<SKETCHLEVELVERTEX\b[^>]*>/g)) vLevel.set(num(attrs(v[0])["id"]), name);
  });
  const walls = new Map<string, { a: string; b: string; height: number }>();
  for (const m of xml.matchAll(/<SKETCHWALL\b[^>]*>/g)) {
    const a = attrs(m[0]); const v = ids(a["vertexIDs"]);
    walls.set(num(a["id"]), { a: v[0] ?? "", b: v[1] ?? "", height: Number(a["wallHeight"]) });
  }
  const openings: NativeSketch["openings"] = [];
  for (const m of xml.matchAll(/<SKETCHWALL\b([^>]*)>([\s\S]*?)<\/SKETCHWALL>/g)) {
    const wid = num(attrs(`<x ${m[1]}>`)["id"]);
    for (const o of m[2]!.matchAll(/<SKETCHWALLOPENING\b[^>]*>/g)) { const oa = attrs(o[0]); openings.push({ id: oa["id"] ?? "", wallId: wid, kind: "unknown", attrs: Object.keys(oa) }); }
  }
  if (openings.length < (counts["SKETCHWALLOPENING"] ?? 0))
    for (const o of xml.matchAll(/<SKETCHWALLOPENING\b[^>]*>/g)) { const oa = attrs(o[0]); if (!openings.some((x) => x.id === (oa["id"] ?? ""))) openings.push({ id: oa["id"] ?? "", wallId: "", kind: "unknown", attrs: Object.keys(oa) }); }
  const raw = [...xml.matchAll(/<SKETCHROOM\b[^>]*>/g)].map((m, i) => ({ a: attrs(m[0]), i }));
  // Unit factor: wall height (coordinate units) ÷ room ceiling height (feet).
  const ratios: number[] = [];
  const rooms: NativeRoom[] = raw.map(({ a, i }) => {
    const id = num(a["id"]) || `${i + 1}`;
    const problems: string[] = [];
    const wl = ids(a["wallIDs"]).map((w) => walls.get(w));
    if (wl.some((w) => !w)) problems.push("references a missing wall");
    const cyc = traceCycle(wl.filter((w): w is NonNullable<typeof w> => !!w).map((w) => [w.a, w.b]));
    if (!cyc.closed) problems.push(`outline not closed: ${cyc.why}`);
    const ceil = Number(a["ceilingHeight"]);
    const h = wl.find((w) => w && w.height > 0)?.height;
    if (ceil > 0 && h) ratios.push(h / ceil);
    let area: number | null = null;
    const pts = cyc.order.map((v) => vert.get(v));
    if (cyc.closed && pts.every(Boolean)) {
      let s2 = 0;
      pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length]!; s2 += p!.x * q.y - q.x * p!.y; });
      area = Math.abs(s2) / 2;
    } else if (cyc.closed) problems.push("vertex coordinates missing");
    const parent = num(a["mainRoomID"]);
    return { id, name: unesc(a["grpDesc"] || a["dimCustGrpName"] || ""), key: a["key"] ?? "", parentId: parent && parent !== "0" ? parent : "", group: a["key"] ?? "",
      closed: cyc.closed, vertexIds: cyc.order, centerlineSf: area, ceilingFt: ceil > 0 ? ceil : null, level: vLevel.get(cyc.order[0] ?? "") ?? "", dims: null as NativeDims | null, points: (cyc.closed && pts.every(Boolean) ? pts : null) as Pt[] | null, problems };
  });
  for (const r of rooms) if (r.parentId) r.group = rooms.find((p) => p.id === r.parentId)?.key ?? (r.problems.push("parent room not found"), "");
  const gdesc = new Map([...xml.matchAll(/<GROUP\b[^>]*>/g)].map((m) => { const g = attrs(m[0]); return [g["id"] ?? "", unesc(g["desc"] ?? "")] as const; }));
  const groups = new Set(gdesc.keys());
  // Identity: @grpDesc / @dimCustGrpName, else GROUP@desc via key (subrooms: parent group). SKETCHLABEL text is display-only.
  for (const r of rooms) if (!r.name && r.group) r.name = gdesc.get(r.group) ?? "";
  const gd = groupDims(xml);
  for (const r of rooms) if (!r.parentId) r.dims = gd.get(r.key) ?? null;
  for (const r of rooms) if (!r.parentId && r.key && !groups.has(r.key)) r.problems.push(`linked group ${r.key} not found`);
  let units: NativeSketch["units"];
  if (!ratios.length) units = { perFt: NATIVE_UNITS_PER_FT, status: "unverified", note: "No wall/ceiling heights to check units against." };
  else if (ratios.every((x) => Math.abs(x - NATIVE_UNITS_PER_FT) < 2)) units = { perFt: NATIVE_UNITS_PER_FT, status: "verified", note: "Wall heights match ceiling heights at 1524 units/ft." };
  else units = { perFt: NATIVE_UNITS_PER_FT, status: "unsupported", note: "Wall heights don't match ceiling heights at 1524 units/ft — unsupported sketch version; areas not shown." };
  const f2 = NATIVE_UNITS_PER_FT ** 2;
  for (const r of rooms) r.centerlineSf = units.status === "unsupported" || r.centerlineSf === null ? null : Math.round((r.centerlineSf / f2) * 100) / 100;
  const ok = units.status !== "unsupported";
  const ft = (p: Pt) => ({ x: p.x / NATIVE_UNITS_PER_FT, y: p.y / NATIVE_UNITS_PER_FT });
  for (const r of rooms) r.points = ok && r.points ? r.points.map(ft) : null;
  const use = new Map<string, number>();
  for (const { a } of raw) for (const w of ids(a["wallIDs"])) use.set(w, (use.get(w) ?? 0) + 1);
  const opWalls = new Set(openings.map((o) => o.wallId).filter(Boolean));
  const wallSegs: NativeSketch["wallSegs"] = [];
  if (ok) for (const [id, w] of walls) {
    const A = vert.get(w.a), B = vert.get(w.b);
    if (A && B && use.has(id)) wallSegs.push({ a: ft(A), b: ft(B), shared: (use.get(id) ?? 0) > 1, opening: opWalls.has(id), level: vLevel.get(w.a) ?? "" });
  }
  const sig: string[] = [];
  for (const m of xml.matchAll(/<(SKETCH\w*)\b[^>]*\/>|<(SKETCH\w*)\b[^>]*>[\s\S]*?<\/\2>/g)) sig.push(m[0]);
  for (const m of xml.matchAll(/<DIM\b[^>]*\/>|<DIM\b[^>]*>[\s\S]*?<\/DIM>/g)) sig.push(m[0]);
  const levels = counts["SKETCHLEVEL"] ?? 0;
  const roofs = Object.entries(counts).filter(([k]) => /ROOF/.test(k)).reduce((n, [, v]) => n + v, 0);
  return { present: Object.keys(counts).length > 0, counts, levels, rooms, roofs, openings, wallSegs, levelNames, units, signature: sig.join("\n") };
}

