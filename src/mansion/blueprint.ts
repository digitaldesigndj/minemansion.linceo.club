import { STYLE_PALETTES, SIZE_SPECS } from './palettes';
import {
  BlueprintResult,
  CommandEntry,
  FillBox,
  MansionConfig,
  VoxelBlock,
  VoxelRole,
} from './types';

function formatCoord(val: number, axis: 'x' | 'y' | 'z', config: MansionConfig): string {
  if (config.useRelativeCoords) {
    return val === 0 ? '~' : `~${val}`;
  }
  const base = axis === 'x' ? config.origin.x : axis === 'y' ? config.origin.y : config.origin.z;
  return String(base + val);
}

function fmtXYZ(x: number, y: number, z: number, config: MansionConfig): string {
  return `${formatCoord(x, 'x', config)} ${formatCoord(y, 'y', config)} ${formatCoord(z, 'z', config)}`;
}

interface GridCell {
  x: number;
  y: number;
  z: number;
  mcBlock: string;
  role: VoxelRole;
  layer: VoxelBlock['layer'];
  colorHex: number;
  litColorHex?: number;
  isDoorLeaf?: boolean;
  doorSide?: 'left' | 'right' | 'center';
  isInteriorLight?: boolean;
  isExteriorLight?: boolean;
}

