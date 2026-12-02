// 5 Hand-Crafted Atmospheric Levels for DARK TUNNEL (G0247)

export const TILE_SIZE = 48;

export const LEVELS = [
  {
    id: 1,
    code: 'L1',
    name: 'THE ENTRANCE',
    subtitle: 'Collapsed Platform G0247',
    objective: 'Find the Maintenance Key and unlock the East Exit Gate.',
    batteryDrainRate: 1.45,
    ambientLight: 0.06,
    hasMonster: false,
    phantomWhispers: true,
    itemsNeeded: ['Maintenance Key'],
    puzzleType: null,
    notes: [
      {
        id: 'note_1_1',
        title: 'LOG #01 // SHIFT FOREMAN',
        text: 'Power failed across Sector G0247 at 03:14. Emergency crews evacuated upward, leaving the service gate locked.\n\nIf anyone is still down here: watch your flashlight charge. Spare cells were left near the old rail siding. Whatever is scratching behind the north bulkhead... keep quiet.'
      },
      {
        id: 'note_1_2',
        title: 'SCRATCHED WARNING',
        text: 'DO NOT RUN ON WET FLOORS.\nIT HEARS THE SPLASHES EVEN THROUGH CONCRETE.'
      }
    ],
    // 24 x 14
    map: [
      '########################',
      '#P..F...#.....B...N#...#',
      '#.......#..~.......#...#',
      '#..W..==#====S=====#.K.#',
      '#.....#.#..........#...#',
      '###.###.#.###..###.###.#',
      '#B..N...C...F....~.....#',
      '#.......#..........#####',
      '#..L....#..~~~~....#...#',
      '#.......#..~..~....D.W.#',
      '#..===..#..~B.~....#.E.#',
      '#.......#..........#...#',
      '#..................#...#',
      '########################'
    ],
    keyNames: ['Maintenance Key'],
    monsterWaypoints: []
  },
  {
    id: 2,
    code: 'L2',
    name: 'THE WHISPERS',
    subtitle: 'Flooded Service Corridor',
    objective: 'Collect 2 Copper Fuses and power the Fuse Box to open the exit.',
    batteryDrainRate: 1.75,
    ambientLight: 0.045,
    hasMonster: true,
    monsterSpeed: 88,
    monsterChaseSpeed: 146,
    monsterVisionRange: 175,
    monsterHearingScale: 0.85,
    phantomWhispers: true,
    itemsNeeded: ['Fuse', 'Fuse'],
    puzzleType: 'fuse_box',
    notes: [
      {
        id: 'note_2_1',
        title: 'LOG #04 // ACOUSTICS TECH',
        text: 'The whispers are not radio interference. When you hold still and LISTEN, you can tell which tunnel branch the breathing comes from.\n\nTwo copper fuses blew in the north and south storerooms. Relay configuration for the magnetic gate: [ON] [OFF] [ON].'
      },
      {
        id: 'note_2_2',
        title: 'TORN MEMO',
        text: 'When the light is off, it struggles to spot you. Slip into a locker or dark corner if footsteps draw near.'
      }
    ],
    // 28 x 16
    map: [
      '############################',
      '#P..F....#....K...#...B....#',
      '#........#..~.....#........#',
      '#..N..L..#........#..A..S..#',
      '#........#..====..#........#',
      '###.######........######.###',
      '#.....~......C......~......#',
      '#.W...~..###..###...~...L..#',
      '#........#..M...#..........#',
      '#..B.....#......#..N....H..#',
      '#........#..S...#..........#',
      '###.###..###..###..#########',
      '#..K..#...........Z#.......#',
      '#..A..#..~~~~~~~~..#.......#',
      '#.....F......B.....D...E...#',
      '############################'
    ],
    keyNames: ['Fuse', 'Fuse'],
    monsterWaypoints: [
      { tx: 12, ty: 8 },
      { tx: 12, ty: 12 },
      { tx: 17, ty: 12 },
      { tx: 20, ty: 6 },
      { tx: 8, ty: 6 }
    ]
  },
  {
    id: 3,
    code: 'L3',
    name: 'THE HUNTER',
    subtitle: 'Maintenance Yards & Lockers',
    objective: 'Recover the Yard Key, evade the Stalker, and reach the Blast Door.',
    batteryDrainRate: 1.95,
    ambientLight: 0.035,
    hasMonster: true,
    monsterSpeed: 102,
    monsterChaseSpeed: 168,
    monsterVisionRange: 205,
    monsterHearingScale: 1.05,
    phantomWhispers: true,
    itemsNeeded: ['Yard Key'],
    puzzleType: null,
    notes: [
      {
        id: 'note_3_1',
        title: 'LOG #09 // SECURITY',
        text: 'It hunts by vibration and beam reflection. Sprinting draws it across two junctions. If it saw your flashlight, kill the beam, break line-of-sight, and hide inside a locker.'
      },
      {
        id: 'note_3_2',
        title: 'MAINTENANCE ORDER',
        text: 'Yard Key left inside the East Locker Bay. Medkit stored near the central checkpoint rail.'
      }
    ],
    // 30 x 18
    map: [
      '##############################',
      '#P...F...#........#....B.....#',
      '#........#..L..A..#..........#',
      '#..N..W..#........#..==S===..#',
      '#........#........#..........#',
      '###.###..###.###..###.###.####',
      '#...B....~..........~........#',
      '#.L......~..F..C....~....L...#',
      '#.....######..#######........#',
      '#.....#.............#..H.....#',
      '#..A..#..M....S.....#........#',
      '#.....#.............#....K...#',
      '###.###...######..############',
      '#.......~.....#........#.....#',
      '#..===..~..B..#..N..A..#..W..#',
      '#.......~.....#........D..E..#',
      '#..L..........#..F.....#.....#',
      '##############################'
    ],
    keyNames: ['Yard Key'],
    monsterWaypoints: [
      { tx: 10, ty: 10 },
      { tx: 16, ty: 10 },
      { tx: 23, ty: 6 },
      { tx: 20, ty: 14 },
      { tx: 10, ty: 16 },
      { tx: 4, ty: 6 }
    ]
  },
  {
    id: 4,
    code: 'L4',
    name: 'TOTAL DARKNESS',
    subtitle: 'The Blackout Sector',
    objective: 'Battery drains rapidly! Use Sound Detection and solve the Breaker Panel (2→4→1→3).',
    batteryDrainRate: 3.1,
    ambientLight: 0.018,
    hasMonster: true,
    monsterSpeed: 108,
    monsterChaseSpeed: 176,
    monsterVisionRange: 215,
    monsterHearingScale: 1.2,
    phantomWhispers: true,
    itemsNeeded: [],
    puzzleType: 'breaker_sequence',
    notes: [
      {
        id: 'note_4_1',
        title: 'LOG #12 // BLACKOUT PROTOCOL',
        text: 'EM surge is bleeding flashlight cells dry. Do NOT keep your beam lit continuously. Toggle LISTEN, track the monster breathing in stereo, and move in darkness between flicks of light.'
      },
      {
        id: 'note_4_2',
        title: 'ENGINEER NOTE',
        text: 'Routing panel sequence for emergency blast door: 2 -> 4 -> 1 -> 3. Watch for puddles—every splash echoes.'
      }
    ],
    // 32 x 18
    map: [
      '################################',
      '#P..N...#......#.......#...B...#',
      '#.......#..~~..#..L....#.......#',
      '#..A....#..~~..#.......#..==S..#',
      '#.......#......#.......#.......#',
      '###.###.###..###.###.###.###.###',
      '#....B......~.....C.....~......#',
      '#.W......###.#####.###..~...L..#',
      '#........#....M......#.........#',
      '#..===...#..S.....~..#....H....#',
      '#........#........~..#.........#',
      '###.###..###.###..#..###.#######',
      '#......~.....#....#......#.....#',
      '#..L...~..B..#..N.#..A..Z#.....#',
      '#......~.....#...........#.....#',
      '#..S.........#..~~~~.....D..E..#',
      '#.......A....#...........#.....#',
      '################################'
    ],
    keyNames: [],
    monsterWaypoints: [
      { tx: 14, ty: 8 },
      { tx: 22, ty: 6 },
      { tx: 22, ty: 14 },
      { tx: 14, ty: 15 },
      { tx: 6, ty: 14 },
      { tx: 6, ty: 6 }
    ]
  },
  {
    id: 5,
    code: 'L5',
    name: 'THE LAST EXIT',
    subtitle: 'Sub-Level 04 Escape Shaft',
    objective: 'Collect Sector Key A & B, enter override 2-4-7 at the Exit Lock, and escape!',
    batteryDrainRate: 2.35,
    ambientLight: 0.025,
    hasMonster: true,
    monsterSpeed: 116,
    monsterChaseSpeed: 184,
    monsterVisionRange: 225,
    monsterHearingScale: 1.25,
    phantomWhispers: true,
    itemsNeeded: ['Sector Key A', 'Sector Key B'],
    puzzleType: 'exit_lock',
    notes: [
      {
        id: 'note_5_1',
        title: 'LOG #17 // FINAL ENTRY',
        text: 'The surface elevator shaft is just beyond Sector 04. Two keys are required: one in the North Track Bay, one in the South Vault.\n\nOverride Code: 2 - 4 - 7. Whatever happens, do not stop running once the lift unlocks.'
      },
      {
        id: 'note_5_2',
        title: 'BLOOD-STAINED PAGE',
        text: 'IT SEARCHES THE LOCKERS NOW. DO NOT BREATHE. DO NOT SHINE YOUR LIGHT THROUGH THE VENTS.'
      }
    ],
    // 34 x 20
    map: [
      '##################################',
      '#P..F...#.....B....#......K..#...#',
      '#.......#..L.......#..==S==..#.B.#',
      '#..N.W..#..........#.........#...#',
      '#.......#...====...#....A....#...#',
      '###.###.###.####.###.###.#####.###',
      '#....~.......C.......~...........#',
      '#.L..~...###...###...~...L....H..#',
      '#........#...M...#...............#',
      '#..==S==.#.......#..~~~~....###.##',
      '#........#..~~~..#..~..~....#....#',
      '###.###..###...###..~~~~....#.N..#',
      '#.....#........#............#....#',
      '#.B...#..A..S..#...L.....H..#..Z.#',
      '#.....#........#............#....#',
      '###.###..###.###..###.############',
      '#........#.....#..........#......#',
      '#..K..W..#..B..#..==S===..D...E..#',
      '#........#.....#..........#......#',
      '##################################'
    ],
    keyNames: ['Sector Key A', 'Sector Key B'],
    monsterWaypoints: [
      { tx: 13, ty: 8 },
      { tx: 22, ty: 6 },
      { tx: 24, ty: 13 },
      { tx: 12, ty: 13 },
      { tx: 12, ty: 17 },
      { tx: 4, ty: 13 },
      { tx: 4, ty: 6 }
    ]
  }
];

