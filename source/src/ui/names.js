import { REGIONS } from '../data/regions.js';
// Stations get short stable names: type letter plus their order in the region.
export function hubName(G, reg, id, long) { const R = G.S.regions[reg], e = R?.ents.get(id); if (!e) return 'missing'; let n = 0; for (const h of R.ents.values()) if (h.d === e.d) { n++; if (h === e) break; } return `${e.d.name} ${n}` + (long ? `, ${REGIONS[reg].name}` : ''); }
export const routeName = (G, r) => `${hubName(G, ...r.a, r.a[0] !== r.b[0])} to ${hubName(G, ...r.b, r.a[0] !== r.b[0])}`;
