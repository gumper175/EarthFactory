import { ITEMS, ITEM } from './items.js';
// get(S) returns progress, `bonus` is a permanent modifier granted when claimed automatically on completion.
const A = [];
const add = (id, name, desc, goal, get, bonus, icon = 'medal', big = false) => A.push({ id, name, desc, goal, get, bonus, icon, big });
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
[10, 250, 2500, 20000].forEach((g, i) => add('tap' + i, 'Prospector ' + roman[i], `Mine by hand ${g.toLocaleString('en-US')} times`, g, S => S.st.taps, { manual: 1.1 }, 'pick'));
[1e3, 1e5, 1e7, 1e9, 1e12, 1e15, 1e20, 1e30, 1e50, 1e100].forEach((g, i) => add('earn' + i, 'Industrialist ' + roman[i], `Earn ${'$1e' + Math.round(Math.log10(g))} in total`, g, S => S.st.earned, { sell: 1.03 }, 'coin', true));
[5, 25, 100, 250, 1000].forEach((g, i) => add('mach' + i, 'Engineer ' + roman[i], `Have ${g} machines running at once`, g, S => S.st.machines, { proc: 1.02 }, 'gear'));
[50, 500, 5000].forEach((g, i) => add('belt' + i, 'Logistician ' + roman[i], `Have ${g} belt tiles in place`, g, S => S.st.belts, { belt: 1.02 }, 'belt'));
[5, 20, 40, 60, 74].forEach((g, i) => add('tech' + i, 'Researcher ' + roman[i], `Know ${g} technologies`, g, S => Object.keys(S.tech).length, { research: 1.05 }, 'flask'));
[2, 4, 6, 8].forEach((g, i) => add('reg' + i, 'Expansion ' + roman[i], `Open ${g} regions`, g, S => S.regions.filter(Boolean).length, { mineYield: 1.03 }, 'globe'));
[100, 1000, 10000, 100000].forEach((g, i) => add('pow' + i, 'Power station ' + roman[i], `Generate ${g >= 1000 ? g / 1000 + ' MW' : g + ' kW'}`, g, S => S.st.powerPeak, { power: 1.03 }, 'bolt'));
[10, 25, 50, 100].forEach((g, i) => add('lvl' + i, 'Master mechanic ' + roman[i], `Raise one machine to level ${g}`, g, S => S.st.bestLevel, { proc: 1.02 }, 'up'));
[1, 5, 20].forEach((g, i) => add('dep' + i, 'Worked out ' + roman[i], `Exhaust ${g} deposit${g > 1 ? 's' : ''}`, g, S => S.st.depleted, { mineYield: 1.02 }, 'ore'));
[1, 10, 50].forEach((g, i) => add('route' + i, 'Dispatcher ' + roman[i], `Complete ${[10, 250, 5000][i]} vehicle deliveries`, [10, 250, 5000][i], S => S.st.deliveries, { transCap: 1.05 }, 'truck'));
[1000, 100000].forEach((g, i) => add('waste' + i, 'Clean hands ' + roman[i], `Recycle or treat ${g.toLocaleString('en-US')} waste`, g, S => S.st.wasteDone, { pollution: .97 }, 'leaf'));
add('bp', 'Copy and paste', 'Place a blueprint', 1, S => S.st.blueprints, { build: .98 }, 'plan');
[1, 7, 30].forEach((g, i) => add('daily' + i, 'Regular ' + roman[i], `Finish ${g * 3} daily challenges`, g * 3, S => S.st.dailies, { sell: 1.03 }, 'calendar'));
[1, 5, 25].forEach((g, i) => add('pres' + i, 'New beginnings ' + roman[i], `Reset for prestige ${g} time${g > 1 ? 's' : ''}`, g, S => S.st.resets, { sell: 1.05 }, 'seal'));
[2, 3, 4, 5, 6].forEach((g, i) => add('layer' + i, 'Higher office ' + roman[i], `Reach prestige layer ${g}`, g, S => S.st.topLayer, { sell: 1.1 }, 'globe'));
const FIRST = ['gear', 'steel', 'circuit_board', 'motor', 'plastic', 'battery_cell', 'robot', 'device', 'processor', 'computer', 'vehicle', 'precision_robot', 'fuel_rod'];
for (const id of FIRST) add('first_' + id, 'First ' + ITEM[id].name.toLowerCase(), `Manufacture 1 ${ITEM[id].name.toLowerCase()}`, 1, S => S.made[ITEM[id].n] || 0, { sell: 1.02 }, 'item:' + id);
export const ACHIEVEMENTS = A;
export const ACH = Object.fromEntries(A.map(a => [a.id, a]));
// Production milestones: every item, every power of ten from 100 units.
export const milestoneLevel = n => n < 100 ? 0 : Math.floor(Math.log10(n)) - 1;
export const milestoneGoal = l => Math.pow(10, l + 2);
export const MILESTONE_BONUS = .005;
export const MILESTONE_ITEMS = ITEMS.filter(i => i.id !== 'waste');
// Daily challenges are picked from the date, so everyone sees a predictable set and none are hidden.
export const DAILY = [
  { id: 'tap', text: g => `Mine by hand ${g} times`, goal: () => 60, get: S => S.st.taps },
  { id: 'build', text: g => `Build ${g} machines`, goal: () => 12, get: S => S.st.built },
  { id: 'level', text: g => `Buy ${g} machine levels`, goal: () => 25, get: S => S.st.levels },
  { id: 'make', text: g => `Manufacture ${g.toLocaleString('en-US')} products`, goal: S => Math.max(150, Math.round((S.st.madeRate || 0) * 900 / 50) * 50), get: S => S.st.crafted },
  { id: 'ore', text: g => `Extract ${g.toLocaleString('en-US')} raw materials`, goal: S => Math.max(200, Math.round((S.st.oreRate || 0) * 900 / 50) * 50), get: S => S.st.extracted },
  { id: 'rp', text: g => `Generate ${g.toLocaleString('en-US')} research points`, goal: S => Math.max(30, Math.round((S.st.rpRate || 0) * 900)), get: S => S.st.rp },
  { id: 'belt', text: g => `Lay ${g} belt tiles`, goal: () => 60, get: S => S.st.beltsLaid },
];
