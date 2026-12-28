// Machine definitions. Costs in $, power in kW at level 1, pollution in units/min while running.
// role: how the simulation treats it. kinds: recipe families it can run. speed: craft speed multiplier.
export const MACHINES = {};
export const MLIST = [];
const M = (id, name, cat, size, cost, tech, o) => { const d = { id, name, cat, size, cost, tech, kw: 0, pol: 0, speed: 1, cap: 1, ...o, n: MLIST.length }; MACHINES[id] = d; MLIST.push(d); };

export const MCATS = [
  ['mining', 'Mining'], ['processing', 'Processing'], ['manufacturing', 'Manufacturing'],
  ['logistics', 'Logistics'], ['transport', 'Transport'], ['power', 'Power'], ['facility', 'Facilities'],
];
// ---- extraction -------------------------------------------------------------------------------
M('drill', 'Basic drill', 'mining', 2, 20, null, { role: 'drill', rate: .5, tier: 1, kw: 4, pol: .4, desc: 'Digs copper, iron, coal, stone, sand and limestone.' });
M('drill_electric', 'Electric drill', 'mining', 2, 220, 'electric_mining', { role: 'drill', rate: 1.1, tier: 2, kw: 14, pol: .6, desc: 'Twice the pace. Also cuts bauxite, nickel and zinc.' });
M('drill_adv', 'Advanced drill', 'mining', 2, 3800, 'advanced_mining', { role: 'drill', rate: 2.4, tier: 3, kw: 45, pol: 1.2, desc: 'Carbide bit for silver, gold, lithium and titanium.' });
M('excavator', 'Excavator', 'mining', 3, 2200, 'bulk_mining', { role: 'drill', rate: 4.2, tier: 1, bulk: true, kw: 70, pol: 2.5, desc: 'Bucket wheel for bulk coal, stone, sand and limestone.' });
M('drill_deep', 'Deep mining drill', 'mining', 3, 36000, 'deep_mining', { role: 'drill', rate: 3.6, tier: 4, thrift: .4, kw: 160, pol: 2, desc: 'Reaches uranium and rare earths. Uses 60% less of the deposit per unit.' });
M('pump_water', 'Water pump', 'mining', 2, 260, 'masonry', { role: 'drill', rate: 2, fluid: 'water', kw: 10, desc: 'Fills water drums. Must overlap a lake.' });
M('pump_oil', 'Oil pump', 'mining', 2, 3000, 'oil_refining', { role: 'drill', rate: 1.2, fluid: 'crude_oil', kw: 30, pol: 2, desc: 'Pumpjack for crude oil seeps.' });
M('gas_extractor', 'Gas extractor', 'mining', 2, 2600, 'gas_extraction', { role: 'drill', rate: 1.2, fluid: 'natural_gas', kw: 26, pol: 1.2, desc: 'Captures natural gas from vents.' });
// ---- processing -------------------------------------------------------------------------------
M('crusher', 'Stone crusher', 'processing', 2, 90, 'crushing', { role: 'maker', kinds: ['crush'], kw: 12, pol: .8, desc: 'Breaks stone into gravel, then sand.' });
M('furnace', 'Furnace', 'processing', 2, 45, null, { role: 'maker', kinds: ['smelt'], pol: 2, auto: true, desc: 'Burns its own fuel. Needs no electricity but smokes heavily.' });
M('smelter', 'Smelter', 'processing', 2, 380, 'electric_smelting', { role: 'maker', kinds: ['smelt', 'esmelt'], speed: 2, kw: 22, pol: 1.4, auto: true, desc: 'Electric arc. Twice as fast, makes steel and light metals.' });
M('smelter_ind', 'Industrial smelter', 'processing', 3, 16000, 'precious_metals', { role: 'maker', kinds: ['smelt', 'esmelt', 'ismelt'], speed: 4.5, kw: 95, pol: 3, auto: true, desc: 'High volume furnace for every metal, including titanium.' });
M('press', 'Metal press', 'processing', 2, 110, null, { role: 'maker', kinds: ['press'], kw: 10, pol: .3, desc: 'Stamps ingots into plates and plastic into casings.' });
M('rolling_mill', 'Rolling mill', 'processing', 2, 1900, 'rolling', { role: 'maker', kinds: ['roll'], speed: 1.8, kw: 36, pol: .6, desc: 'Continuous plate, sheet and beam production.' });
M('wire_mill', 'Wire drawing machine', 'processing', 2, 150, 'wire_drawing', { role: 'maker', kinds: ['wire'], kw: 10, pol: .2, desc: 'Draws copper ingots into wire.' });
M('chem_refinery', 'Chemical refinery', 'processing', 3, 5200, 'chemistry', { role: 'maker', kinds: ['chem'], kw: 60, pol: 4, desc: 'Makes chemicals, plastic, lithium carbonate and reactor fuel.' });
M('oil_refinery', 'Oil refinery', 'processing', 3, 6800, 'oil_refining', { role: 'maker', kinds: ['oil'], kw: 80, pol: 6, desc: 'Distils crude oil. Cracking also yields natural gas.' });
M('purifier', 'Purification plant', 'processing', 2, 1500, 'silicon', { role: 'maker', kinds: ['purify'], kw: 26, pol: .5, desc: 'Purifies silicon from sand and cleans water.' });
// ---- manufacturing ----------------------------------------------------------------------------
M('gear_maker', 'Gear manufacturer', 'manufacturing', 2, 200, null, { role: 'maker', kinds: ['gear'], kw: 12, pol: .3, desc: 'Cuts gears from plates or steel.' });
M('assembler', 'Assembler', 'manufacturing', 2, 420, 'assembly', { role: 'maker', kinds: ['assemble'], kw: 18, pol: .3, desc: 'Combines parts into mechanical components or concrete.' });
M('electronics', 'Electronics manufacturer', 'manufacturing', 2, 520, 'electronics', { role: 'maker', kinds: ['elec'], kw: 22, pol: .3, desc: 'Electrical components and advanced electronics.' });
M('pcb_maker', 'Circuit board manufacturer', 'manufacturing', 2, 900, 'circuit_boards', { role: 'maker', kinds: ['pcb'], kw: 26, pol: .8, desc: 'Etches circuit boards on glass laminate.' });
M('motor_maker', 'Motor manufacturer', 'manufacturing', 2, 2400, 'motors', { role: 'maker', kinds: ['motor'], kw: 30, pol: .4, desc: 'Winds copper wire into electric motors.' });
M('battery_maker', 'Battery manufacturer', 'manufacturing', 2, 2800, 'batteries', { role: 'maker', kinds: ['battery'], kw: 32, pol: 1, desc: 'Zinc cells, lithium cells and battery packs.' });
M('assembler_adv', 'Advanced assembler', 'manufacturing', 3, 14000, 'advanced_assembly', { role: 'maker', kinds: ['assemble', 'advasm'], speed: 1.6, kw: 85, pol: .8, desc: 'Finished electronics, computers, solar modules and prefabs.' });
M('robot_station', 'Robotic manufacturing station', 'manufacturing', 3, 24000, 'robotics', { role: 'maker', kinds: ['robot'], kw: 110, pol: 1, desc: 'Builds industrial robots and electric vehicles.' });
M('semi_fab', 'Semiconductor fabrication machine', 'manufacturing', 3, 32000, 'semiconductors', { role: 'maker', kinds: ['semi'], kw: 150, pol: 2, desc: 'Clean room for wafers, semiconductors and processors.' });
// ---- logistics --------------------------------------------------------------------------------
M('belt', 'Conveyor belt', 'logistics', 1, 1, null, { role: 'belt', tiered: true, flat: true, fixed: true, desc: 'Carries items in the arrow direction.' });
M('splitter', 'Conveyor splitter', 'logistics', 1, 25, 'splitting', { role: 'split', tiered: true, fixed: true, desc: 'Shares items evenly between three exits.' });
M('merger', 'Conveyor merger', 'logistics', 1, 25, 'splitting', { role: 'merge', tiered: true, fixed: true, desc: 'Takes turns between up to three incoming belts.' });
M('sorter', 'Sorting machine', 'logistics', 1, 60, 'sorting', { role: 'sort', tiered: true, fixed: true, desc: 'Selected item goes straight on, the rest go sideways.' });
M('underground', 'Underground conveyor', 'logistics', 1, 40, 'undergrounds', { role: 'under', tiered: true, flat: true, fixed: true, desc: 'Entry and exit pair. Crosses under up to 5 tiles.' });
M('container', 'Storage container', 'logistics', 2, 160, 'storage', { role: 'store', store: 400, desc: 'Buffers 400 items of any kind.' });
M('warehouse', 'Warehouse', 'logistics', 3, 3500, 'warehousing', { role: 'store', store: 6000, desc: 'Buffers 6,000 items of any kind.' });
M('seller', 'Automatic seller', 'logistics', 2, 25, null, { role: 'sell', sell: 1.5, price: 1, kw: 2, desc: 'Sells anything delivered to it at list price.' });
M('depot', 'Shipping depot', 'logistics', 3, 1800, 'shipping', { role: 'sell', sell: 8, price: 1.25, batch: 24, kw: 12, desc: 'Ships crates of 24 by road and earns 25% above list price.' });
// ---- transport hubs ---------------------------------------------------------------------------
M('loading_station', 'Loading station', 'transport', 3, 1200, 'trucking', { role: 'hub', vehicle: 'truck', store: 200, kw: 6, desc: 'Truck stop. Trucks haul goods across one region.' });
M('drone_port', 'Drone port', 'transport', 2, 9000, 'drones', { role: 'hub', vehicle: 'drone', store: 80, kw: 8, desc: 'Drones fly light loads quickly over any obstacle.' });
M('rail_terminal', 'Rail terminal', 'transport', 3, 18000, 'rail', { role: 'hub', vehicle: 'train', store: 1600, kw: 25, desc: 'Freight trains carry bulk loads within or between regions.' });
M('harbor', 'Cargo harbor', 'transport', 3, 60000, 'shipping_lanes', { role: 'hub', vehicle: 'ship', store: 8000, water: true, kw: 40, desc: 'Ships move huge loads between harbors. Must touch water.' });
M('airfield', 'Cargo airfield', 'transport', 3, 250000, 'air_freight', { role: 'hub', vehicle: 'plane', store: 1200, kw: 80, desc: 'Aircraft link any two regions quickly, at a high energy cost.' });
// ---- power ------------------------------------------------------------------------------------
M('mast', 'Utility mast', 'power', 2, 0, null, { role: 'gen', gen: 60, pole: 9, wire: 9, fixed: true, hidden: true, desc: 'The town grid connection. Small, permanent and free.' });
M('pole', 'Power pole', 'power', 1, 6, null, { role: 'pole', pole: 4, wire: 8, fixed: true, desc: 'Powers machines within 4 tiles and links to poles within 8.' });
M('generator', 'Power generator', 'power', 2, 120, null, { role: 'gen', gen: 50, pol: 3, desc: 'Diesel set with its own tank. Dirty but simple.' });
M('coal_plant', 'Coal power plant', 'power', 3, 2600, 'coal_power', { role: 'gen', gen: 420, fuel: { coal: .4 }, pol: 9, desc: 'Burns 0.4 coal per second at full load.' });
M('gas_plant', 'Gas power plant', 'power', 3, 12000, 'gas_power', { role: 'gen', gen: 900, fuel: { natural_gas: .4 }, pol: 4, desc: 'Burns 0.4 natural gas per second. Cleaner than coal.' });
M('solar', 'Solar panel', 'power', 2, 700, 'solar', { role: 'gen', gen: 45, desc: 'Steady clean power. Day and night are cosmetic.' });
M('wind', 'Wind turbine', 'power', 2, 1500, 'wind', { role: 'gen', gen: 110, spacing: 5, desc: 'Clean power. Loses 15% for each turbine within 5 tiles.' });
M('hydro', 'Hydroelectric generator', 'power', 3, 9000, 'hydro', { role: 'gen', gen: 650, water: true, desc: 'Clean power. Must touch water.' });
M('nuclear', 'Nuclear reactor', 'power', 3, 400000, 'nuclear', { role: 'gen', gen: 9000, fuel: { fuel_rod: .008, pure_water: .25 }, desc: 'Consumes fuel rods and purified water. Enormous output.' });
M('battery', 'Battery storage', 'power', 2, 800, 'grid_storage', { role: 'battery', kj: 24000, io: 200, desc: 'Stores 24 MJ. Charges on surplus, discharges on shortage.' });
M('transformer', 'Transformer', 'power', 2, 600, 'transformers', { role: 'trafo', trafo: 1000, desc: 'Raises the load limit of its network by 1 MW.' });
// ---- facilities -------------------------------------------------------------------------------
M('lab', 'Research laboratory', 'facility', 3, 320, null, { role: 'maker', kinds: ['lab'], kw: 16, desc: 'Produces research points. Samples make it far more productive.' });
M('recycler', 'Recycling plant', 'facility', 3, 2400, 'recycling', { role: 'maker', kinds: ['recycle'], kw: 40, pol: .5, desc: 'Turns industrial waste into scrap metal or gravel.' });
M('treatment', 'Waste treatment facility', 'facility', 3, 1600, 'waste_treatment', { role: 'maker', kinds: ['treat'], kw: 30, scrub: 14, desc: 'Neutralizes waste and scrubs 14 pollution per minute.' });

