import { ITEM, ITEMS } from './items.js';
// kind, id, seconds, inputs, outputs, waste units per craft, unlock tech (null = from the start)
const T = [
  // --- smelting: furnace / smelter / industrial smelter share these
  ['smelt', 'copper_ingot', 2.4, { copper_ore: 1 }, { copper_ingot: 1 }, .12],
  ['smelt', 'iron_ingot', 2.4, { iron_ore: 1 }, { iron_ingot: 1 }, .12],
  ['smelt', 'glass', 3, { sand: 2 }, { glass: 1 }, .1, 'glassworks'],
  ['smelt', 'cement', 3, { limestone: 2 }, { cement: 1 }, .25, 'masonry'],
  ['esmelt', 'steel', 4, { iron_ingot: 2, coal: 1 }, { steel: 1 }, .4, 'steelmaking'],
  ['esmelt', 'aluminum', 4, { bauxite: 2 }, { aluminum: 1 }, .5, 'light_metals'],
  ['esmelt', 'nickel', 4, { nickel_ore: 1 }, { nickel: 1 }, .35, 'light_metals'],
  ['esmelt', 'zinc', 4, { zinc_ore: 1 }, { zinc: 1 }, .35, 'light_metals'],
  ['esmelt', 'scrap_steel', 4, { scrap: 2 }, { steel: 1 }, .1, 'recycling'],
  ['ismelt', 'silver', 4, { silver_ore: 1 }, { silver: 1 }, .5, 'precious_metals'],
  ['ismelt', 'gold', 4, { gold_ore: 1 }, { gold: 1 }, .5, 'precious_metals'],
  ['ismelt', 'titanium', 6, { titanium_ore: 2, coal: 1 }, { titanium: 1 }, .8, 'titanium_works'],
  ['ismelt', 'magnet', 6, { rare_earth: 1, iron_ingot: 1 }, { magnet: 1 }, .8, 'magnetics'],
  ['crush', 'gravel', 1.5, { stone: 1 }, { gravel: 1 }, .04],
  ['crush', 'sand', 2, { gravel: 1 }, { sand: 3 }, .04, 'masonry'],
  ['press', 'iron_plate', 2, { iron_ingot: 1 }, { iron_plate: 1 }, .05],
  ['press', 'casing', 3, { plastic: 1 }, { casing: 1 }, .1, 'plastics'],
  ['press', 'aluminum_sheet', 3, { aluminum: 1 }, { aluminum_sheet: 1 }, .05, 'light_metals'],
  ['roll', 'roll_plate', 2, { iron_ingot: 2 }, { iron_plate: 2 }, .08, 'rolling'],
  ['roll', 'roll_sheet', 2, { aluminum: 2 }, { aluminum_sheet: 2 }, .08, 'light_metals'],
  ['roll', 'steel_beam', 5, { steel: 2, zinc: 1 }, { steel_beam: 1 }, .15, 'light_metals'],
  ['wire', 'copper_wire', 2, { copper_ingot: 1 }, { copper_wire: 2 }, .04],
  ['chem', 'plastic', 3, { refined_oil: 1, natural_gas: 1 }, { plastic: 2 }, .6, 'plastics'],
  ['chem', 'chemicals', 3, { natural_gas: 1, water: 2 }, { chemicals: 2 }, .7, 'chemistry'],
  ['chem', 'lithium', 4, { lithium_ore: 1, chemicals: 1 }, { lithium: 1 }, .7, 'lithium_cells'],
  ['chem', 'uranium', 8, { uranium_ore: 3, chemicals: 1 }, { uranium: 1 }, 2, 'nuclear'],
  ['oil', 'refined_oil', 3, { crude_oil: 2 }, { refined_oil: 2 }, .6, 'oil_refining'],
  ['oil', 'cracking', 4, { crude_oil: 2, water: 1 }, { refined_oil: 1, natural_gas: 2 }, .6, 'cracking'],
  ['purify', 'silicon', 3, { sand: 2 }, { silicon: 1 }, .2, 'silicon'],
  ['purify', 'pure_water', 2, { water: 1 }, { pure_water: 1 }, .1, 'silicon'],
  ['gear', 'gear', 2.5, { iron_plate: 1 }, { gear: 1 }, .05],
  ['gear', 'steel_gear', 3, { steel: 1 }, { gear: 3 }, .08, 'steelmaking'],
  ['assemble', 'mech_component', 3, { gear: 2, iron_plate: 1 }, { mech_component: 1 }, .08],
  ['assemble', 'concrete', 3, { cement: 1, gravel: 2, water: 1 }, { concrete: 2 }, .2, 'masonry'],
  ['elec', 'elec_component', 3, { copper_wire: 2, iron_plate: 1 }, { elec_component: 1 }, .08],
  ['elec', 'adv_electronics', 6, { circuit_board: 2, elec_component: 2, silver: 1 }, { adv_electronics: 1 }, .3, 'adv_electronics'],
  ['pcb', 'circuit_board', 4, { elec_component: 2, glass: 1 }, { circuit_board: 1 }, .25],
  ['battery', 'battery_zinc', 4, { zinc: 1, copper_ingot: 1 }, { battery_cell: 1 }, .3],
  ['battery', 'battery_li', 4, { lithium: 1, nickel: 1, chemicals: 1 }, { battery_cell: 4 }, .5, 'lithium_cells'],
  ['battery', 'battery_pack', 6, { battery_cell: 4, casing: 1, elec_component: 1 }, { battery_pack: 1 }, .3, 'lithium_cells'],
  ['motor', 'motor', 4, { mech_component: 1, copper_wire: 3, steel: 1 }, { motor: 1 }, .15],
  ['robot', 'robot', 10, { motor: 3, circuit_board: 2, mech_component: 2 }, { robot: 1 }, .5],
  ['robot', 'vehicle', 14, { motor: 2, battery_pack: 2, steel_beam: 3, aluminum_sheet: 4 }, { vehicle: 1 }, 1, 'electric_vehicles'],
  ['robot', 'precision_robot', 16, { robot: 1, magnet: 2, titanium: 2, processor: 1 }, { precision_robot: 1 }, 1, 'precision_engineering'],
  ['advasm', 'prefab', 6, { concrete: 3, steel_beam: 1, glass: 1 }, { prefab: 1 }, .3],
  ['advasm', 'device', 8, { adv_electronics: 1, casing: 2, battery_cell: 1 }, { device: 1 }, .4, 'adv_electronics'],
  ['advasm', 'solar_module', 8, { silicon: 3, glass: 2, silver: 1, aluminum_sheet: 1 }, { solar_module: 1 }, .4, 'solar'],
  ['advasm', 'computer', 12, { processor: 2, adv_electronics: 2, casing: 2 }, { computer: 1 }, .6, 'computing'],
  ['advasm', 'fuel_rod', 12, { uranium: 2, titanium: 1 }, { fuel_rod: 1 }, 1, 'nuclear'],
  ['semi', 'wafer', 4, { silicon: 2, pure_water: 1 }, { wafer: 1 }, .3],
  ['semi', 'semiconductor', 5, { wafer: 1, chemicals: 1 }, { semiconductor: 2 }, .5],
  ['semi', 'processor', 8, { semiconductor: 3, gold: 1 }, { processor: 1 }, .6, 'computing'],
  ['recycle', 'waste_scrap', 4, { waste: 3 }, { scrap: 2 }, 0],
  ['recycle', 'waste_gravel', 3, { waste: 3 }, { gravel: 2 }, 0],
  ['treat', 'treat', 3, { waste: 4 }, {}, 0],
  // laboratories turn time (and optionally samples) into research points
  ['lab', 'basic_research', 4, {}, {}, .05, null, 2],
  ['lab', 'mech_research', 8, { mech_component: 1 }, {}, .1, 'applied_science', 14],
  ['lab', 'circuit_research', 8, { circuit_board: 1 }, {}, .1, 'electronics_lab', 34],
  ['lab', 'cpu_research', 8, { processor: 1 }, {}, .1, 'computing', 190],
];
const NAMES = {
  scrap_steel: 'Steel from scrap', roll_plate: 'Iron plate (rolled)', roll_sheet: 'Aluminum sheet (rolled)', cracking: 'Oil cracking',
  steel_gear: 'Steel gears', battery_zinc: 'Zinc battery cell', battery_li: 'Lithium battery cell', waste_scrap: 'Metal recovery',
  waste_gravel: 'Aggregate recovery', treat: 'Neutralize waste', basic_research: 'Basic research', mech_research: 'Mechanical studies',
  circuit_research: 'Electronics studies', cpu_research: 'Computing studies',
};
export const RECIPES = {};
export const BY_KIND = {};
for (const [kind, id, time, i, o, waste, tech = null, rp = 0] of T) {
  const ins = Object.entries(i).map(([k, q]) => [ITEM[k].n, q]);
  const outs = Object.entries(o).map(([k, q]) => [ITEM[k].n, q]);
  const r = { id, kind, time, ins, outs, waste, tech, rp, name: NAMES[id] || ITEM[Object.keys(o)[0]].name };
  RECIPES[id] = r;
  (BY_KIND[kind] ||= []).push(r);
}
// Fixed price model: every step returns input cost * margin + value of the machine time spent.
const VALUE_PER_SEC = {
  smelt: 1.3, esmelt: 2.6, ismelt: 9, crush: 1.2, press: 2, roll: 4, wire: 2, chem: 7, oil: 6, purify: 4, gear: 2.2,
  assemble: 3.4, elec: 3.8, pcb: 5, battery: 6, motor: 9, robot: 24, advasm: 26, semi: 14, recycle: 1.5,
};
const MARGIN = 1.22;
const nice = v => { const p = Math.pow(10, Math.max(-1, Math.floor(Math.log10(v)) - 1)); return +(Math.round(v / p) * p).toFixed(2); };
{ // resolve in dependency order; the first recipe that yields an item defines its price
  ITEM.waste.price = 0; ITEM.scrap.price = 1.5;
  let left = Object.values(RECIPES).filter(r => r.outs.length), moved = true;
  while (left.length && moved) {
    moved = false;
    left = left.filter(r => {
      const out = ITEMS[r.outs[0][0]];
      if (r.ins.some(([n]) => !ITEMS[n].price && ITEMS[n].id !== 'waste')) return true;
      moved = true;
      if (!out.price) {
        const cost = r.ins.reduce((t, [n, q]) => t + ITEMS[n].price * q, 0);
        out.price = nice((cost * MARGIN + r.time * VALUE_PER_SEC[r.kind]) / r.outs[0][1]);
      }
      return false;
    });
  }
}
export const recipesFor = kinds => kinds.flatMap(k => BY_KIND[k] || []);
