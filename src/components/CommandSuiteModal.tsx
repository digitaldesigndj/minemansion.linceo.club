import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Terminal, X } from 'lucide-react';
import {
  buildMcfunctionText,
  buildOneCommandCombiner,
  exportDatapackZip,
} from '../mansion/commandExporter';
import { BlueprintResult, CommandEntry, MansionConfig, McVersion } from '../mansion/types';

interface CommandSuiteModalProps {
  open: boolean;
  onClose: () => void;
  config: MansionConfig;
  onChangeConfig: (patch: Partial<MansionConfig>) => void;
  blueprint: BlueprintResult;
}

const PHASE_LABELS: Record<CommandEntry['phase'], string> = {
  foundation: '01. Foundation & Lawn',
  structure: '02. Ground Floor Shell',
  second_floor: '03. Second Floor & Balcony',
  roof: '04. Roofline & Gables',
  interior: '05. Staircase & Hearth',
  lighting: '06. Automatic Lighting',
  doors: '07. Automatic Doors',
};

export const CommandSuiteModal: React.FC<CommandSuiteModalProps> = ({
  open,
  onClose,
  config,
  onChangeConfig,
  blueprint,
}) => {
  const [exportTab, setExportTab] = useState<'datapack' | 'commands' | 'combiner'>('datapack');
  const [phaseFilter, setPhaseFilter] = useState<'all' | CommandEntry['phase']>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const mcfunctionText = useMemo(
    () => buildMcfunctionText(blueprint, config),
    [blueprint, config],
  );
  const combinerCommand = useMemo(
    () => buildOneCommandCombiner(blueprint, config),
    [blueprint, config],
  );

  const filteredCommands = useMemo(() => {
    if (phaseFilter === 'all') return blueprint.commands;
    return blueprint.commands.filter((c) => c.phase === phaseFilter);
  }, [blueprint.commands, phaseFilter]);

  if (!open) return null;

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const blob = await exportDatapackZip(blueprint, config);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const verTag = config.version === '26+' ? '26plus' : config.version;
      a.href = url;
      a.download = `mansioncraft-${config.style}-${config.size}-mc${verTag}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadMcfunction = () => {
    const blob = new Blob([mcfunctionText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `build.mcfunction`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="command-suite-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0f141e] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2
              id="command-suite-title"
              className="font-display text-xl font-semibold text-slate-100"
            >
              Minecraft Command & Datapack Suite
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {blueprint.stats.totalBlocks.toLocaleString()} blocks · {blueprint.stats.commandCount}{' '}
              commands · {blueprint.stats.lampCount} automated lamps · {blueprint.stats.sensorCount}{' '}
              sensors & controllers
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Command Suite"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Coordinate & Version Configuration Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-[#0b0f17] px-6 py-3">
          <div className="flex flex-wrap items-center gap-4">
            {/* Version Switch */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Java Edition</span>
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                {(['26+', '1.21', '1.20.4'] as McVersion[]).map((ver) => (
                  <button
                    key={ver}
                    onClick={() => onChangeConfig({ version: ver })}
                    className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      config.version === ver
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ver === '26+' ? '26.1+' : ver}
                  </button>
                ))}
              </div>
            </div>

            {/* Coordinate Mode */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Coordinates</span>
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                <button
                  onClick={() => onChangeConfig({ useRelativeCoords: true })}
                  className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    config.useRelativeCoords
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Relative (~ ~ ~)
                </button>
                <button
                  onClick={() => onChangeConfig({ useRelativeCoords: false })}
                  className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    !config.useRelativeCoords
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Absolute (X Y Z)
                </button>
              </div>
            </div>

            {!config.useRelativeCoords && (
              <div className="flex items-center gap-2">
                {(['x', 'y', 'z'] as const).map((axis) => (
                  <label key={axis} className="flex items-center gap-1 text-xs text-slate-400">
                    <span className="uppercase">{axis}</span>
                    <input
                      type="number"
                      value={config.origin[axis]}
                      onChange={(e) =>
                        onChangeConfig({
                          origin: {
                            ...config.origin,
                            [axis]: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-16 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-slate-100 tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Export Format Tabs */}
          <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
            <button
              onClick={() => setExportTab('datapack')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                exportTab === 'datapack'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Datapack (.mcfunction)
            </button>
            <button
              onClick={() => setExportTab('commands')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                exportTab === 'commands'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Step-by-Step ({blueprint.commands.length})
            </button>
            <button
              onClick={() => setExportTab('combiner')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                exportTab === 'combiner'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              One-Command Block
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="studio-scroll flex-1 overflow-y-auto p-6">
          {exportTab === 'datapack' && (
            <div className="space-y-5">
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5 md:flex-row md:items-center">
                <div className="max-w-xl">
                  <h3 className="font-display text-base font-semibold text-white">
                    Ready-to-Drop Minecraft Datapack
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">
                    The cleanest way to build the entire mansion in one command without chat
                    character limits. Drop the downloaded archive into{' '}
                    <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-amber-300">
                      saves/&lt;World&gt;/datapacks/
                    </code>
                    , run <code className="font-mono text-xs text-amber-300">/reload</code>, then
                    execute{' '}
                    <code className="font-mono text-xs text-amber-300">/function mansion:build</code>.
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  <button
                    onClick={handleDownloadZip}
                    disabled={downloading}
                    className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 whitespace-nowrap transition-colors hover:bg-amber-400 disabled:opacity-60"
                  >
                    <Download className="h-4 w-4" />
                    {downloading ? 'Packaging...' : 'Download Datapack (.zip)'}
                  </button>
                  <button
                    onClick={handleDownloadMcfunction}
                    className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-700"
                  >
                    <Download className="h-4 w-4" />
                    build.mcfunction
                  </button>
                  <button
                    onClick={() => copyText(mcfunctionText, 'mcfunction')}
                    className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-700"
                  >
                    {copiedKey === 'mcfunction' ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copiedKey === 'mcfunction' ? 'Copied' : 'Copy Script'}
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                  <span>
                    data/mansion/{config.version === '1.20.4' ? 'functions' : 'function'}/build.mcfunction
                    {config.version === '26+' && ' · pack.mcmeta min_format [101, 1]–200'}
                  </span>
                  <span className="tabular-nums">{mcfunctionText.split('\n').length} lines</span>
                </div>
                <pre className="studio-scroll max-h-80 overflow-auto rounded-xl border border-slate-800 bg-[#080b11] p-4 font-mono text-xs leading-relaxed text-slate-300">
                  {mcfunctionText}
                </pre>
              </div>
            </div>
          )}

          {exportTab === 'commands' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1">
                  <button
                    onClick={() => setPhaseFilter('all')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      phaseFilter === 'all'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    All Phases
                  </button>
                  {(Object.keys(PHASE_LABELS) as CommandEntry['phase'][]).map((ph) => (
                    <button
                      key={ph}
                      onClick={() => setPhaseFilter(ph)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        phaseFilter === ph
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {PHASE_LABELS[ph]}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() =>
                    copyText(
                      filteredCommands.map((c) => `/${c.command}`).join('\n'),
                      'filtered-all',
                    )
                  }
                  className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap transition-colors hover:bg-amber-400"
                >
                  {copiedKey === 'filtered-all' ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copiedKey === 'filtered-all'
                    ? 'Copied List'
                    : `Copy ${filteredCommands.length} Commands`}
                </button>
              </div>

              <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#0b0f17]">
                {filteredCommands.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex flex-col justify-between gap-3 p-4 md:flex-row md:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="font-mono text-amber-400 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-200">{entry.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{PHASE_LABELS[entry.phase]}</span>
                      </div>
                      <code className="mt-1.5 block overflow-x-auto rounded-lg bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300">
                        /{entry.command}
                      </code>
                      {entry.note && (
                        <p className="mt-1.5 text-xs text-slate-400">{entry.note}</p>
                      )}
                    </div>
                    <button
                      onClick={() => copyText(`/${entry.command}`, entry.id)}
                      className="flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-800 md:self-center"
                    >
                      {copiedKey === entry.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedKey === entry.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {exportTab === 'combiner' && (
            <div className="space-y-4">
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5 md:flex-row md:items-center">
                <div className="max-w-xl">
                  <h3 className="font-display text-base font-semibold text-white">
                    Single Command Block Combiner
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">
                    Give yourself a command block with{' '}
                    <code className="font-mono text-xs text-amber-300">
                      /give @p minecraft:command_block
                    </code>
                    , place it on the ground at your build origin, paste the command below inside,
                    and activate it with a redstone block or lever.
                  </p>
                </div>
                <button
                  onClick={() => copyText(combinerCommand, 'combiner')}
                  className="flex shrink-0 items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 whitespace-nowrap transition-colors hover:bg-amber-400"
                >
                  {copiedKey === 'combiner' ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Terminal className="h-4 w-4" />
                  )}
                  {copiedKey === 'combiner' ? 'Copied Command' : 'Copy One-Command'}
                </button>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                  <span>Command Block Payload (paste inside Impulse Command Block)</span>
                  <span className="tabular-nums">
                    {combinerCommand.length.toLocaleString()} / 32,500 chars
                  </span>
                </div>
                <textarea
                  readOnly
                  value={combinerCommand}
                  rows={10}
                  className="studio-scroll w-full rounded-xl border border-slate-800 bg-[#080b11] p-4 font-mono text-xs leading-relaxed text-amber-200 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
