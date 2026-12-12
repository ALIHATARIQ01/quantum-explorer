import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { KeyboardEvent } from 'react';
import {
  CNOT_MATRIX,
  CZ_MATRIX,
  formatComplex,
  GATE_INFO,
  operationLabel,
  runCircuitSteps,
  singleGateMatrix,
  SWAP_MATRIX,
  type GateName,
  type Operation,
  type SingleGateName,
} from '../engine';
import { stateToKet } from '../lib/format';
import { MatrixView } from './ui';

export type PaletteGate = Exclude<GateName, 'Rx' | 'Ry' | 'Rz'>;

const DEFAULT_GATES: PaletteGate[] = ['H', 'X', 'Y', 'Z', 'S', 'T', 'CNOT', 'CZ', 'SWAP'];
const TWO_QUBIT: PaletteGate[] = ['CNOT', 'CZ', 'SWAP'];

interface CircuitEditorProps {
  numQubits: number;
  ops: Operation[];
  /** Omit for a read-only diagram. */
  onChange?: (ops: Operation[]) => void;
  gates?: PaletteGate[];
  /** Number of gates already executed; the last executed column is highlighted. */
  activeStep?: number;
  maxOps?: number;
  /** If given, the inspector offers "Jump to this step". */
  onJumpToStep?: (step: number) => void;
}

const COL = 54;
const ROW = 54;
const LEFT = 58;

/** Make an SVG <g> behave like a button for mouse and keyboard users. */
function buttonProps(label: string, onActivate: () => void, onDelete?: () => void) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    onClick: onActivate,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onActivate();
      } else if (onDelete && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        onDelete();
      }
    },
    style: { cursor: 'pointer' },
  } as const;
}

/**
 * Circuit editor: pick a gate from the palette, then click a wire to append it.
 * Two-qubit gates take two clicks (first qubit = control, second = target).
 * Click a placed gate to inspect it: its matrix and the engine's state just
 * before and just after it. Remove it from the inspector or with Delete.
 */