export function parseLevel(levelDef) {
  const rows = levelDef.map.length;
  const cols = levelDef.map[0].length;
  const grid = [];

  let playerSpawn = { x: 96, y: 96 };
  let monsterSpawn = null;
  const items = [];
  const lockers = [];
  const alcoves = [];
  const lights = [];
  const doors = [];
  const puzzles = [];
  const checkpoints = [];
  const decals = [];
  let exitTile = null;

  let keyIdx = 0;
  let noteIdx = 0;

  for (let r = 0; r < rows; r++) {
    const rowArr = [];
    const line = levelDef.map[r];
    for (let c = 0; c < cols; c++) {
      const ch = line[c] || '#';
      const cx = (c + 0.5) * TILE_SIZE;
      const cy = (r + 0.5) * TILE_SIZE;

      let tileType = 'floor';
      if (ch === '#') tileType = 'wall';
      else if (ch === '~') tileType = 'puddle';
      else if (ch === '=') tileType = 'track_h';
      else if (ch === '|') tileType = 'track_v';
      else if (ch === 'D') {
        tileType = 'door';
        doors.push({ tx: c, ty: r, x: cx, y: cy, open: false });
      } else if (ch === 'E') {
        tileType = 'exit';
        exitTile = { tx: c, ty: r, x: cx, y: cy };
      }

      if (ch === 'P') {
        playerSpawn = { x: cx, y: cy };
      } else if (ch === 'M') {
        monsterSpawn = { x: cx, y: cy };
      } else if (ch === 'B') {
        items.push({ id: `bat_${r}_${c}`, type: 'battery', x: cx, y: cy, collected: false });
      } else if (ch === 'H') {
        items.push({ id: `med_${r}_${c}`, type: 'medkit', x: cx, y: cy, collected: false });
      } else if (ch === 'K') {
        const name = levelDef.keyNames[keyIdx] || 'Key';
        keyIdx++;
        items.push({ id: `key_${r}_${c}`, type: 'key', name, x: cx, y: cy, collected: false });
      } else if (ch === 'N') {
        const note = levelDef.notes[noteIdx] || levelDef.notes[0];
        noteIdx++;
        items.push({ id: `note_${r}_${c}`, type: 'note', note, x: cx, y: cy, collected: false });
      } else if (ch === 'L') {
        lockers.push({ id: `locker_${r}_${c}`, type: 'locker', x: cx, y: cy, tx: c, ty: r });
      } else if (ch === 'A') {
        alcoves.push({ id: `alcove_${r}_${c}`, type: 'alcove', x: cx, y: cy, tx: c, ty: r });
      } else if (ch === 'F') {
        lights.push({ x: cx, y: cy, radius: 135, phase: Math.random() * 10, broken: Math.random() < 0.35 });
      } else if (ch === 'Z') {
        puzzles.push({ id: `puzzle_${r}_${c}`, x: cx, y: cy, solved: false, puzzleType: levelDef.puzzleType });
      } else if (ch === 'C') {
        checkpoints.push({ id: `cp_${r}_${c}`, x: cx, y: cy, activated: false });
      } else if (ch === 'S') {
        decals.push({ type: 'blood', x: cx, y: cy, rot: Math.random() * Math.PI * 2 });
      } else if (ch === 'W') {
        decals.push({ type: 'warning', x: cx, y: cy, label: Math.random() < 0.5 ? 'G0247' : 'QUIET' });
      }

      rowArr.push(tileType);
    }
    grid.push(rowArr);
  }

  const waypoints = (levelDef.monsterWaypoints || []).map((wp) => ({
    x: (wp.tx + 0.5) * TILE_SIZE,
    y: (wp.ty + 0.5) * TILE_SIZE
  }));

  return {
    ...levelDef,
    rows,
    cols,
    width: cols * TILE_SIZE,
    height: rows * TILE_SIZE,
    grid,
    playerSpawn,
    monsterSpawn,
    items,
    lockers,
    alcoves,
    lights,
    doors,
    puzzles,
    checkpoints,
    decals,
    exitTile,
    waypoints
  };
}
