// Evidence graph: deterministic seeded force-style layout. Pure, no DOM.
import { RELATION_TYPES, RELATION_STYLES } from './constants.js';

/** Small seeded PRNG (mulberry32). @param {number} seed @returns {() => number} */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build nodes and edges. Edges that point at missing records or at themselves are dropped.
 * Layout starts on a circle with seeded jitter and runs a fixed number of relaxation steps.
 * @param {object[]} records
 * @param {object[]} relations
 * @param {{width?: number, height?: number, iterations?: number, seed?: number}} [opts]
 * @returns {{nodes: {id: string, title: string, x: number, y: number, degree: number}[], edges: {id: string, from: string, to: string, type: string, dash: string, note?: string}[], width: number, height: number}}
 */
export function buildGraph(records, relations, opts = {}) {
  const width = opts.width ?? 800;
  const height = opts.height ?? 600;
  const iterations = opts.iterations ?? 120;
  const rand = seededRandom(opts.seed ?? 1);
  const sorted = [...records].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const ids = new Set(sorted.map((r) => r.id));
  const edges = [...relations]
    .filter((r) => ids.has(r.fromId) && ids.has(r.toId) && r.fromId !== r.toId && RELATION_TYPES.includes(r.type))
    .sort((a, b) => String(a.id).localeCompare(String(b.id)))
    .map((r) => ({ id: r.id, from: r.fromId, to: r.toId, type: r.type, dash: RELATION_STYLES[r.type].dash, ...(r.note ? { note: r.note } : {}) }));
  const degree = new Map(sorted.map((r) => [r.id, 0]));
  for (const e of edges) { degree.set(e.from, degree.get(e.from) + 1); degree.set(e.to, degree.get(e.to) + 1); }
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.35;
  const nodes = sorted.map((r, i) => {
    const angle = (2 * Math.PI * i) / Math.max(sorted.length, 1);
    return { id: r.id, title: r.title, x: cx + radius * Math.cos(angle) + (rand() - 0.5) * 10, y: cy + radius * Math.sin(angle) + (rand() - 0.5) * 10, degree: degree.get(r.id) };
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const k = Math.sqrt((width * height) / Math.max(nodes.length, 1)) * 0.6;
  for (let step = 0; step < iterations; step += 1) {
    const cool = 1 - step / iterations;
    const force = new Map(nodes.map((n) => [n.id, { x: 0, y: 0 }]));
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i]; const b = nodes[j];
        let dx = a.x - b.x; let dy = a.y - b.y;
        let d = Math.hypot(dx, dy);
        if (d < 0.01) { dx = 0.01 * (i + 1); dy = 0.01; d = Math.hypot(dx, dy); }
        const rep = (k * k) / d;
        force.get(a.id).x += (dx / d) * rep; force.get(a.id).y += (dy / d) * rep;
        force.get(b.id).x -= (dx / d) * rep; force.get(b.id).y -= (dy / d) * rep;
      }
    }
    for (const e of edges) {
      const a = byId.get(e.from); const b = byId.get(e.to);
      const dx = a.x - b.x; const dy = a.y - b.y;
      const d = Math.max(Math.hypot(dx, dy), 0.01);
      const att = (d * d) / k;
      force.get(a.id).x -= (dx / d) * att; force.get(a.id).y -= (dy / d) * att;
      force.get(b.id).x += (dx / d) * att; force.get(b.id).y += (dy / d) * att;
    }
    for (const n of nodes) {
      const f = force.get(n.id);
      f.x += (cx - n.x) * 0.05; f.y += (cy - n.y) * 0.05;
      const mag = Math.max(Math.hypot(f.x, f.y), 0.01);
      const move = Math.min(mag, 20 * cool + 1);
      n.x += (f.x / mag) * move; n.y += (f.y / mag) * move;
      n.x = Math.min(width - 20, Math.max(20, n.x)); n.y = Math.min(height - 20, Math.max(20, n.y));
    }
  }
  for (const n of nodes) { n.x = Math.round(n.x * 100) / 100; n.y = Math.round(n.y * 100) / 100; }
  return { nodes, edges, width, height };
}

/**
 * Neighbors of a node with the connecting edge, in either direction.
 * @param {{nodes: object[], edges: object[]}} graph
 * @param {string} id
 * @returns {{node: object, edge: object, direction: 'out'|'in'}[]}
 */
export function neighbors(graph, id) {
  const out = [];
  for (const e of graph.edges) {
    if (e.from === id) out.push({ node: graph.nodes.find((n) => n.id === e.to), edge: e, direction: 'out' });
    else if (e.to === id) out.push({ node: graph.nodes.find((n) => n.id === e.from), edge: e, direction: 'in' });
  }
  return out.filter((x) => x.node);
}

/**
 * Text alternative: one line per edge, sorted, for the keyboard navigable list.
 * @param {{nodes: object[], edges: object[]}} graph
 * @returns {string[]}
 */
export function describeEdges(graph) {
  const title = new Map(graph.nodes.map((n) => [n.id, n.title]));
  return graph.edges.map((e) => `${title.get(e.from)} ${e.type.toLowerCase()} ${title.get(e.to)}`).sort((a, b) => a.localeCompare(b, 'en'));
}