export function CircuitEditor({ numQubits, ops, onChange, gates = DEFAULT_GATES, activeStep, maxOps = 14, onJumpToStep }: CircuitEditorProps) {
  const editable = Boolean(onChange);
  const [selected, setSelected] = useState<PaletteGate | null>(editable ? 'H' : null);
  const [pending, setPending] = useState<number | null>(null);
  const [inspected, setInspected] = useState<number | null>(null);
  const states = useMemo(() => runCircuitSteps(ops, numQubits), [ops, numQubits]);
  const inspectedOp = inspected !== null && inspected < ops.length ? ops[inspected] : null;

  const full = ops.length >= maxOps;
  const qubits = Array.from({ length: numQubits }, (_, q) => q);
  const cols = ops.length + (editable && !full ? 1 : 0);
  const width = LEFT + Math.max(cols, 1) * COL + 16;
  const height = numQubits * ROW + 8;
  const yOf = (q: number) => q * ROW + ROW / 2 + 4;
  const xOf = (col: number) => LEFT + col * COL + COL / 2;

  function choose(g: PaletteGate) {
    setSelected(g);
    setPending(null);
  }

  function clickWire(q: number) {
    if (!onChange || !selected || full) return;
    if (!TWO_QUBIT.includes(selected)) {
      onChange([...ops, { kind: 'single', gate: selected as SingleGateName, target: q }]);
      return;
    }
    if (pending === null) {
      setPending(q);
      return;
    }
    if (pending === q) {
      setPending(null);
      return;
    }
    const op: Operation =
      selected === 'CNOT'
        ? { kind: 'cnot', control: pending, target: q }
        : selected === 'CZ'
          ? { kind: 'cz', control: pending, target: q }
          : { kind: 'swap', a: pending, b: q };
    onChange([...ops, op]);
    setPending(null);
  }

  function remove(index: number) {
    if (!onChange) return;
    onChange(ops.filter((_, i) => i !== index));
    setInspected(null);
  }

  function inspect(index: number) {
    setInspected((cur) => (cur === index ? null : index));
  }

  const hint = !editable
    ? null
    : full
      ? `Maximum of ${maxOps} gates reached. Remove a gate to add more.`
      : selected && TWO_QUBIT.includes(selected)
        ? pending === null
          ? `${selected}: click the first qubit${selected === 'SWAP' ? '' : ' (control)'}.`
          : `${selected}: now click the ${selected === 'SWAP' ? 'second qubit' : 'target qubit'} (q${pending} selected).`
        : `Click a wire's "+" slot to add ${selected ?? 'a gate'}. Click a placed gate to inspect or remove it.`;

  return (
    <div className="w-full">
      {editable && (
        <div className="mb-3 flex flex-wrap gap-1.5" role="toolbar" aria-label="Gate palette">
          {gates.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => choose(g)}
              aria-pressed={selected === g}
              title={GATE_INFO[g]}
              className={`min-w-[2.6rem] px-2.5 py-1 font-mono text-[13px] font-bold ${
                selected === g ? 'ink-btn leaf-btn' : 'ink-btn text-ink'
              }`}
            >
              {g}
            </button>
          ))}
          {ops.length > 0 && (
            <button type="button" onClick={() => onChange?.([])} className="ml-auto rounded-lg border border-stone-300 bg-paper px-2.5 py-1.5 text-sm text-stone-600 hover:border-red-400 hover:text-red-600">
              Clear
            </button>
          )}
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border-[1.5px] border-ink bg-[#fffdf8]">
        <svg width={width} height={height} className="block" role="group" aria-label={`Circuit with ${numQubits} qubits and ${ops.length} gates`}>
          {/* Step highlighting: executed columns tinted, the current one stronger. */}
          {activeStep !== undefined &&
            ops.map((_, i) =>
              i < activeStep ? (
                <rect key={i} x={LEFT + i * COL + 2} y={0} width={COL - 4} height={height} rx={6} fill={i === activeStep - 1 ? '#c7d2fe' : '#eef2ff'} />
              ) : null,
            )}
          {qubits.map((q) => (
            <g key={q}>
              <text x={8} y={yOf(q)} dominantBaseline="middle" className="ket" fontSize={13} fill="#334155">
                q{q} |0⟩
              </text>
              <line x1={LEFT - 4} x2={width - 8} y1={yOf(q)} y2={yOf(q)} stroke="#475569" strokeWidth={1.5} />
              {editable && !full && (
                <g {...buttonProps(`Add ${selected ?? 'gate'} on qubit ${q}`, () => clickWire(q))}>
                  <rect
                    x={xOf(ops.length) - 18}
                    y={yOf(q) - 18}
                    width={36}
                    height={36}
                    rx={8}
                    fill={pending === q ? '#e0e7ff' : '#ffffff'}
                    stroke={pending === q ? '#4f46e5' : '#a5b4fc'}
                    strokeDasharray={pending === q ? undefined : '4 3'}
                    strokeWidth={1.5}
                  />
                  <text x={xOf(ops.length)} y={yOf(q) + 1} textAnchor="middle" dominantBaseline="middle" fontSize={18} fill="#6366f1">
                    {pending === q ? '●' : '+'}
                  </text>
                </g>
              )}
            </g>
          ))}
          {ops.map((op, i) => {
            const x = xOf(i);
            const label = operationLabel(op);
            const props = buttonProps(`Inspect ${label} (gate ${i + 1})`, () => inspect(i), editable ? () => remove(i) : undefined);
            const isInspected = inspected === i;
            if (op.kind === 'single') {
              return (
                <g key={i} {...props}>
                  <title>{`${label}: click to inspect`}</title>
                  {isInspected && <rect x={x - 22} y={yOf(op.target) - 22} width={44} height={44} rx={9} fill="none" stroke="#f59e0b" strokeWidth={2.5} />}
                  <rect x={x - 18} y={yOf(op.target) - 18} width={36} height={36} rx={7} fill="#4f46e5" />
                  <text x={x} y={yOf(op.target) + 1} textAnchor="middle" dominantBaseline="middle" fill="#fff" fontSize={14} fontWeight={700} className="ket">
                    {op.gate}
                  </text>
                </g>
              );
            }
            const qs = op.kind === 'cnot' || op.kind === 'cz' ? [op.control, op.target] : op.kind === 'swap' ? [op.a, op.b] : op.qubits;
            const top = Math.min(...qs);
            const bottom = Math.max(...qs);
            return (
              <g key={i} {...props}>
                <title>{`${label}: click to inspect`}</title>
                <rect x={x - 20} y={yOf(top) - 20} width={40} height={yOf(bottom) - yOf(top) + 40} rx={9} fill="transparent" stroke={isInspected ? '#f59e0b' : 'none'} strokeWidth={2.5} />
                <line x1={x} x2={x} y1={yOf(top)} y2={yOf(bottom)} stroke="#4f46e5" strokeWidth={2} />
                {op.kind === 'cnot' && (
                  <>
                    <circle cx={x} cy={yOf(op.control)} r={6} fill="#4f46e5" />
                    <circle cx={x} cy={yOf(op.target)} r={13} fill="#fff" stroke="#4f46e5" strokeWidth={2} />
                    <line x1={x - 13} x2={x + 13} y1={yOf(op.target)} y2={yOf(op.target)} stroke="#4f46e5" strokeWidth={2} />
                    <line x1={x} x2={x} y1={yOf(op.target) - 13} y2={yOf(op.target) + 13} stroke="#4f46e5" strokeWidth={2} />
                  </>
                )}
                {(op.kind === 'cz' || op.kind === 'mcz') && qs.map((q) => <circle key={q} cx={x} cy={yOf(q)} r={6} fill="#4f46e5" />)}
                {op.kind === 'swap' &&
                  qs.map((q) => (
                    <g key={q} stroke="#4f46e5" strokeWidth={2.5}>
                      <line x1={x - 8} x2={x + 8} y1={yOf(q) - 8} y2={yOf(q) + 8} />
                      <line x1={x - 8} x2={x + 8} y1={yOf(q) + 8} y2={yOf(q) - 8} />
                    </g>
                  ))}
              </g>
            );
          })}
        </svg>
      </div>
      {hint && (
        <p className="mt-2 text-xs text-stone-500" aria-live="polite">
          {hint}
        </p>
      )}
      <AnimatePresence>
        {inspectedOp && inspected !== null && (
          <motion.div
            key="inspector"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mt-3 rounded-xl border border-amber-300 bg-amber-50/70 p-3"
            role="region"
            aria-label="Gate inspector"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-amber-700">Inspector · gate {inspected + 1}</span>
              <span className="font-mono text-sm font-semibold text-stone-900">{operationLabel(inspectedOp)}</span>
              <div className="ml-auto flex gap-1.5">
                {onJumpToStep && (
                  <button type="button" className="rounded-lg border border-stone-300 bg-paper px-2.5 py-1 text-xs font-medium hover:border-ink" onClick={() => onJumpToStep(inspected + 1)}>
                    Jump to this step
                  </button>
                )}
                {editable && (
                  <button type="button" className="rounded-lg border border-rose-300 bg-paper px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50" onClick={() => remove(inspected)}>
                    Remove gate
                  </button>
                )}
                <button type="button" className="rounded-lg px-2 py-1 text-xs text-stone-500 hover:bg-white" onClick={() => setInspected(null)} aria-label="Close inspector">
                  ✕
                </button>
              </div>
            </div>
            <div className="mt-2 grid gap-3 md:grid-cols-[auto_1fr] md:items-center">
              <div className="overflow-x-auto">
                {(() => {
                  const m =
                    inspectedOp.kind === 'single'
                      ? singleGateMatrix(inspectedOp.gate, inspectedOp.theta ?? 0)
                      : inspectedOp.kind === 'cnot'
                        ? CNOT_MATRIX
                        : inspectedOp.kind === 'cz'
                          ? CZ_MATRIX
                          : inspectedOp.kind === 'swap'
                            ? SWAP_MATRIX
                            : null;
                  return m ? <MatrixView rows={m.map((r) => r.map((z) => formatComplex(z, 2)))} /> : <span className="text-sm text-stone-600">Flips the sign of |1…1⟩.</span>;
                })()}
              </div>
              <div className="space-y-1 text-sm">
                <p className="text-stone-600">
                  {inspectedOp.kind === 'single' ? GATE_INFO[inspectedOp.gate] : inspectedOp.kind === 'cnot' ? GATE_INFO.CNOT : inspectedOp.kind === 'cz' ? GATE_INFO.CZ : inspectedOp.kind === 'swap' ? GATE_INFO.SWAP : 'Multi-controlled Z.'}
                  {inspectedOp.kind !== 'single' && inspectedOp.kind !== 'mcz' && ' (4×4 matrix in the order |00⟩, |01⟩, |10⟩, |11⟩ of the two qubits it touches.)'}
                </p>
                <p className="font-mono text-xs text-stone-800">
                  <span className="text-stone-500">before </span>
                  {stateToKet(states[inspected])}
                </p>
                <p className="font-mono text-xs text-leaf-800">
                  <span className="text-stone-500">after&nbsp; </span>
                  {stateToKet(states[inspected + 1])}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface StepControlsProps {
  step: number;
  total: number;
  onStep: (step: number) => void;
}

/** Back / Step / Run-all controls for stepping through a circuit's states. */
export function StepControls({ step, total, onStep }: StepControlsProps) {
  const btn = 'ink-btn px-3 py-1 text-[13px] font-semibold text-ink';
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Step through circuit">
      <button type="button" className={btn} onClick={() => onStep(0)} disabled={step === 0}>
        ⏮ Reset
      </button>
      <button type="button" className={btn} onClick={() => onStep(step - 1)} disabled={step === 0}>
        ◀ Back
      </button>
      <button type="button" className={btn} onClick={() => onStep(step + 1)} disabled={step >= total}>
        Step ▶
      </button>
      <button type="button" className={`${btn} leaf-btn`} onClick={() => onStep(total)} disabled={step >= total}>
        Run all ⏭
      </button>
      <span className="text-sm text-stone-500 tabular-nums" aria-live="polite">
        Step {step} / {total}
      </span>
    </div>
  );
}
