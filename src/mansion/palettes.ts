import { MansionSize, MansionStyle } from './types';

export interface StylePalette {
  id: MansionStyle;
  name: string;
  subtitle: string;
  foundation: string;
  wall: string;
  pillar: string;
  trim: string;
  floor: string;
  secondFloor: string;
  roof: string;
  roofRidge: string;
  glass: string;
  doorPanel: string;
  doorFrame: string;
  path: string;
  fence: string;
  stair: string;
  accent: string;
  colors: {
    foundation: number;
    wall: number;
    pillar: number;
    trim: number;
    floor: number;
    roof: number;
    glass: number;
    doorPanel: number;
    doorFrame: number;
    path: number;
    accent: number;
  };
}

export const STYLE_PALETTES: Record<MansionStyle, StylePalette> = {
  oak_manor: {
    id: 'oak_manor',
    name: 'Grand Oak Manor',
    subtitle: 'Stone bricks, stripped oak timber & deepslate roof',
    foundation: 'minecraft:stone_bricks',
    wall: 'minecraft:white_concrete',
    pillar: 'minecraft:stripped_dark_oak_log',
    trim: 'minecraft:dark_oak_planks',
    floor: 'minecraft:oak_planks',
    secondFloor: 'minecraft:spruce_planks',
    roof: 'minecraft:deepslate_tiles',
    roofRidge: 'minecraft:polished_deepslate',
    glass: 'minecraft:light_blue_stained_glass_pane',
    doorPanel: 'minecraft:dark_oak_planks',
    doorFrame: 'minecraft:chiseled_stone_bricks',
    path: 'minecraft:cobblestone',
    fence: 'minecraft:dark_oak_fence',
    stair: 'minecraft:oak_stairs',
    accent: 'minecraft:polished_andesite',
    colors: {
      foundation: 0x7a7f86,
      wall: 0xe6e4de,
      pillar: 0x4b3321,
      trim: 0x5d3f28,
      floor: 0xb68b52,
      roof: 0x363b42,
      glass: 0x7cb9d8,
      doorPanel: 0x4b321e,
      doorFrame: 0x676d74,
      path: 0x8b8f94,
      accent: 0x9fa5ab,
    },
  },
  quartz_villa: {
    id: 'quartz_villa',
    name: 'Modern Quartz Villa',
    subtitle: 'Smooth quartz, dark oak louvers & tinted panoramic glass',
    foundation: 'minecraft:polished_deepslate',
    wall: 'minecraft:smooth_quartz',
    pillar: 'minecraft:gray_concrete',
    trim: 'minecraft:dark_oak_planks',
    floor: 'minecraft:birch_planks',
    secondFloor: 'minecraft:smooth_quartz_slab[type=top]',
    roof: 'minecraft:black_concrete',
    roofRidge: 'minecraft:smooth_quartz',
    glass: 'minecraft:tinted_glass',
    doorPanel: 'minecraft:light_blue_stained_glass',
    doorFrame: 'minecraft:quartz_pillar',
    path: 'minecraft:smooth_stone',
    fence: 'minecraft:iron_bars',
    stair: 'minecraft:quartz_stairs',
    accent: 'minecraft:sea_lantern',
    colors: {
      foundation: 0x41464d,
      wall: 0xf1eee9,
      pillar: 0x3b4046,
      trim: 0x6d4a2f,
      floor: 0xd6c08d,
      roof: 0x212429,
      glass: 0x4d6b80,
      doorPanel: 0x82cbe8,
      doorFrame: 0xe5e0d8,
      path: 0xa4a9ae,
      accent: 0x99d9cf,
    },
  },
  deepslate_citadel: {
    id: 'deepslate_citadel',
    name: 'Deepslate Citadel',
    subtitle: 'Polished blackstone, weathered copper & crimson timber',
    foundation: 'minecraft:polished_blackstone_bricks',
    wall: 'minecraft:deepslate_bricks',
    pillar: 'minecraft:polished_basalt',
    trim: 'minecraft:oxidized_copper',
    floor: 'minecraft:crimson_planks',
    secondFloor: 'minecraft:dark_oak_planks',
    roof: 'minecraft:oxidized_cut_copper',
    roofRidge: 'minecraft:waxed_copper_block',
    glass: 'minecraft:orange_stained_glass_pane',
    doorPanel: 'minecraft:iron_block',
    doorFrame: 'minecraft:gilded_blackstone',
    path: 'minecraft:cobbled_deepslate',
    fence: 'minecraft:nether_brick_fence',
    stair: 'minecraft:polished_blackstone_brick_stairs',
    accent: 'minecraft:copper_bulb',
    colors: {
      foundation: 0x2d2932,
      wall: 0x474a51,
      pillar: 0x5c5c63,
      trim: 0x4e8c79,
      floor: 0x733245,
      roof: 0x4a8e7a,
      glass: 0xd98a3b,
      doorPanel: 0xc9ced4,
      doorFrame: 0x785c2d,
      path: 0x4d5058,
      accent: 0xc26c3b,
    },
  },
};

export interface SizeSpec {
  id: MansionSize;
  name: string;
  halfW: number; // X spans [-halfW .. +halfW]
  halfD: number; // Z spans [-halfD .. +halfD]
  groundH: number;
  secondH: number;
  summary: string;
}

export const SIZE_SPECS: Record<MansionSize, SizeSpec> = {
  compact: {
    id: 'compact',
    name: 'Townhouse',
    halfW: 8, // 17 wide
    halfD: 6, // 13 deep
    groundH: 5,
    secondH: 4,
    summary: '17 × 13 footprint · 2 stories',
  },
  grand: {
    id: 'grand',
    name: 'Grand Manor',
    halfW: 11, // 23 wide
    halfD: 8, // 17 deep
    groundH: 5,
    secondH: 5,
    summary: '23 × 17 footprint · Double foyer',
  },
  estate: {
    id: 'estate',
    name: 'Royal Estate',
    halfW: 14, // 29 wide
    halfD: 10, // 21 deep
    groundH: 6,
    secondH: 5,
    summary: '29 × 21 footprint · Courtyard pool',
  },
};