export function generateMansionBlueprint(config: MansionConfig): BlueprintResult {
  const palette = STYLE_PALETTES[config.style];
  const spec = SIZE_SPECS[config.size];

  const halfW = spec.halfW;
  const halfD = spec.halfD;
  const groundH = spec.groundH;
  const secondH = spec.secondH;

  const yFloor1 = 0;
  const yCeiling1 = groundH;
  const yFloor2 = groundH;
  const yCeiling2 = groundH + secondH;
  const roofBaseY = yCeiling2 + 1;

  const cells = new Map<string, GridCell>();
  const boxes: FillBox[] = [];
  const singles: {
    x: number;
    y: number;
    z: number;
    mcBlock: string;
    phase: CommandEntry['phase'];
    label: string;
    note?: string;
  }[] = [];

  const setCell = (
    x: number,
    y: number,
    z: number,
    mcBlock: string,
    role: VoxelRole,
    layer: VoxelBlock['layer'],
    colorHex: number,
    extra?: Partial<GridCell>,
  ) => {
    const key = `${x},${y},${z}`;
    if (mcBlock === 'minecraft:air') {
      cells.delete(key);
      return;
    }
    cells.set(key, {
      x,
      y,
      z,
      mcBlock,
      role,
      layer,
      colorHex,
      ...extra,
    });
  };

  const fillRegion = (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    mcBlock: string,
    role: VoxelRole,
    layer: VoxelBlock['layer'],
    colorHex: number,
    phase: FillBox['phase'],
    comment?: string,
    extra?: Partial<GridCell>,
  ) => {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    const minZ = Math.min(z1, z2);
    const maxZ = Math.max(z1, z2);

    boxes.push({
      x1: minX,
      y1: minY,
      z1: minZ,
      x2: maxX,
      y2: maxY,
      z2: maxZ,
      mcBlock,
      phase,
      comment,
    });

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          setCell(x, y, z, mcBlock, role, layer, colorHex, extra);
        }
      }
    }
  };

  // =========================================================================
  // 1. LANDSCAPING, COURTYARD & FOUNDATION
  // =========================================================================
  const yardMarginX = config.includeLandscaping ? 5 : 2;
  const yardFrontZ = config.includeLandscaping ? 9 : 4;
  const yardBackZ = config.includeLandscaping ? 6 : 2;

  // Clear build envelope above ground
  boxes.push({
    x1: -halfW - yardMarginX,
    y1: 0,
    z1: -halfD - yardBackZ,
    x2: halfW + yardMarginX,
    y2: roofBaseY + halfD + 6,
    z2: halfD + yardFrontZ,
    mcBlock: 'minecraft:air',
    phase: 'foundation',
    comment: 'Clear build volume above ground',
  });

  if (config.includeLandscaping) {
    // Lush lawn plinth
    fillRegion(
      -halfW - yardMarginX,
      -1,
      -halfD - yardBackZ,
      halfW + yardMarginX,
      -1,
      halfD + yardFrontZ,
      'minecraft:grass_block',
      'grass',
      'foundation',
      0x4e7c38,
      'foundation',
      'Estate grass lawn',
    );

    // Grand approach walkway (Front is +Z)
    fillRegion(
      -2,
      -1,
      halfD + 1,
      2,
      -1,
      halfD + yardFrontZ,
      palette.path,
      'path',
      'foundation',
      palette.colors.path,
      'foundation',
      'Grand entrance stone walkway',
    );

    // Shrubbery & hedges along front facade
    for (let x = -halfW; x <= halfW; x++) {
      if (Math.abs(x) >= 4 && Math.abs(x) <= halfW - 1) {
        setCell(x, 0, halfD + 2, 'minecraft:oak_leaves[persistent=true]', 'foliage', 'foundation', 0x3b6e2c);
      }
    }
    boxes.push(
      {
        x1: -halfW + 1,
        y1: 0,
        z1: halfD + 2,
        x2: -4,
        y2: 0,
        z2: halfD + 2,
        mcBlock: 'minecraft:oak_leaves[persistent=true]',
        phase: 'foundation',
        comment: 'West hedge border',
      },
      {
        x1: 4,
        y1: 0,
        z1: halfD + 2,
        x2: halfW - 1,
        y2: 0,
        z2: halfD + 2,
        mcBlock: 'minecraft:oak_leaves[persistent=true]',
        phase: 'foundation',
        comment: 'East hedge border',
      },
    );

    // Estate courtyard rear reflection pool for largest size
    if (config.size === 'estate') {
      fillRegion(
        -6,
        -1,
        -halfD - 4,
        6,
        -1,
        -halfD - 2,
        'minecraft:water',
        'water',
        'foundation',
        0x2e77a8,
        'foundation',
        'Rear courtyard reflection pool',
      );
      boxes.push({
        x1: -7,
        y1: -1,
        z1: -halfD - 5,
        x2: 7,
        y2: -1,
        z2: -halfD - 1,
        mcBlock: palette.foundation,
        phase: 'foundation',
        comment: 'Pool coping stone border',
      });
      // Re-fill water inside border
      fillRegion(
        -6,
        -1,
        -halfD - 4,
        6,
        -1,
        -halfD - 2,
        'minecraft:water',
        'water',
        'foundation',
        0x2e77a8,
        'foundation',
      );
      for (let px = -7; px <= 7; px++) {
        setCell(px, -1, -halfD - 5, palette.foundation, 'foundation', 'foundation', palette.colors.foundation);
        setCell(px, -1, -halfD - 1, palette.foundation, 'foundation', 'foundation', palette.colors.foundation);
      }
      for (let pz = -halfD - 5; pz <= -halfD - 1; pz++) {
        setCell(-7, -1, pz, palette.foundation, 'foundation', 'foundation', palette.colors.foundation);
        setCell(7, -1, pz, palette.foundation, 'foundation', 'foundation', palette.colors.foundation);
      }
    }
  }

  // Main Mansion Plinth Foundation (y = -1..0)
  fillRegion(
    -halfW,
    -1,
    -halfD,
    halfW,
    yFloor1,
    halfD,
    palette.foundation,
    'foundation',
    'foundation',
    palette.colors.foundation,
    'foundation',
    'Mansion stone foundation plinth',
  );

  // Ground floor hardwood / quartz floor inside perimeter
  fillRegion(
    -halfW + 1,
    yFloor1,
    -halfD + 1,
    halfW - 1,
    yFloor1,
    halfD - 1,
    palette.floor,
    'floor',
    'foundation',
    palette.colors.floor,
    'foundation',
    'Ground floor interior flooring',
  );

  // Front Portico Steps (z = halfD + 1 .. halfD + 2, x = -2 .. 2)
  fillRegion(
    -3,
    yFloor1,
    halfD + 1,
    3,
    yFloor1,
    halfD + 2,
    palette.foundation,
    'foundation',
    'foundation',
    palette.colors.foundation,
    'foundation',
    'Grand front portico landing',
  );

  // =========================================================================
  // 2. GROUND FLOOR WALLS, PILLARS & WINDOWS (y = 1 .. groundH - 1)
  // =========================================================================
  // Perimeter walls
  // Front (+Z) and Back (-Z)
  fillRegion(
    -halfW,
    1,
    halfD,
    halfW,
    yCeiling1 - 1,
    halfD,
    palette.wall,
    'wall',
    'ground',
    palette.colors.wall,
    'structure',
    'Front ground-floor wall',
  );
  fillRegion(
    -halfW,
    1,
    -halfD,
    halfW,
    yCeiling1 - 1,
    -halfD,
    palette.wall,
    'wall',
    'ground',
    palette.colors.wall,
    'structure',
    'Rear ground-floor wall',
  );
  // West (-X) and East (+X)
  fillRegion(
    -halfW,
    1,
    -halfD + 1,
    -halfW,
    yCeiling1 - 1,
    halfD - 1,
    palette.wall,
    'wall',
    'ground',
    palette.colors.wall,
    'structure',
    'West ground-floor wall',
  );
  fillRegion(
    halfW,
    1,
    -halfD + 1,
    halfW,
    yCeiling1 - 1,
    halfD - 1,
    palette.wall,
    'wall',
    'ground',
    palette.colors.wall,
    'structure',
    'East ground-floor wall',
  );

  // Corner & Portico Structural Pillars
  const pillarCoords = [
    [-halfW, -halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [halfW, halfD],
    [-3, halfD],
    [3, halfD],
    [-3, halfD + 2],
    [3, halfD + 2],
  ];
  for (const [px, pz] of pillarCoords) {
    fillRegion(
      px,
      1,
      pz,
      px,
      yCeiling2,
      pz,
      palette.pillar,
      'pillar',
      'ground',
      palette.colors.pillar,
      'structure',
    );
  }

  // Ground floor windows (Front & Back bays)
  const bayOffset = Math.max(5, Math.floor(halfW * 0.55));
  for (const sideSign of [-1, 1]) {
    const winCenter = sideSign * bayOffset;
    if (Math.abs(winCenter) + 1 < halfW) {
      // Front window
      fillRegion(
        winCenter - 1,
        2,
        halfD,
        winCenter + 1,
        3,
        halfD,
        palette.glass,
        'glass',
        'ground',
        palette.colors.glass,
        'structure',
      );
      // Rear window
      fillRegion(
        winCenter - 1,
        2,
        -halfD,
        winCenter + 1,
        3,
        -halfD,
        palette.glass,
        'glass',
        'ground',
        palette.colors.glass,
        'structure',
      );
    }
  }
  // Side windows (West & East)
  fillRegion(
    -halfW,
    2,
    -2,
    -halfW,
    3,
    2,
    palette.glass,
    'glass',
    'ground',
    palette.colors.glass,
    'structure',
  );
  fillRegion(
    halfW,
    2,
    -2,
    halfW,
    3,
    2,
    palette.glass,
    'glass',
    'ground',
    palette.colors.glass,
    'structure',
  );

  // Rear French patio glass door
  fillRegion(
    -1,
    1,
    -halfD,
    1,
    3,
    -halfD,
    palette.glass,
    'door_panel',
    'ground',
    palette.colors.doorPanel,
    'doors',
    'Rear patio automatic glass portal',
    { isDoorLeaf: true, doorSide: 'center' },
  );

  // =========================================================================
  // 3. SECOND FLOOR SLAB, BALCONY & WALLS (y = groundH .. yCeiling2)
  // =========================================================================
  // Second floor deck
  fillRegion(
    -halfW,
    yFloor2,
    -halfD,
    halfW,
    yFloor2,
    halfD,
    palette.trim,
    'trim',
    'second',
    palette.colors.trim,
    'second_floor',
    'Second floor timber/copper belt course',
  );
  fillRegion(
    -halfW + 1,
    yFloor2,
    -halfD + 1,
    halfW - 1,
    yFloor2,
    halfD - 1,
    palette.secondFloor,
    'floor',
    'second',
    palette.colors.floor,
    'second_floor',
    'Second floor deck',
  );

  // Front Portico Balcony Roof / Deck (z = halfD + 1 .. halfD + 2)
  fillRegion(
    -3,
    yFloor2,
    halfD + 1,
    3,
    yFloor2,
    halfD + 2,
    palette.trim,
    'trim',
    'second',
    palette.colors.trim,
    'second_floor',
    'Front upper balcony deck',
  );
  // Balcony railing
  fillRegion(
    -3,
    yFloor2 + 1,
    halfD + 2,
    3,
    yFloor2 + 1,
    halfD + 2,
    palette.fence,
    'trim',
    'second',
    palette.colors.accent,
    'second_floor',
    'Upper balcony railing',
  );
  // Keep balcony doorway clear
  fillRegion(
    -1,
    yFloor2 + 1,
    halfD,
    1,
    yFloor2 + 2,
    halfD,
    palette.glass,
    'glass',
    'second',
    palette.colors.glass,
    'second_floor',
  );

  // Double-height open atrium cutout in Grand Foyer
  fillRegion(
    -3,
    yFloor2,
    1,
    3,
    yFloor2,
    halfD - 2,
    'minecraft:air',
    'floor',
    'second',
    0x000000,
    'second_floor',
    'Double-height Grand Foyer atrium opening',
  );

  // Second floor perimeter walls
  fillRegion(
    -halfW,
    yFloor2 + 1,
    halfD,
    halfW,
    yCeiling2 - 1,
    halfD,
    palette.wall,
    'wall',
    'second',
    palette.colors.wall,
    'second_floor',
    'Second floor front facade',
  );
  fillRegion(
    -halfW,
    yFloor2 + 1,
    -halfD,
    halfW,
    yCeiling2 - 1,
    -halfD,
    palette.wall,
    'wall',
    'second',
    palette.colors.wall,
    'second_floor',
    'Second floor rear facade',
  );
  fillRegion(
    -halfW,
    yFloor2 + 1,
    -halfD + 1,
    -halfW,
    yCeiling2 - 1,
    halfD - 1,
    palette.wall,
    'wall',
    'second',
    palette.colors.wall,
    'second_floor',
    'Second floor west wall',
  );
  fillRegion(
    halfW,
    yFloor2 + 1,
    -halfD + 1,
    halfW,
    yCeiling2 - 1,
    halfD - 1,
    palette.wall,
    'wall',
    'second',
    palette.colors.wall,
    'second_floor',
    'Second floor east wall',
  );

  // Re-apply corner pillars up to yCeiling2
  for (const [px, pz] of [
    [-halfW, -halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [halfW, halfD],
  ]) {
    fillRegion(
      px,
      yFloor2 + 1,
      pz,
      px,
      yCeiling2,
      pz,
      palette.pillar,
      'pillar',
      'second',
      palette.colors.pillar,
      'second_floor',
    );
  }

  // Second floor panoramic windows
  for (const sideSign of [-1, 1]) {
    const winCenter = sideSign * bayOffset;
    if (Math.abs(winCenter) + 1 < halfW) {
      fillRegion(
        winCenter - 1,
        yFloor2 + 2,
        halfD,
        winCenter + 1,
        yFloor2 + 3,
        halfD,
        palette.glass,
        'glass',
        'second',
        palette.colors.glass,
        'second_floor',
      );
      fillRegion(
        winCenter - 1,
        yFloor2 + 2,
        -halfD,
        winCenter + 1,
        yFloor2 + 3,
        -halfD,
        palette.glass,
        'glass',
        'second',
        palette.colors.glass,
        'second_floor',
      );
    }
  }
  // Upper balcony French door
  fillRegion(
    -1,
    yFloor2 + 1,
    halfD,
    1,
    yFloor2 + 3,
    halfD,
    palette.glass,
    'glass',
    'second',
    palette.colors.glass,
    'second_floor',
  );
  // Side upper windows
  fillRegion(
    -halfW,
    yFloor2 + 2,
    -2,
    -halfW,
    yFloor2 + 3,
    2,
    palette.glass,
    'glass',
    'second',
    palette.colors.glass,
    'second_floor',
  );
  fillRegion(
    halfW,
    yFloor2 + 2,
    -2,
    halfW,
    yFloor2 + 3,
    2,
    palette.glass,
    'glass',
    'second',
    palette.colors.glass,
    'second_floor',
  );

  // Upper ceiling / attic floor slab
  fillRegion(
    -halfW,
    yCeiling2,
    -halfD,
    halfW,
    yCeiling2,
    halfD,
    palette.trim,
    'trim',
    'roof',
    palette.colors.trim,
    'roof',
    'Attic ceiling deck',
  );

  // =========================================================================
  // 4. ROOFLINE & CHIMNEY
  // =========================================================================
  const roofSteps = config.style === 'quartz_villa' ? 3 : Math.min(6, halfD);
  for (let step = 0; step <= roofSteps; step++) {
    const ry = roofBaseY + step;
    if (config.style === 'quartz_villa') {
      // Modern cantilevered stepped flat roof
      if (step === 0) {
        fillRegion(
          -halfW - 1,
          ry,
          -halfD - 1,
          halfW + 1,
          ry,
          halfD + 1,
          palette.roofRidge,
          'roof',
          'roof',
          palette.colors.wall,
          'roof',
          'Cantilevered modern roof fascia',
        );
      } else if (step === 1) {
        fillRegion(
          -halfW,
          ry,
          -halfD,
          halfW,
          ry,
          halfD,
          palette.roof,
          'roof',
          'roof',
          palette.colors.roof,
          'roof',
          'Upper roof terrace deck',
        );
      }
    } else {
      // Classic pitched gable roof along X-axis
      const zSpan = halfD + 1 - step;
      if (zSpan >= 0) {
        fillRegion(
          -halfW - 1,
          ry,
          -zSpan,
          halfW + 1,
          ry,
          zSpan,
          step === roofSteps ? palette.roofRidge : palette.roof,
          'roof',
          'roof',
          palette.colors.roof,
          'roof',
          `Pitched roof tier ${step + 1}`,
        );
        // Hollow interior gable attic
        if (zSpan >= 2) {
          fillRegion(
            -halfW + 1,
            ry,
            -zSpan + 1,
            halfW - 1,
            ry,
            zSpan - 1,
            'minecraft:air',
            'roof',
            'roof',
            0x000000,
            'roof',
          );
        }
        // Gable end masonry infill
        if (zSpan >= 1) {
          fillRegion(
            -halfW,
            ry,
            -zSpan + 1,
            -halfW,
            ry,
            zSpan - 1,
            palette.wall,
            'wall',
            'roof',
            palette.colors.wall,
            'roof',
          );
          fillRegion(
            halfW,
            ry,
            -zSpan + 1,
            halfW,
            ry,
            zSpan - 1,
            palette.wall,
            'wall',
            'roof',
            palette.colors.wall,
            'roof',
          );
        }
      }
    }
  }

  // Grand Stone / Deepslate Chimney rising on East wing
  const chimneyX = halfW - 2;
  const chimneyZ = -halfD + 2;
  const chimneyTop = roofBaseY + roofSteps + 2;
  fillRegion(
    chimneyX - 1,
    1,
    chimneyZ,
    chimneyX,
    chimneyTop,
    chimneyZ + 1,
    palette.foundation,
    'hearth',
    'roof',
    palette.colors.foundation,
    'interior',
    'Fireplace chimney flue',
  );
  // Fireplace hearth ember
  setCell(chimneyX - 1, 1, chimneyZ + 1, 'minecraft:campfire', 'hearth', 'ground', 0xf97316);
  singles.push({
    x: chimneyX - 1,
    y: 1,
    z: chimneyZ + 1,
    mcBlock: 'minecraft:campfire[lit=true]',
    phase: 'interior',
    label: 'Fireplace hearth campfire',
  });

  // =========================================================================
  // 5. INTERIOR STAIRCASE & FURNISHINGS
  // =========================================================================
  if (config.includeFurnishings) {
    // Sweeping staircase in West wing rising from y=1..yFloor2
    const stairX = -halfW + 3;
    for (let s = 0; s < groundH; s++) {
      const sy = 1 + s;
      const sz = 2 - s;
      setCell(stairX, sy, sz, `${palette.stair}[facing=north]`, 'wood_accent', 'ground', palette.colors.trim);
      setCell(stairX + 1, sy, sz, `${palette.stair}[facing=north]`, 'wood_accent', 'ground', palette.colors.trim);
      singles.push(
        {
          x: stairX,
          y: sy,
          z: sz,
          mcBlock: `${palette.stair}[facing=north]`,
          phase: 'interior',
          label: `Staircase step ${s + 1}L`,
        },
        {
          x: stairX + 1,
          y: sy,
          z: sz,
          mcBlock: `${palette.stair}[facing=north]`,
          phase: 'interior',
          label: `Staircase step ${s + 1}R`,
        },
      );
      // Clear headroom above stairs on floor 2
      setCell(stairX, yFloor2, sz, 'minecraft:air', 'floor', 'second', 0);
      setCell(stairX + 1, yFloor2, sz, 'minecraft:air', 'floor', 'second', 0);
    }
    boxes.push({
      x1: stairX,
      y1: yFloor2,
      z1: 2 - groundH + 1,
      x2: stairX + 1,
      y2: yFloor2,
      z2: 2,
      mcBlock: 'minecraft:air',
      phase: 'interior',
      comment: 'Stairwell opening in second floor',
    });

    // Study bookshelves along West interior wall
    fillRegion(
      -halfW + 1,
      1,
      -halfD + 2,
      -halfW + 1,
      3,
      -halfD + 5,
      'minecraft:bookshelf',
      'bookshelf',
      'ground',
      0x8b6239,
      'interior',
      'Library wall bookshelves',
    );

    // Master bedroom warm wool rug on second floor East wing
    fillRegion(
      2,
      yFloor2,
      -halfD + 2,
      halfW - 2,
      yFloor2,
      -2,
      'minecraft:red_wool',
      'wood_accent',
      'second',
      0x9e3232,
      'interior',
      'Master suite inlaid carpet',
    );
  }

  // =========================================================================
  // 6. AUTOMATIC LIGHTING SYSTEM (DAYLIGHT / COMMAND GRID / SCULK)
  // =========================================================================
  const lampLocations: { x: number; y: number; z: number; kind: 'interior' | 'exterior' }[] = [];

  // Foyer Grand Chandelier (hanging at y = yCeiling2 - 1)
  const chandelierY = yCeiling2 - 1;
  const chandelierPts = [
    [0, chandelierY, 3],
    [-1, chandelierY, 3],
    [1, chandelierY, 3],
    [0, chandelierY, 2],
    [0, chandelierY, 4],
  ];
  for (const [lx, ly, lz] of chandelierPts) {
    setCell(lx, ly, lz, 'minecraft:redstone_lamp', 'lamp', 'second', 0x4b3b2c, {
      litColorHex: 0xffd166,
      isInteriorLight: true,
    });
    lampLocations.push({ x: lx, y: ly, z: lz, kind: 'interior' });
  }
  // Chandelier chain to roof (renamed to iron_chain in Java 1.21.9 / 26+)
  const chainBlock = config.version === '26+' ? 'minecraft:iron_chain' : 'minecraft:chain';
  setCell(0, yCeiling2, 3, chainBlock, 'trim', 'second', 0x475569);
  singles.push({
    x: 0,
    y: yCeiling2,
    z: 3,
    mcBlock: chainBlock,
    phase: 'lighting',
    label: 'Foyer chandelier suspension chain',
  });

  // Room Ceiling Lamps (Ground Floor & Second Floor)
  const roomLampOffsets = [
    [-halfW + 4, yCeiling1 - 1, -2],
    [halfW - 4, yCeiling1 - 1, -2],
    [-halfW + 4, yCeiling1 - 1, halfD - 3],
    [halfW - 4, yCeiling1 - 1, halfD - 3],
    [-halfW + 4, yCeiling2 - 1, -2],
    [halfW - 4, yCeiling2 - 1, -2],
  ];
  for (const [lx, ly, lz] of roomLampOffsets) {
    const layer = ly < yFloor2 ? 'ground' : 'second';
    setCell(lx, ly, lz, 'minecraft:redstone_lamp', 'lamp', layer, 0x4b3b2c, {
      litColorHex: 0xffca57,
      isInteriorLight: true,
    });
    lampLocations.push({ x: lx, y: ly, z: lz, kind: 'interior' });
  }

  // Exterior Portico & Driveway Pathway Lantern Pillars
  const exteriorLamps = [
    [-3, 3, halfD + 2],
    [3, 3, halfD + 2],
  ];
  if (config.includeLandscaping) {
    exteriorLamps.push([-3, 1, halfD + 5], [3, 1, halfD + 5], [-3, 1, halfD + 8], [3, 1, halfD + 8]);
    for (const [px, py, pz] of [
      [-3, 0, halfD + 5],
      [3, 0, halfD + 5],
      [-3, 0, halfD + 8],
      [3, 0, halfD + 8],
    ]) {
      setCell(px, py, pz, palette.foundation, 'foundation', 'foundation', palette.colors.foundation);
      singles.push({
        x: px,
        y: py,
        z: pz,
        mcBlock: palette.foundation,
        phase: 'lighting',
        label: 'Pathway lamp post base',
      });
    }
  }
  for (const [lx, ly, lz] of exteriorLamps) {
    setCell(lx, ly, lz, 'minecraft:redstone_lamp', 'lantern', 'ground', 0x4b3b2c, {
      litColorHex: 0xffb703,
      isExteriorLight: true,
    });
    lampLocations.push({ x: lx, y: ly, z: lz, kind: 'exterior' });
  }

  // Place lighting automation hardware according to selected LightingSystem
  const roofSensorY = config.style === 'quartz_villa' ? roofBaseY + 2 : roofBaseY + roofSteps + 1;

  if (config.lighting === 'daylight_redstone') {
    // Roof-mounted inverted daylight sensors + attic redstone distribution bus
    const sensorPositions = [
      [-halfW + 4, roofSensorY, -2],
      [halfW - 4, roofSensorY, -2],
      [0, roofSensorY, 3],
    ];
    for (const [sx, sy, sz] of sensorPositions) {
      setCell(sx, sy, sz, 'minecraft:daylight_detector[inverted=true]', 'daylight_sensor', 'automation', 0x38bdf8, {
        litColorHex: 0x38bdf8,
      });
      singles.push({
        x: sx,
        y: sy,
        z: sz,
        mcBlock: 'minecraft:daylight_detector[inverted=true]',
        phase: 'lighting',
        label: 'Inverted daylight sensor (turns ON at dusk)',
      });
      // Wire down to redstone lamp columns
      for (let wy = yCeiling2; wy < sy; wy++) {
        setCell(sx, wy, sz, 'minecraft:redstone_wire', 'redstone_wire', 'automation', 0xdc2626);
      }
    }
    // Wire exterior pathway lamps with underground inverted daylight detectors beneath glass
    for (const [lx, ly, lz] of exteriorLamps) {
      setCell(lx, ly + 1, lz, 'minecraft:daylight_detector[inverted=true]', 'daylight_sensor', 'automation', 0x38bdf8);
      singles.push({
        x: lx,
        y: ly + 1,
        z: lz,
        mcBlock: 'minecraft:daylight_detector[inverted=true]',
        phase: 'lighting',
        label: 'Dusk-sensing pathway lamp cap',
      });
    }
  } else if (config.lighting === 'command_time_grid') {
    // One roof-top daylight sensor + underground command block grid that powers all lamps via redstone_block swap
    setCell(0, roofSensorY, 0, 'minecraft:daylight_detector[inverted=true]', 'daylight_sensor', 'automation', 0x38bdf8);
    singles.push({
      x: 0,
      y: roofSensorY,
      z: 0,
      mcBlock: 'minecraft:daylight_detector[inverted=true]',
      phase: 'lighting',
      label: 'Master dusk reference sensor',
    });

    // Place actual redstone_lamp commands
    for (const l of lampLocations) {
      singles.push({
        x: l.x,
        y: l.y,
        z: l.z,
        mcBlock: 'minecraft:redstone_lamp',
        phase: 'lighting',
        label: `${l.kind === 'interior' ? 'Ceiling' : 'Pathway'} redstone lamp`,
      });
    }

    // Sub-floor command controller vault at (0, -3, 0) & (2, -3, 0)
    const vaultY = -3;
    const sensorDy = roofSensorY - vaultY;
    setCell(0, vaultY, 0, 'minecraft:repeating_command_block', 'command_block', 'automation', 0x7c3aed);
    setCell(2, vaultY, 0, 'minecraft:repeating_command_block', 'command_block', 'automation', 0x7c3aed);

    // Command 1: Dusk ON -> set redstone_block above/below lamps or force lit state
    const duskPowerCmds = lampLocations
      .map((l) => {
        const dx = l.x;
        const dy = l.y - vaultY + (l.kind === 'exterior' ? -1 : 1);
        const dz = l.z;
        // Wait: pathway post lamps have foundation below; placing redstone_block above exterior lamps or below interior lamps
        const powerY = l.kind === 'exterior' ? l.y + 1 : l.y + 1;
        return `setblock ~${dx} ~${powerY - vaultY} ~${dz} minecraft:redstone_block`;
      });

    // Using a single execute command per lamp or chained command blocks: let's emit clean, readable chain command blocks!
    singles.push({
      x: 0,
      y: vaultY,
      z: 0,
      mcBlock: `minecraft:repeating_command_block[facing=east]{Command:"execute unless block ~ ~${sensorDy} ~ minecraft:daylight_detector[power=0] run setblock ~ ~1 ~ minecraft:redstone_block",auto:1b}`,
      phase: 'lighting',
      label: 'Dusk detection master clock',
      note: 'Triggers lighting bus whenever sky darkens past sunset',
    });
    singles.push({
      x: 1,
      y: vaultY,
      z: 0,
      mcBlock: `minecraft:chain_command_block[facing=east,conditional=true]{Command:"${duskPowerCmds[0] ?? ''}",auto:1b}`,
      phase: 'lighting',
      label: 'Chandelier dusk power link',
    });
    // Also place clean repeating/chain pairs for lamps
    lampLocations.forEach((l, idx) => {
      const targetY = l.kind === 'exterior' ? l.y + 1 : l.y + 1;
      const cx = -halfW + 2 + (idx % 8);
      const cz = -2;
      setCell(cx, vaultY, cz, 'minecraft:repeating_command_block', 'command_block', 'automation', 0x7c3aed);
      const dx = l.x - cx;
      const dy = targetY - vaultY;
      const dz = l.z - cz;
      const sensorDx = 0 - cx;
      const sensorDz = 0 - cz;
      singles.push({
        x: cx,
        y: vaultY,
        z: cz,
        mcBlock: `minecraft:repeating_command_block[facing=up]{Command:"execute unless block ~${sensorDx} ~${sensorDy} ~${sensorDz} minecraft:daylight_detector[power=0] run setblock ~${dx} ~${dy} ~${dz} minecraft:redstone_block",auto:1b}`,
        phase: 'lighting',
        label: `Auto-ON controller #${idx + 1}`,
      });
      singles.push({
        x: cx,
        y: vaultY - 1,
        z: cz,
        mcBlock: `minecraft:repeating_command_block[facing=up]{Command:"execute if block ~${sensorDx} ~${sensorDy + 1} ~${sensorDz} minecraft:daylight_detector[power=0] run setblock ~${dx} ~${dy + 1} ~${dz} minecraft:air",auto:1b}`,
        phase: 'lighting',
        label: `Auto-OFF dawn controller #${idx + 1}`,
      });
    });
  } else {
    // Sculk Motion-Activated Interior + Dusk Exterior
    for (const l of lampLocations) {
      singles.push({
        x: l.x,
        y: l.y,
        z: l.z,
        mcBlock: 'minecraft:redstone_lamp',
        phase: 'lighting',
        label: `${l.kind === 'interior' ? 'Motion-lit' : 'Dusk-lit'} redstone lamp`,
      });
      if (l.kind === 'interior') {
        setCell(l.x, l.y + 1, l.z, 'minecraft:sculk_sensor', 'sculk_sensor', 'automation', 0x0ea5e9, {
          litColorHex: 0x22d3ee,
        });
        singles.push({
          x: l.x,
          y: l.y + 1,
          z: l.z,
          mcBlock: 'minecraft:sculk_sensor',
          phase: 'lighting',
          label: 'Sculk occupancy motion sensor',
        });
      } else {
        setCell(l.x, l.y + 1, l.z, 'minecraft:daylight_detector[inverted=true]', 'daylight_sensor', 'automation', 0x38bdf8);
        singles.push({
          x: l.x,
          y: l.y + 1,
          z: l.z,
          mcBlock: 'minecraft:daylight_detector[inverted=true]',
          phase: 'lighting',
          label: 'Exterior dusk daylight sensor',
        });
      }
    }
  }

  // Ensure every lamp block itself is in the exported singles when not already added
  if (config.lighting === 'daylight_redstone') {
    for (const l of lampLocations) {
      singles.push({
        x: l.x,
        y: l.y,
        z: l.z,
        mcBlock: 'minecraft:redstone_lamp',
        phase: 'lighting',
        label: `${l.kind === 'interior' ? 'Interior' : 'Pathway'} redstone lamp`,
      });
    }
  }

  // =========================================================================
  // 7. AUTOMATIC DOORS SYSTEM (COMMAND PROXIMITY / PISTON FLUSH / IRON AIRLOCK)
  // =========================================================================
  const doorZ = halfD;
  const doorWidth = config.doors === 'iron_airlock' ? 2 : 3;
  const doorHeight = config.doors === 'iron_airlock' ? 2 : 3;
  const doorMinX = config.doors === 'iron_airlock' ? -1 : -1;
  const doorMaxX = config.doors === 'iron_airlock' ? 0 : 1;

  // Frame the grand entrance doorway
  fillRegion(
    doorMinX - 1,
    1,
    doorZ,
    doorMaxX + 1,
    doorHeight + 1,
    doorZ,
    palette.doorFrame,
    'door_frame',
    'ground',
    palette.colors.doorFrame,
    'doors',
    'Grand entrance doorway arch',
  );

  // Carve doorway opening
  fillRegion(
    doorMinX,
    1,
    doorZ,
    doorMaxX,
    doorHeight,
    doorZ,
    'minecraft:air',
    'door_panel',
    'ground',
    0,
    'doors',
  );

  const ownerTarget = config.ownerFilter.trim()
    ? `@a[name=${config.ownerFilter.trim()},distance=..4.5]`
    : `@a[distance=..4.5]`;

  if (config.doors === 'command_proximity') {
    // 3x3 Flush Automatic Portal powered by sub-floor Command Blocks
    for (let dx = doorMinX; dx <= doorMaxX; dx++) {
      for (let dy = 1; dy <= doorHeight; dy++) {
        const side: 'left' | 'right' | 'center' = dx < 0 ? 'left' : dx > 0 ? 'right' : 'center';
        setCell(dx, dy, doorZ, palette.doorPanel, 'door_panel', 'ground', palette.colors.doorPanel, {
          isDoorLeaf: true,
          doorSide: side,
        });
      }
    }
    boxes.push({
      x1: doorMinX,
      y1: 1,
      z1: doorZ,
      x2: doorMaxX,
      y2: doorHeight,
      z2: doorZ,
      mcBlock: palette.doorPanel,
      phase: 'doors',
      comment: 'Initial closed door portal blocks',
    });

    // Sub-floor command blocks at (-1, -2, doorZ) [Open] and (1, -2, doorZ) [Close]
    setCell(-1, -2, doorZ, 'minecraft:repeating_command_block', 'command_block', 'automation', 0x7c3aed);
    setCell(1, -2, doorZ, 'minecraft:repeating_command_block', 'command_block', 'automation', 0x7c3aed);

    // Note: from (-1, -2, doorZ), doorway center (0, 2, doorZ) is at ~1 ~4 ~0
    singles.push({
      x: -1,
      y: -2,
      z: doorZ,
      mcBlock: `minecraft:repeating_command_block[facing=up]{Command:"execute positioned ~1 ~4 ~ if entity ${ownerTarget} run fill ~-1 ~-1 ~ ~1 ~1 ~ minecraft:air",auto:1b}`,
      phase: 'doors',
      label: 'Proximity Auto-Open Command Block',
      note: 'Opens the 3×3 grand doorway when a player approaches within 4.5 blocks',
    });
    // From (1, -2, doorZ), doorway center (0, 2, doorZ) is at ~-1 ~4 ~0
    singles.push({
      x: 1,
      y: -2,
      z: doorZ,
      mcBlock: `minecraft:repeating_command_block[facing=up]{Command:"execute positioned ~-1 ~4 ~ unless entity ${ownerTarget} run fill ~-1 ~-1 ~ ~1 ~1 ~ ${palette.doorPanel}",auto:1b}`,
      phase: 'doors',
      label: 'Proximity Auto-Close Command Block',
      note: 'Seals the 3×3 doorway automatically once you step clear',
    });

    // Rear patio automatic door command blocks
    setCell(-1, -2, -halfD, 'minecraft:repeating_command_block', 'command_block', 'automation', 0x7c3aed);
    setCell(1, -2, -halfD, 'minecraft:repeating_command_block', 'command_block', 'automation', 0x7c3aed);
    singles.push(
      {
        x: -1,
        y: -2,
        z: -halfD,
        mcBlock: `minecraft:repeating_command_block[facing=up]{Command:"execute positioned ~1 ~4 ~ if entity ${ownerTarget} run fill ~-1 ~-1 ~ ~1 ~1 ~ minecraft:air",auto:1b}`,
        phase: 'doors',
        label: 'Rear Patio Auto-Open Command Block',
      },
      {
        x: 1,
        y: -2,
        z: -halfD,
        mcBlock: `minecraft:repeating_command_block[facing=up]{Command:"execute positioned ~-1 ~4 ~ unless entity ${ownerTarget} run fill ~-1 ~-1 ~ ~1 ~1 ~ ${palette.glass}",auto:1b}`,
        phase: 'doors',
        label: 'Rear Patio Auto-Close Command Block',
      },
    );
  } else if (config.doors === 'piston_flush') {
    // 2x3 Hidden Sticky-Piston Door + Pressure Plates + Sub-floor Redstone Inverter
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = 1; dy <= 3; dy++) {
        const side: 'left' | 'right' | 'center' = dx < 0 ? 'left' : dx > 0 ? 'right' : 'center';
        setCell(dx, dy, doorZ, palette.doorPanel, 'door_panel', 'ground', palette.colors.doorPanel, {
          isDoorLeaf: true,
          doorSide: side,
        });
      }
    }
    // Flanking Sticky Pistons inside wall pockets
    for (let dy = 1; dy <= 3; dy++) {
      setCell(-3, dy, doorZ - 1, 'minecraft:sticky_piston[facing=east]', 'piston', 'automation', 0x84cc16);
      setCell(3, dy, doorZ - 1, 'minecraft:sticky_piston[facing=west]', 'piston', 'automation', 0x84cc16);
      singles.push(
        {
          x: -3,
          y: dy,
          z: doorZ - 1,
          mcBlock: 'minecraft:sticky_piston[facing=east]',
          phase: 'doors',
          label: `West flush piston tier ${dy}`,
        },
        {
          x: 3,
          y: dy,
          z: doorZ - 1,
          mcBlock: 'minecraft:sticky_piston[facing=west]',
          phase: 'doors',
          label: `East flush piston tier ${dy}`,
        },
      );
    }
    // Pressure plates (outside & inside)
    for (const pz of [doorZ + 1, doorZ - 1]) {
      for (let px = -1; px <= 1; px++) {
        setCell(px, 1, pz, 'minecraft:stone_pressure_plate', 'redstone_wire', 'automation', 0x94a3b8);
        singles.push({
          x: px,
          y: 1,
          z: pz,
          mcBlock: 'minecraft:stone_pressure_plate',
          phase: 'doors',
          label: 'Threshold pressure plate',
        });
      }
    }
    // Sub-floor redstone wire & NOT-gate torch
    fillRegion(
      -3,
      -2,
      doorZ - 1,
      3,
      -2,
      doorZ + 1,
      'minecraft:redstone_wire',
      'redstone_wire',
      'automation',
      0xdc2626,
      'doors',
      'Sub-floor piston redstone bus',
    );
    singles.push({
      x: -3,
      y: -1,
      z: doorZ - 1,
      mcBlock: 'minecraft:redstone_torch',
      phase: 'doors',
      label: 'West piston inverter torch',
    });
    singles.push({
      x: 3,
      y: -1,
      z: doorZ - 1,
      mcBlock: 'minecraft:redstone_torch',
      phase: 'doors',
      label: 'East piston inverter torch',
    });
  } else {
    // Dual Iron Airlock Doors + Heavy Weighted Pressure Plates
    const doorSpecs = [
      { x: -1, y: 1, hinge: 'left', half: 'lower' },
      { x: -1, y: 2, hinge: 'left', half: 'upper' },
      { x: 0, y: 1, hinge: 'right', half: 'lower' },
      { x: 0, y: 2, hinge: 'right', half: 'upper' },
    ];
    for (const d of doorSpecs) {
      setCell(
        d.x,
        d.y,
        doorZ,
        `minecraft:iron_door[facing=north,half=${d.half},hinge=${d.hinge}]`,
        'door_panel',
        'ground',
        0xdbe2ea,
        { isDoorLeaf: true, doorSide: d.x < 0 ? 'left' : 'right' },
      );
      singles.push({
        x: d.x,
        y: d.y,
        z: doorZ,
        mcBlock: `minecraft:iron_door[facing=north,half=${d.half},hinge=${d.hinge}]`,
        phase: 'doors',
        label: `Iron airlock ${d.hinge} ${d.half}`,
      });
    }
    // Pressure plates outside & inside
    for (const pz of [doorZ + 1, doorZ - 1]) {
      for (const px of [-1, 0]) {
        setCell(px, 1, pz, 'minecraft:heavy_weighted_pressure_plate', 'redstone_wire', 'automation', 0xe2e8f0);
        singles.push({
          x: px,
          y: 1,
          z: pz,
          mcBlock: 'minecraft:heavy_weighted_pressure_plate',
          phase: 'doors',
          label: 'Weighted airlock pressure plate',
        });
      }
    }
  }

  // =========================================================================
  // 8. COMPILE COMMAND LIST
  // =========================================================================
  const commands: CommandEntry[] = [];
  boxes.forEach((b, idx) => {
    const c1 = fmtXYZ(b.x1, b.y1, b.z1, config);
    const c2 = fmtXYZ(b.x2, b.y2, b.z2, config);
    commands.push({
      id: `fill-${idx}`,
      phase: b.phase,
      label: b.comment || `Fill ${b.mcBlock.replace('minecraft:', '')}`,
      command: `fill ${c1} ${c2} ${b.mcBlock}`,
    });
  });

  singles.forEach((s, idx) => {
    const c = fmtXYZ(s.x, s.y, s.z, config);
    commands.push({
      id: `setblock-${idx}`,
      phase: s.phase,
      label: s.label,
      command: `setblock ${c} ${s.mcBlock} replace`,
      note: s.note,
    });
  });

  // Add helpful gamerule & welcome command
  if (config.doors === 'command_proximity' || config.lighting === 'command_time_grid') {
    const gameruleName =
      config.version === '26+' ? 'command_block_output' : 'commandBlockOutput';
    commands.unshift({
      id: 'setup-gamerule',
      phase: 'foundation',
      label: 'Silence command block chat spam',
      command: `gamerule ${gameruleName} false`,
      note: 'Recommended before placing automatic command blocks',
    });
  }

  const voxels = Array.from(cells.values());
  const lampCount = voxels.filter((v) => v.role === 'lamp' || v.role === 'lantern').length;
  const doorBlockCount = voxels.filter((v) => v.isDoorLeaf).length;
  const sensorCount = voxels.filter(
    (v) => v.role === 'daylight_sensor' || v.role === 'sculk_sensor' || v.role === 'command_block',
  ).length;

  return {
    dimensions: {
      width: (halfW + yardMarginX) * 2 + 1,
      height: chimneyTop + 4,
      depth: halfD * 2 + yardFrontZ + yardBackZ + 1,
      minY: -3,
    },
    voxels,
    commands,
    stats: {
      totalBlocks: voxels.length,
      commandCount: commands.length,
      lampCount,
      doorBlockCount,
      sensorCount,
    },
    doorOrigin: {
      x: (doorMinX + doorMaxX) / 2,
      y: 1,
      z: doorZ,
      width: doorWidth,
      height: doorHeight,
    },
  };
}
