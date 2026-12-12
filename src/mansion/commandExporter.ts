import JSZip from 'jszip';
import { BlueprintResult, MansionConfig } from './types';

function escapeNbtString(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function buildMcfunctionText(blueprint: BlueprintResult, config: MansionConfig): string {
  const header = [
    `# MansionCraft Architect — Generated Mansion Build Function`,
    `# Style: ${config.style} | Size: ${config.size} | Lighting: ${config.lighting} | Doors: ${config.doors}`,
    `# Target: Minecraft Java Edition ${config.version}`,
    `# Total Blocks: ${blueprint.stats.totalBlocks} | Commands: ${blueprint.stats.commandCount}`,
    ``,
  ];

  const grouped = new Map<string, string[]>();
  for (const cmd of blueprint.commands) {
    if (!grouped.has(cmd.phase)) grouped.set(cmd.phase, []);
    grouped.get(cmd.phase)!.push(cmd.command);
  }

  const lines: string[] = [...header];
  for (const [phase, cmds] of grouped.entries()) {
    lines.push(`# --- Phase: ${phase.toUpperCase()} ---`);
    lines.push(...cmds);
    lines.push('');
  }

  lines.push(
    `tellraw @a {"text":"[MansionCraft] Mansion constructed with automated lighting and doors.","color":"gold"}`,
  );

  return lines.join('\n');
}

/**
 * Generates a single-paste Command Block Combiner command using a falling_block
 * command minecart stack (Java Edition).
 */
export function buildOneCommandCombiner(blueprint: BlueprintResult, config: MansionConfig): string {
  const cmds = blueprint.commands.map((c) => c.command);
  // Wrap commands into minecart passengers
  const passengers = [
    `{id:"minecraft:command_block_minecart",Command:"gamerule commandBlockOutput false"}`,
    ...cmds.map((cmd) => `{id:"minecraft:command_block_minecart",Command:"${escapeNbtString(cmd)}"}`),
    `{id:"minecraft:command_block_minecart",Command:"setblock ~ ~1 ~ minecraft:command_block{auto:1,Command:\\"fill ~ ~ ~ ~ ~-3 ~ minecraft:air\\"}"}`,
    `{id:"minecraft:command_block_minecart",Command:"kill @e[type=minecraft:command_block_minecart,distance=..2]"}`,
  ];

  const packStr = passengers.join(',');
  // In 1.20.5+/1.21, TileEntityData inside falling_block uses block_state
  if (config.version === '1.21') {
    return `summon minecraft:falling_block ~ ~1 ~ {BlockState:{Name:"minecraft:redstone_block"},Time:1,Passengers:[{id:"minecraft:falling_block",BlockState:{Name:"minecraft:activator_rail"},Time:1,Passengers:[${packStr}]}]}`;
  }
  return `summon minecraft:falling_block ~ ~1 ~ {BlockState:{Name:"minecraft:redstone_block"},Time:1,Passengers:[{id:"minecraft:falling_block",BlockState:{Name:"minecraft:activator_rail"},Time:1,Passengers:[${packStr}]}]}`;
}

/**
 * Exports a ready-to-drop Minecraft Java Edition Datapack (.zip)
 * Supports 1.21 (`function/` singular, pack_format 48) and 1.20.4 (`functions/` plural, pack_format 26).
 */
export async function exportDatapackZip(
  blueprint: BlueprintResult,
  config: MansionConfig,
): Promise<Blob> {
  const zip = new JSZip();
  const packFormat = config.version === '1.21' ? 48 : 26;
  const funcFolder = config.version === '1.21' ? 'function' : 'functions';

  const mcmeta = {
    pack: {
      pack_format: packFormat,
      description: `MansionCraft Automated Mansion (${config.style} / ${config.size})`,
    },
  };

  zip.file('pack.mcmeta', JSON.stringify(mcmeta, null, 2));
  zip.file(`data/mansion/${funcFolder}/build.mcfunction`, buildMcfunctionText(blueprint, config));

  const readme = [
    `MansionCraft Architect — Datapack Installation`,
    `==============================================`,
    `1. Copy this .zip file into your Minecraft world's "datapacks" folder:`,
    `   .minecraft/saves/<YourWorld>/datapacks/`,
    `2. Open your world (or run /reload in chat).`,
    `3. Stand at your desired mansion center (facing South/+Z) and run:`,
    `   /function mansion:build`,
    ``,
    `Note: Automatic doors and lighting command blocks will activate automatically.`,
  ].join('\n');

  zip.file('README.txt', readme);

  return zip.generateAsync({ type: 'blob' });
}
