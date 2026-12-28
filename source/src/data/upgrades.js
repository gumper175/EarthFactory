// Global upgrades. Each purchased level applies `mods` through eff(level).
const pct = v => '+' + (Math.round((v - 1) * 1000) / 10) + '%';
const less = v => '-' + (Math.round((1 - v) * 1000) / 10) + '%';
export const UPGRADES = [
  { id: 'manual', name: 'Manual mining strength', icon: 'pick', base: 15, g: 1.55, key: 'manual', eff: l => 1 + l * .6 + (l > 10 ? (l - 10) * .6 : 0), show: pct, desc: 'More ore per tap.' },
  { id: 'mine_speed', name: 'Mining speed', icon: 'drill', base: 150, g: 1.32, key: 'mineSpeed', eff: l => 1 + l * .08, show: pct, desc: 'All drills, pumps and extractors.' },
  { id: 'mine_yield', name: 'Mining yield', icon: 'ore', base: 600, g: 1.45, key: 'mineYield', eff: l => 1 + l * .05, show: pct, desc: 'Extra units per unit taken from a deposit.' },
  { id: 'proc_speed', name: 'Processing speed', icon: 'gear', base: 250, g: 1.32, key: 'proc', eff: l => 1 + l * .07, show: pct, desc: 'Every processing and manufacturing machine.' },
  { id: 'productivity', name: 'Production efficiency', icon: 'target', base: 5000, g: 1.6, max: 40, key: 'yield', eff: l => l * .015, show: v => '+' + (v * 100).toFixed(1) + '% output', desc: 'Bonus products from the same inputs.' },
  { id: 'belt_speed', name: 'Conveyor speed', icon: 'belt', base: 400, g: 1.7, max: 20, key: 'belt', eff: l => 1 + l * .05, show: pct, desc: 'All belts, splitters and undergrounds.' },
  { id: 'trans_cap', name: 'Transportation capacity', icon: 'truck', base: 3000, g: 1.5, key: 'transCap', eff: l => 1 + l * .12, show: pct, desc: 'Load size of every vehicle.', tech: 'trucking' },
  { id: 'energy', name: 'Energy efficiency', icon: 'bolt', base: 800, g: 1.55, max: 30, key: 'energy', eff: l => Math.pow(.97, l), show: less, desc: 'Lower electricity draw for all machines.' },
  { id: 'storage', name: 'Storage capacity', icon: 'crate', base: 300, g: 1.4, key: 'storage', eff: l => 1 + l * .15, show: pct, desc: 'Machine buffers, containers and warehouses.' },
  { id: 'recycle', name: 'Recycling efficiency', icon: 'recycle', base: 2500, g: 1.5, key: 'recycle', eff: l => 1 + l * .1, show: pct, desc: 'Faster recycling and treatment, stronger scrubbing.', tech: 'waste_treatment' },
  { id: 'clean', name: 'Emission filters', icon: 'leaf', base: 900, g: 1.55, max: 30, key: 'pollution', eff: l => Math.pow(.96, l), show: less, desc: 'Less pollution from every machine.', tech: 'emission_control' },
  { id: 'research', name: 'Research production', icon: 'flask', base: 1200, g: 1.5, key: 'research', eff: l => 1 + l * .1, show: pct, desc: 'More points from every laboratory.' },
  { id: 'sell', name: 'Selling value', icon: 'coin', base: 500, g: 1.42, key: 'sell', eff: l => Math.pow(1.06, l), show: pct, big: true, desc: 'Compounding bonus on everything sold.' },
  { id: 'auto', name: 'Automation controller', icon: 'chip', base: 20000, g: 6, max: 5, key: 'auto', eff: l => l, show: v => v ? 'up to level ' + v * 10 : 'off', desc: 'Raises machine levels by itself using spare cash.', tech: 'control_systems' },
];
export const UPG = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
export const EVENTS = [
  { id: 'rush', name: 'Rush orders', dur: 90, mods: { sell: 2 }, text: 'Everything sells for double.', icon: 'coin' },
  { id: 'vein', name: 'Rich vein', dur: 120, mods: { mineYield: 2 }, text: 'Mining yields double.', icon: 'ore' },
  { id: 'shift', name: 'Peak performance', dur: 120, mods: { proc: 1.5 }, text: 'Manufacturing runs 50% faster.', icon: 'gear' },
  { id: 'idea', name: 'Research breakthrough', dur: 120, mods: { research: 3 }, text: 'Laboratories produce triple points.', icon: 'flask' },
  { id: 'sale', name: 'Supplier discount', dur: 90, mods: { build: .7 }, text: 'Construction costs 30% less.', icon: 'hat' },
  { id: 'express', name: 'Clear roads', dur: 120, mods: { transCap: 1.5, belt: 1.3 }, text: 'Vehicles carry 50% more, belts run 30% faster.', icon: 'truck' },
];
