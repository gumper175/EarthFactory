import { hashStr, rng } from '../core/rng.js';
// Skill: max levels, cost(l) in the layer currency, mods(l) applied while owned, flags read by the simulation.
// `x` marks an exclusive group: only one skill of a group can be owned at a time (free respec on reset).
const S = (id, name, max, cost, desc, o = {}) => ({ id, name, max, cost, desc, req: [], ...o });
const NAMED = [
  {
    name: 'Industrial Prestige', cur: 'Seals', icon: 'seal', color: '#ffbd32',
    blurb: 'Hand the plant to investors and start again with a better reputation.',
    src: 'Money earned this run', need: 1e6, pow: .38,
    skills: [
      S('premium', 'Trusted brand', 25, l => l + 1, l => `Selling value x${(1.25 ** l).toFixed(2)}`, { mods: l => ({ sell: 1.25 ** l }) }),
      S('heritage', 'Seed capital', 8, l => 1 + l, l => l ? `Start each run with $${(200 * 6 ** l).toLocaleString('en-US')}` : 'Start each run with cash', { start: l => 200 * 6 ** l }),
      S('veteran', 'Veteran crew tools', 5, l => 1 + l, l => `Manual mining x${2 ** l}`, { mods: l => ({ manual: 2 ** l }) }),
      S('tooling', 'Better tooling', 15, l => 2 + l, l => `Mining speed +${15 * l}%`, { req: ['veteran'], mods: l => ({ mineSpeed: 1 + .15 * l }) }),
      S('lines', 'Tuned lines', 15, l => 2 + l, l => `Processing speed +${12 * l}%`, { req: ['premium'], mods: l => ({ proc: 1 + .12 * l }) }),
      S('memory', 'Retained research', 4, l => 4 * (l + 1), l => l ? `Keep technologies costing up to ${[0, 50, 300, 2000, 10000][l]} RP` : 'Keep cheap technologies after a reset', { req: ['heritage'], keep: l => [0, 50, 300, 2000, 10000][l] }),
      S('foreman', 'Automatic foreman', 1, () => 8, () => 'Automation controller works from the start of every run', { req: ['lines'], flag: 'foreman' }),
      S('rush', 'Loyal customers', 3, l => 5 + 5 * l, l => `Positive events arrive ${30 * l}% sooner`, { req: ['premium'], flag: 'events' }),
      S('bulk', 'Doctrine: bulk exporter', 1, () => 12, () => 'Raw materials and metals sell for x3', { req: ['premium'], x: 'doctrine', flag: 'bulk' }),
      S('luxury', 'Doctrine: premium goods', 1, () => 12, () => 'Finished products sell for x2', { req: ['premium'], x: 'doctrine', flag: 'luxury' }),
      S('science', 'Doctrine: research house', 1, () => 12, () => 'Laboratories produce x3, sales -20%', { req: ['premium'], x: 'doctrine', mods: () => ({ research: 3, sell: .8 }) }),
    ],
  },
  {
    name: 'Corporate Expansion', cur: 'Shares', icon: 'share', color: '#55c9ff',
    blurb: 'Float the company. Seals turn into shares and regions become divisions.',
    src: 'Seals earned since the last flotation', need: 150, pow: .5,
    skills: [
      S('holdings', 'Holdings', 10, l => 1 + l, l => `Selling value +${10 * l}% per unlocked region`, { flag: 'holdings' }),
      S('charter', 'Land charter', 3, l => 1 + l, l => `Start with ${3 + 2 * l}x${3 + 2 * l} land parcels, land costs -${20 * l}%`, { flag: 'charter' }),
      S('franchise', 'Franchise', 4, l => 2 + 2 * l, l => l ? `Start with the first ${l + 1} regions open` : 'Start with more regions open', { req: ['charter'], flag: 'franchise' }),
      S('policy', 'Division policy', 1, () => 3, () => 'Unlocks a policy for every region: mining, production, export or science, +50% there', { req: ['holdings'], flag: 'policy' }),
      S('autolab', 'Research office', 1, () => 3, () => 'Queues the cheapest available technology by itself', { flag: 'autolab' }),
      S('fleet', 'Fleet contracts', 5, l => 2 + l, l => `Vehicles carry x${(1.4 ** l).toFixed(2)} and travel ${15 * l}% faster`, { req: ['franchise'], mods: l => ({ transCap: 1.4 ** l, transSpeed: 1 + .15 * l }) }),
      S('goodwill', 'Goodwill', 20, l => 2 + l, l => `Seals gained x${(1 + .4 * l).toFixed(1)}`, { req: ['holdings'], gain: 0, mods: l => ({ gain0: 1 + .4 * l }) }),
    ],
  },
  {
    name: 'Engineering Mastery', cur: 'Schematics', icon: 'plan', color: '#65f58a',
    blurb: 'Rebuild everything from first principles and push machines past their rating.',
    src: 'Shares earned since the last rebuild', need: 60, pow: .5,
    skills: [
      S('overclock', 'Overclocking', 3, l => 1 + 2 * l, l => l ? `Machines can run at up to ${100 + 50 * l}% for extra power` : 'Unlocks an overclock setting on every machine', { flag: 'overclock' }),
      S('precision', 'Precision tooling', 10, l => 1 + l, l => `Production efficiency +${4 * l}%`, { mods: l => ({ yield: .04 * l }) }),
      S('grid', 'High voltage grid', 6, l => 1 + l, l => `Generators x${(1.4 ** l).toFixed(2)}, network load limit x${2 ** l}`, { mods: l => ({ power: 1.4 ** l, trafo: 2 ** l }) }),
      S('buffers', 'Deep buffers', 5, l => 1 + l, l => `Storage x${2 ** l}`, { mods: l => ({ storage: 2 ** l }) }),
      S('conveyors', 'Conveyor mastery', 5, l => 2 + l, l => `Belts +${20 * l}% speed`, { req: ['buffers'], mods: l => ({ belt: 1 + .2 * l }) }),
      S('ipo', 'Shareholder trust', 20, l => 2 + l, l => `Shares gained x${(1 + .4 * l).toFixed(1)}`, { req: ['precision'], mods: l => ({ gain1: 1 + .4 * l }) }),
    ],
  },
  {
    name: 'Industrial Revolution', cur: 'Turbines', icon: 'turbine', color: '#ff7a18',
    blurb: 'Reinvent how industry works. Machines start experienced and grand projects begin.',
    src: 'Schematics earned since the last revolution', need: 40, pow: .5,
    skills: [
      S('retool', 'Standard parts', 8, l => 1 + l, l => `New machines are delivered at level ${1 + 5 * l}`, { flag: 'retool' }),
      S('veins', 'Deep surveys', 10, l => 1 + l, l => `Deposits hold x${2 ** l} material`, { flag: 'veins' }),
      S('mega', 'Grand projects', 1, () => 3, () => 'Unlocks endless grand projects, each +25% to selling, research and speed', { flag: 'mega' }),
      S('tempo', 'Higher tempo', 10, l => 2 + l, l => `Mining and processing x${(1.25 ** l).toFixed(2)}`, { req: ['retool'], mods: l => ({ mineSpeed: 1.25 ** l, proc: 1.25 ** l }) }),
      S('lean', 'Lean production', 5, l => 1 + l, l => `Waste and pollution -${Math.round((1 - .75 ** l) * 100)}%`, { mods: l => ({ waste: .75 ** l, pollution: .75 ** l }) }),
      S('drafts', 'Open drafts', 20, l => 2 + l, l => `Schematics gained x${(1 + .4 * l).toFixed(1)}`, { req: ['veins'], mods: l => ({ gain2: 1 + .4 * l }) }),
    ],
  },
  {
    name: 'Global Manufacturing', cur: 'Accords', icon: 'globe', color: '#c58bff',
    blurb: 'Every plant on Earth works to one standard: yours.',
    src: 'Turbines earned since the last accord', need: 30, pow: .5,
    skills: [
      S('treaty', 'Trade treaty', 10, l => 1 + l, l => `Selling value x${10 ** l}`, { mods: l => ({ sell: 10 ** l }) }),
      S('dividend', 'Dividends', 4, l => 2 + 2 * l, l => l ? `Gain ${5 * l}% of pending Seals every minute without resetting` : 'Collect Seals without resetting', { flag: 'dividend' }),
      S('supply', 'World supply', 10, l => 1 + l, l => `Town grid connections give +${l} MW in every region`, { flag: 'supply' }),
      S('standard', 'World standard', 20, l => 2 + l, l => `Currency of every lower layer x${(1.5 ** l).toFixed(2)}`, { req: ['treaty'], mods: l => ({ gain0: 1.5 ** l, gain1: 1.5 ** l, gain2: 1.5 ** l, gain3: 1.5 ** l }) }),
    ],
  },
];
// Layers beyond the named five are generated from the layer number, so the ladder never ends.
const PRE = ['Joint', 'Allied', 'Grand', 'Prime', 'United', 'Eternal', 'Supreme', 'Universal'], POST = ['Consortium', 'Federation', 'Syndicate', 'Union', 'League', 'Compact'];
const CUR = ['Charters', 'Mandates', 'Emblems', 'Medals', 'Crests', 'Banners'], COL = ['#ff8d8d', '#8dffd8', '#ffe28d', '#a7b8ff', '#ffa7ec', '#b9ff8d'];
const gen = [];
function generate(n) {
  const r = rng(hashStr('layer' + n)), k = n - NAMED.length, pow = n - 3;
  const pre = PRE[k % PRE.length], post = POST[(k * 5 + 1) % POST.length], tier = Math.floor(k / PRE.length);
  const sell = 10 ** Math.min(200, pow * 2), up = 1.2 + r() * .3, lab = 2 + Math.floor(r() * 3);
  const lower = l => { const m = {}; for (let i = 0; i < n; i++) m['gain' + i] = (1.5 + pow * .1) ** l; return m; };
  return {
    name: `${pre} ${post}${tier ? ' ' + (tier + 1) : ''}`, cur: CUR[k % CUR.length] + (k >= CUR.length ? ' ' + (Math.floor(k / CUR.length) + 1) : ''), icon: ['seal', 'share', 'plan', 'turbine', 'globe'][k % 5], color: COL[k % COL.length],
    blurb: `Layer ${n + 1}. A wider agreement between everything you have built.`, src: `${layer(n - 1).cur} earned since the last ${post.toLowerCase()}`, need: 25 + 5 * k, pow: .5,
    skills: [
      S('g_sell', 'Shared markets', 50, l => 1 + l, l => `Selling value x${sell.toExponential(0)} per level (level ${l})`, { mods: l => ({ sell: sell ** l }) }),
      S('g_tempo', 'Shared methods', 20, l => 1 + l, l => `Mining and processing x${(up ** l).toFixed(2)}`, { mods: l => ({ mineSpeed: up ** l, proc: up ** l }) }),
      S('g_lab', 'Shared science', 20, l => 1 + l, l => `Research x${lab ** l}`, { mods: l => ({ research: lab ** l }) }),
      S('g_gain', 'Shared credit', 50, l => 2 + l, l => `Currency of all lower layers x${((1.5 + pow * .1) ** l).toFixed(2)}`, { req: ['g_sell'], mods: lower }),
    ],
  };
}
export function layer(n) {
  if (n < NAMED.length) return NAMED[n];
  return gen[n] ||= generate(n);
}
export const NAMED_LAYERS = NAMED.length;
