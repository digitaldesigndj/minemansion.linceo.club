import React from 'react';
import { X } from 'lucide-react';
import { MansionConfig } from '../mansion/types';

interface RedstoneGuideModalProps {
  open: boolean;
  onClose: () => void;
  config: MansionConfig;
}

export const RedstoneGuideModal: React.FC<RedstoneGuideModalProps> = ({
  open,
  onClose,
  config,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="redstone-guide-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0f141e] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2
              id="redstone-guide-title"
              className="font-display text-xl font-semibold text-slate-100"
            >
              Automation & Redstone Architecture
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              How your mansion executes automatic lighting and proximity doors in Minecraft
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Redstone Guide"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="studio-scroll space-y-6 overflow-y-auto p-6 text-sm leading-relaxed text-slate-300">
          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold text-white">
              01. Automatic Lighting System
            </h3>
            {config.lighting === 'daylight_redstone' && (
              <p>
                Roof-mounted <code className="font-mono text-xs text-amber-300">daylight_detector[inverted=true]</code>{' '}
                blocks invert sky brightness so their redstone power turns ON automatically when the
                sun sets (~12,500 ticks). Pathway lamp posts carry individual inverted sensors
                directly above each <code className="font-mono text-xs text-amber-300">redstone_lamp</code>,
                while attic redstone lines feed the foyer chandelier and interior ceiling lamps.
              </p>
            )}
            {config.lighting === 'command_time_grid' && (
              <p>
                A sub-floor vault at <code className="font-mono text-xs text-amber-300">Y = -3</code>{' '}
                reads the master roof daylight sensor using{' '}
                <code className="font-mono text-xs text-amber-300">
                  execute unless block ... daylight_detector[power=0]
                </code>
                . At dusk, repeating command blocks swap power blocks above each{' '}
                <code className="font-mono text-xs text-amber-300">redstone_lamp</code> to{' '}
                <code className="font-mono text-xs text-amber-300">redstone_block</code>, lighting
                every room and pathway simultaneously with zero redstone wire lag.
              </p>
            )}
            {config.lighting === 'sculk_occupancy' && (
              <p>
                Interior ceiling lamps pair directly with{' '}
                <code className="font-mono text-xs text-amber-300">sculk_sensor</code> nodes,
                activating automatically as you walk through each room and dimming after footsteps
                stop. Exterior garden pathway lamps run on independent inverted daylight sensors so
                the estate perimeter stays illuminated all night.
              </p>
            )}
          </section>

          <div className="h-px bg-slate-800" />

          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold text-white">
              02. Automatic Door Mechanism
            </h3>
            {config.doors === 'command_proximity' && (
              <p>
                Twin <code className="font-mono text-xs text-amber-300">repeating_command_block</code>{' '}
                controllers buried at <code className="font-mono text-xs text-amber-300">Y = -2</code>{' '}
                beneath both the front portico and rear patio monitor a 4.5-block radius using{' '}
                <code className="font-mono text-xs text-amber-300">
                  execute positioned ... if entity @a[distance=..4.5]
                </code>
                . Walking up smoothly clears the 3×3 doorway portal, and stepping away seals it
                shut—with optional player-name whitelisting for private multiplayer bases.
              </p>
            )}
            {config.doors === 'piston_flush' && (
              <p>
                Six concealed <code className="font-mono text-xs text-amber-300">sticky_piston</code>{' '}
                actuators flank the 3×3 entryway, held extended by sub-floor{' '}
                <code className="font-mono text-xs text-amber-300">redstone_torch</code> NOT-gates.
                Stepping onto the inner or outer{' '}
                <code className="font-mono text-xs text-amber-300">stone_pressure_plate</code>{' '}
                inverts the torch bus, retracting all door blocks cleanly into the wall pockets.
              </p>
            )}
            {config.doors === 'iron_airlock' && (
              <p>
                Dual <code className="font-mono text-xs text-amber-300">iron_door</code> leaves
                configured with mirrored <code className="font-mono text-xs text-amber-300">hinge=left</code>{' '}
                and <code className="font-mono text-xs text-amber-300">hinge=right</code> states
                open symmetrically when stepping onto the{' '}
                <code className="font-mono text-xs text-amber-300">
                  heavy_weighted_pressure_plate
                </code>{' '}
                threshold, keeping hostile mobs out while granting effortless hands-free entry.
              </p>
            )}
          </section>

          <div className="h-px bg-slate-800" />

          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold text-white">
              03. In-Game Setup Checklist
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
              <li>
                Use the <strong>3D Viewport → Circuit X-Ray</strong> toggle and{' '}
                <strong>Sub-floor</strong> camera preset to inspect exact command-block and wiring
                placements before building.
              </li>
              <li>
                Stand on flat ground facing North (negative Z) when running relative{' '}
                <code className="font-mono text-xs text-amber-300">~ ~ ~</code> commands so the
                grand portico faces toward you.
              </li>
              <li>
                Make sure{' '}
                <code className="font-mono text-xs text-amber-300">
                  /gamerule {config.version === '26+' ? 'command_block_output' : 'commandBlockOutput'} false
                </code>{' '}
                is active (included automatically in the export) to prevent repeating blocks from
                flooding chat.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