export const BELT_TIERS = [
  { name: 'Standard', speed: 1.6, cost: 1, tech: null },
  { name: 'Fast', speed: 3.2, cost: 6, tech: 'fast_belts' },
  { name: 'Express', speed: 5.4, cost: 40, tech: 'express_belts' },
  { name: 'Maglev', speed: 9, cost: 400, tech: 'maglev_belts' },
];
export const SPACING = 1 / 3; // distance between items on a belt, in tiles
export const LEVEL_COST = { base: .45, growth: 1.13 };
// Machines gain +12% speed per level and a jump at each milestone; every milestone changes the sprite.
export const MILESTONES = [10, 25, 50];
export const levelSpeed = lv => (1 + .12 * (lv - 1)) * (lv >= 50 ? 2 : lv >= 25 ? 1.5 : lv >= 10 ? 1.2 : 1);
export const levelPower = lv => 1 + .07 * (lv - 1);
export const visualTier = lv => (lv >= 50 ? 3 : lv >= 25 ? 2 : lv >= 10 ? 1 : 0);

export const VEHICLES = {
  truck: { name: 'Truck', cap: 40, speed: 5, load: 3, kw: 6, cost: 400, perTile: 0, local: true, hub: 'loading_station', desc: 'Drives around machines on the ground.' },
  drone: { name: 'Cargo drone', cap: 12, speed: 12, load: 1, kw: 18, cost: 2500, perTile: 0, local: true, hub: 'drone_port', desc: 'Straight line flight, light loads.' },
  train: { name: 'Freight train', cap: 400, speed: 9, load: 8, kw: 90, cost: 14000, perTile: 60, local: true, inter: true, hub: 'rail_terminal', desc: 'Heavy loads on an elevated line. Track costs $60 per tile.' },
  ship: { name: 'Cargo ship', cap: 3000, speed: 5, load: 20, kw: 160, cost: 90000, perTile: 0, inter: true, hub: 'harbor', desc: 'Slowest and largest. Harbor to harbor.' },
  plane: { name: 'Cargo airplane', cap: 260, speed: 40, load: 5, kw: 700, cost: 240000, perTile: 0, inter: true, hub: 'airfield', desc: 'Fast links between any two regions.' },
};
