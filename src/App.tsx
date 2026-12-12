import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Compass,
  DoorOpen,
  Eye,
  Footprints,
  Layers,
  Moon,
  Sun,
  Sunrise,
} from 'lucide-react';
import { CommandSuiteModal } from './components/CommandSuiteModal';
import {
  CameraPreset,
  LayerFilter,
  MansionViewport,
} from './components/MansionViewport';
import { RedstoneGuideModal } from './components/RedstoneGuideModal';
import { generateMansionBlueprint } from './mansion/blueprint';
import { SIZE_SPECS, STYLE_PALETTES } from './mansion/palettes';
import {
  DoorSystem,
  LightingSystem,
  MansionConfig,
  MansionSize,
  MansionStyle,
} from './mansion/types';

type DockTab = 'architecture' | 'lighting' | 'doors' | 'layers';

const DEFAULT_CONFIG: MansionConfig = {
  style: 'oak_manor',
  size: 'grand',
  lighting: 'command_time_grid',
  doors: 'command_proximity',
  version: '1.21',
  useRelativeCoords: true,
  origin: { x: 0, y: 64, z: 0 },
  ownerFilter: '',
  includeFurnishings: true,
  includeLandscaping: true,
};

function formatMcTime(ticks: number): string {
  const totalHours = ((ticks / 1000 + 6) % 24 + 24) % 24;
  const hrs = Math.floor(totalHours);
  const mins = Math.floor((totalHours - hrs) * 60);
  const label =
    ticks >= 12500 || ticks < 500
      ? 'Night · Auto Lights ON'
      : ticks >= 11000
        ? 'Dusk · Transitioning'
        : 'Daylight · Auto Lights OFF';
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')} · ${label}`;
}

