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

  // Java 1.21.5+ / 26+ requires SNBT text components (unquoted keys) instead of strict JSON
  if (config.version === '26+') {
    lines.push(
      `tellraw @a {text:"[MansionCraft] Mansion constructed with automated lighting and doors.",color:"gold"}`,
    );
  } else {
    lines.push(
      `tellraw @a {"text":"[MansionCraft] Mansion constructed with automated lighting and doors.","color":"gold"}`,
    );
  }

  return lines.join('\n');
}

/**
 * Generates a single-paste Command Block Combiner command using a falling_block
 * command minecart stack (Java Edition).
 */
export function buildOneCommandCombiner(blueprint: BlueprintResult, config: MansionConfig): string {
  const cmds = blueprint.commands.map((c) => c.command);
  const gameruleCmd =
    config.version === '26+'
      ? 'gamerule command_block_output false'
      : 'gamerule commandBlockOutput false';

  const passengers = [
    `{id:"minecraft:command_block_minecart",Command:"${gameruleCmd}"}`,
    ...cmds.map((cmd) => `{id:"minecraft:command_block_minecart",Command:"${escapeNbtString(cmd)}"}`),
    `{id:"minecraft:command_block_minecart",Command:"setblock ~ ~1 ~ minecraft:command_block{auto:1b,Command:\\"fill ~ ~ ~ ~ ~-3 ~ minecraft:air\\"}"}`,
    `{id:"minecraft:command_block_minecart",Command:"kill @e[type=minecraft:command_block_minecart,distance=..2]"}`,
  ];

  const packStr = passengers.join(',');
  // Java 26+ uses {id:"..."} inside falling_block BlockState instead of legacy {Name:"..."}
  if (config.version === '26+') {
    return `summon minecraft:falling_block ~ ~1 ~ {BlockState:{id:"minecraft:redstone_block"},Time:1,Passengers:[{id:"minecraft:falling_block",BlockState:{id:"minecraft:activator_rail"},Time:1,Passengers:[${packStr}]}]}`;
  }
  return `summon minecraft:falling_block ~ ~1 ~ {BlockState:{Name:"minecraft:redstone_block"},Time:1,Passengers:[{id:"minecraft:falling_block",BlockState:{Name:"minecraft:activator_rail"},Time:1,Passengers:[${packStr}]}]}`;
}

/**
 * Exports a ready-to-drop Minecraft Java Edition Datapack (.zip)
 * - Java 26+: uses min_format [101, 1] / max_format 200 (covers 26.1, 26.2, 26.3+) and `function/`
 * - Java 1.21: uses pack_format 48 + supported_formats [48, 81] and `function/`
 * - Java 1.20.4: uses pack_format 26 and `functions/`
 */
export async function exportDatapackZip(
  blueprint: BlueprintResult,
  config: MansionConfig,
): Promise<Blob> {
  const zip = new JSZip();
  const funcFolder = config.version === '1.20.4' ? 'functions' : 'function';
  const description = `MansionCraft Automated Mansion (${config.style} / ${config.size})`;

  const mcmeta =
    config.version === '26+'
      ? {
          pack: {
            description,
            min_format: [101, 1],
            max_format: 200,
          },
        }
      : config.version === '1.21'
        ? {
            pack: {
              pack_format: 48,
              supported_formats: [48, 81],
              description,
            },
          }
        : {
            pack: {
              pack_format: 26,
              description,
            },
          };

  zip.file('pack.mcmeta', JSON.stringify(mcmeta, null, 2));
  zip.file(`data/mansion/${funcFolder}/build.mcfunction`, buildMcfunctionText(blueprint, config));

  const readme = [
    `MansionCraft Architect — Datapack Installation (Java ${config.version})`,
    `========================================================================`,
    `1. Copy this .zip file into your Minecraft world's "datapacks" folder:`,
    `   .minecraft/saves/<YourWorld>/datapacks/`,
    `2. Open your world (or run /reload in chat).`,
    `3. Stand at your desired mansion center (facing North/-Z) and run:`,
    `   /function mansion:build`,
    ``,
    `Note: Automatic doors and lighting command blocks will activate automatically.`,
  ].join('\n');

  zip.file('README.txt', readme);

  return zip.generateAsync({ type: 'blob' });
}
