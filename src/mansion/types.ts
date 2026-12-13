export type MansionStyle = 'oak_manor' | 'quartz_villa' | 'deepslate_citadel';
export type MansionSize = 'compact' | 'grand' | 'estate';
export type LightingSystem = 'daylight_redstone' | 'command_time_grid' | 'sculk_occupancy';
export type DoorSystem = 'command_proximity' | 'piston_flush' | 'iron_airlock';
export type McVersion = '26+' | '1.21' | '1.20.4';

export interface MansionConfig {
  style: MansionStyle;
  size: MansionSize;
  lighting: LightingSystem;
  doors: DoorSystem;
  version: McVersion;
  useRelativeCoords: boolean;
  origin: { x: number; y: number; z: number };
  ownerFilter: string;
  includeFurnishings: boolean;
  includeLandscaping: boolean;
}

export type VoxelRole =
  | 'foundation'
  | 'wall'
  | 'pillar'
  | 'trim'
  | 'floor'
  | 'roof'
  | 'glass'
  | 'door_panel'
  | 'door_frame'
  | 'lamp'
  | 'lantern'
  | 'daylight_sensor'
  | 'redstone_wire'
  | 'piston'
  | 'command_block'
  | 'sculk_sensor'
  | 'foliage'
  | 'grass'
  | 'path'
  | 'water'
  | 'wood_accent'
  | 'bookshelf'
  | 'hearth';

export interface VoxelBlock {
  x: number;
  y: number;
  z: number;
  mcBlock: string; // Exact Minecraft block state string e.g. "minecraft:oak_planks"
  role: VoxelRole;
  layer: 'foundation' | 'ground' | 'second' | 'roof' | 'automation';
  colorHex: number;
  litColorHex?: number;
  isDoorLeaf?: boolean;
  doorSide?: 'left' | 'right' | 'center';
  isInteriorLight?: boolean;
  isExteriorLight?: boolean;
}

export interface FillBox {
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  mcBlock: string;
  phase: 'foundation' | 'structure' | 'second_floor' | 'roof' | 'lighting' | 'doors' | 'interior';
  comment?: string;
}

export interface CommandEntry {
  id: string;
  phase: 'foundation' | 'structure' | 'second_floor' | 'roof' | 'lighting' | 'doors' | 'interior';
  label: string;
  command: string;
  note?: string;
}

export interface BlueprintResult {
  dimensions: { width: number; height: number; depth: number; minY: number };
  voxels: VoxelBlock[];
  commands: CommandEntry[];
  stats: {
    totalBlocks: number;
    commandCount: number;
    lampCount: number;
    doorBlockCount: number;
    sensorCount: number;
  };
  doorOrigin: { x: number; y: number; z: number; width: number; height: number };
}