export default function App() {
  const [config, setConfig] = useState<MansionConfig>(DEFAULT_CONFIG);
  const [dockTab, setDockTab] = useState<DockTab>('architecture');
  const [dockOpen, setDockOpen] = useState(true);
  const [timeOfDay, setTimeOfDay] = useState<number>(15500); // Start at evening dusk so auto-lights glow
  const [doorTestActive, setDoorTestActive] = useState<boolean>(true);
  const [explodeAmount, setExplodeAmount] = useState<number>(0);
  const [layerFilter, setLayerFilter] = useState<LayerFilter>('all');
  const [circuitXray, setCircuitXray] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [presetNonce, setPresetNonce] = useState<number>(0);

  const [commandSuiteOpen, setCommandSuiteOpen] = useState(false);
  const [redstoneGuideOpen, setRedstoneGuideOpen] = useState(false);

  const blueprint = useMemo(() => generateMansionBlueprint(config), [config]);

  const updateConfig = (patch: Partial<MansionConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const triggerPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setPresetNonce((n) => n + 1);
  };

  // Keyboard shortcut 'H' to collapse/expand bottom dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activePalette = STYLE_PALETTES[config.style];
  const activeSpec = SIZE_SPECS[config.size];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b1120] text-slate-100 select-none">
      {/* Full-Viewport 3D Scene */}
      <MansionViewport
        blueprint={blueprint}
        lightingMode={config.lighting}
        timeOfDay={timeOfDay}
        doorTestActive={doorTestActive}
        explodeAmount={explodeAmount}
        layerFilter={layerFilter}
        circuitXray={circuitXray}
        cameraPreset={cameraPreset}
        presetNonce={presetNonce}
      />

      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="pointer-events-auto absolute top-0 right-0 left-0 z-20 flex items-center justify-between gap-8 border-b border-white/10 bg-[#0d121c]/90 px-6 py-3.5">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            triggerPreset('hero');
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          MansionCraft
        </a>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            onClick={() => {
              setCommandSuiteOpen(false);
              setRedstoneGuideOpen(false);
              triggerPreset('hero');
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline underline-offset-4"
          >
            3D Blueprint
          </button>
          <button
            onClick={() => setCommandSuiteOpen(true)}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline underline-offset-4"
          >
            Command Suite
          </button>
          <button
            onClick={() => setRedstoneGuideOpen(true)}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline underline-offset-4"
          >
            Redstone Guide
          </button>
          <button
            onClick={() => {
              setDockOpen(true);
              setDockTab('layers');
              triggerPreset('subfloor');
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline underline-offset-4"
          >
            Sub-floor View
          </button>
        </nav>

        {/* Zone 3: 1 Primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            onClick={() => setCommandSuiteOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-amber-400"
          >
            <Code2 className="h-4 w-4" />
            Export Commands
          </button>
        </div>
      </header>

      {/* Subtle Unboxed Spec Summary (Top-Left, Below Header) */}
      <div className="pointer-events-none absolute top-[70px] left-6 z-10 flex flex-wrap items-center gap-2 text-xs text-slate-300">
        <span className="font-medium text-white">{activePalette.name}</span>
        <span aria-hidden="true">·</span>
        <span>{activeSpec.name}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{blueprint.stats.totalBlocks.toLocaleString()} blocks</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{blueprint.stats.commandCount} commands</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{formatMcTime(timeOfDay)}</span>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div
        className={`pointer-events-auto fixed bottom-5 left-1/2 z-20 w-[min(940px,94vw)] -translate-x-1/2 transition-transform duration-200 ease-out ${
          dockOpen ? 'translate-y-0' : 'translate-y-[calc(100%-34px)]'
        }`}
      >
        {/* Collapse / Expand Handle */}
        <div className="flex justify-center">
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/10 bg-[#101624] px-4 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap transition-colors hover:text-white"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Hide Controls
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Show Controls
              </>
            )}
          </button>
        </div>

        {/* Main Dock Surface (Solid/Semi-opaque without backdrop-blur for WebGL perf) */}
        <div className="rounded-xl border border-white/10 bg-[#101624]/95 p-4 shadow-2xl">
          {/* Dock Tabs + Quick Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#0a0e17] p-1">
              {(
                [
                  { id: 'architecture', label: 'Architecture', icon: Compass },
                  { id: 'lighting', label: 'Auto Lighting', icon: Sun },
                  { id: 'doors', label: 'Auto Doors', icon: DoorOpen },
                  { id: 'layers', label: 'Layers & X-Ray', icon: Layers },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = dockTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setDockTab(tab.id)}
                    className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Instant Interactive Simulation Toggles */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setDoorTestActive((v) => !v)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  doorTestActive
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                <Footprints className="h-3.5 w-3.5" />
                {doorTestActive ? 'Player Approach: On' : 'Test Auto-Doors'}
              </button>

              <button
                onClick={() => setCircuitXray((v) => !v)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  circuitXray
                    ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Circuit X-Ray
              </button>
            </div>
          </div>

          {/* Active Tab Content */}
          <div className="pt-3.5">
            {dockTab === 'architecture' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {/* Style */}
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Material Palette
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(STYLE_PALETTES) as MansionStyle[]).map((st) => (
                      <button
                        key={st}
                        onClick={() => updateConfig({ style: st })}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          config.style === st
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {STYLE_PALETTES[st].name.replace('Grand ', '').replace('Modern ', '')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Size */}
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Estate Scale
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(SIZE_SPECS) as MansionSize[]).map((sz) => (
                      <button
                        key={sz}
                        onClick={() => updateConfig({ size: sz })}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          config.size === sz
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {SIZE_SPECS[sz].name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Add-ons */}
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Estate Details
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() =>
                        updateConfig({ includeFurnishings: !config.includeFurnishings })
                      }
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        config.includeFurnishings
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                      }`}
                    >
                      Stairs & Hearth
                    </button>
                    <button
                      onClick={() =>
                        updateConfig({ includeLandscaping: !config.includeLandscaping })
                      }
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        config.includeLandscaping
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                      }`}
                    >
                      Garden & Path
                    </button>
                  </div>
                </div>
              </div>
            )}

            {dockTab === 'lighting' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Automatic Lighting Logic
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'command_time_grid', label: 'Command Dusk Grid' },
                        { id: 'daylight_redstone', label: 'Daylight + Redstone' },
                        { id: 'sculk_occupancy', label: 'Sculk Motion + Dusk' },
                      ] as { id: LightingSystem; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => updateConfig({ lighting: opt.id })}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          config.lighting === opt.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-400">
                      Minecraft Time-of-Day Test ({timeOfDay} ticks)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setTimeOfDay(6000)}
                        className="flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-slate-300 hover:bg-slate-800"
                      >
                        <Sun className="h-3 w-3" /> Noon
                      </button>
                      <button
                        onClick={() => setTimeOfDay(12800)}
                        className="flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-slate-300 hover:bg-slate-800"
                      >
                        <Sunrise className="h-3 w-3" /> Dusk
                      </button>
                      <button
                        onClick={() => setTimeOfDay(18000)}
                        className="flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-slate-300 hover:bg-slate-800"
                      >
                        <Moon className="h-3 w-3" /> Night
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={23999}
                    step={100}
                    value={timeOfDay}
                    onChange={(e) => setTimeOfDay(Number(e.target.value))}
                    className="h-2 w-full cursor-pointer accent-amber-500"
                    aria-label="Minecraft Time of Day"
                  />
                </div>
              </div>
            )}

            {dockTab === 'doors' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Automatic Door Mechanism
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'command_proximity', label: 'Command Proximity (3×3)' },
                        { id: 'piston_flush', label: 'Sticky Piston Flush' },
                        { id: 'iron_airlock', label: 'Iron Airlock Plates' },
                      ] as { id: DoorSystem; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => updateConfig({ doors: opt.id })}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          config.doors === opt.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-400">
                    Owner Whitelist (optional player name for private doors)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Leave blank for any player (@a)"
                      value={config.ownerFilter}
                      onChange={(e) => updateConfig({ ownerFilter: e.target.value })}
                      disabled={config.doors !== 'command_proximity'}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>
            )}

            {dockTab === 'layers' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {/* Camera Presets */}
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Camera Angle
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'hero', label: 'Hero' },
                        { id: 'front', label: 'Entrance' },
                        { id: 'top', label: 'Top Plan' },
                        { id: 'subfloor', label: 'Sub-floor' },
                      ] as { id: CameraPreset; label: string }[]
                    ).map((cam) => (
                      <button
                        key={cam.id}
                        onClick={() => triggerPreset(cam.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          cameraPreset === cam.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Layer Isolation */}
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Inspect Structural Layer
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'foundation', label: 'Base' },
                        { id: 'ground', label: 'Floor 1' },
                        { id: 'second', label: 'Floor 2' },
                        { id: 'roof', label: 'Roof' },
                        { id: 'automation', label: 'Redstone' },
                      ] as { id: LayerFilter; label: string }[]
                    ).map((lf) => (
                      <button
                        key={lf.id}
                        onClick={() => setLayerFilter(lf.id)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                          layerFilter === lf.id
                            ? 'bg-slate-700 text-white'
                            : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {lf.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Exploded Separation */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
                    <span className="font-medium">Exploded Story Separation</span>
                    <span className="tabular-nums">{Math.round(explodeAmount * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={explodeAmount}
                    onChange={(e) => setExplodeAmount(Number(e.target.value))}
                    className="h-2 w-full cursor-pointer accent-amber-500"
                    aria-label="Exploded Story Separation"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <CommandSuiteModal
        open={commandSuiteOpen}
        onClose={() => setCommandSuiteOpen(false)}
        config={config}
        onChangeConfig={updateConfig}
        blueprint={blueprint}
      />

      <RedstoneGuideModal
        open={redstoneGuideOpen}
        onClose={() => setRedstoneGuideOpen(false)}
        config={config}
      />
    </div>
  );
}
