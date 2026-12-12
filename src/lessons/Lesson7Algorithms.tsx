import { useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import {
  basisLabel,
  djCircuit,
  djEvaluate,
  type DJOracle,
  groverIterationStates,
  groverOracle,
  groverTheoreticalSuccess,
  optimalGroverIterations,
  probabilities,
  runCircuit,
  runDeutschJozsa,
  sampleFromProbabilities,
} from '../engine';
import { AmplitudeBars, Button, CircuitEditor, Histogram, LessonLayout, Readout, Segmented, Slider, type QuizQuestion, type TourStep } from '../components';
import { pct } from '../lib/format';
import { CircuitPlayback, GroverAnimation } from './animations';


const quiz: QuizQuestion[] = [
  {
    prompt: 'Deutsch–Jozsa measures all inputs as 0. What does that mean?',
    options: ['f is balanced', 'f is constant', 'f(0) = 0', 'The run failed'],
    answer: 1,
    explanation: 'For a constant f the phases from the oracle are all the same, so the final Hadamards send all amplitude back to |0…0⟩.',
  },
  {
    prompt: 'With 2 qubits (4 items), how many Grover iterations find the marked item with certainty?',
    options: ['1', '2', '4', 'It is never certain'],
    answer: 0,
    explanation: 'For N = 4 a single iteration rotates the state exactly onto the marked item: success probability sin²(3·30°) = 100%.',
  },
  {
    prompt: 'What happens if you run more Grover iterations than the optimum?',
    options: ['Success stays at the maximum', 'The probability goes down again (overshoot)', 'It finds a second item', 'The state becomes classical'],
    answer: 1,
    explanation: 'Each iteration rotates the state by a fixed angle. Past the target it rotates away again, so success is periodic in the number of iterations.',
  },
];

/* ------------------------- Deutsch–Jozsa ------------------------- */

function oracleName(o: DJOracle, n: number): string {
  return o.type === 'constant' ? `Constant f(x) = ${o.value}` : `Balanced: f(x) = parity of bits ${o.mask.toString(2).padStart(n, '0')}`;
}

interface DJState {
  n: number;
  oracle: DJOracle;
  mystery: boolean;
  revealed: boolean;
  counts: number[] | null;
}
const DJ_INITIAL: DJState = { n: 2, oracle: { type: 'balanced', mask: 3 }, mystery: false, revealed: false, counts: null };

/** Run the DJ circuit and sample 100 shots of the input register. */
const runDJ = (s: DJState): DJState => ({ ...s, counts: sampleFromProbabilities(runDeutschJozsa(s.oracle, s.n).inputProbabilities, 100) });

function DeutschJozsa({ dj, setDj }: { dj: DJState; setDj: Dispatch<SetStateAction<DJState>> }) {
  const { n, oracle, mystery, revealed, counts } = dj;
  const patch = (p: Partial<DJState>) => setDj((s) => ({ ...s, ...p }));
  const setRevealed = (r: boolean) => patch({ revealed: r });
  const setCounts = (c: number[] | null) => patch({ counts: c });

  const options: DJOracle[] = useMemo(
    () => [
      { type: 'constant', value: 0 },
      { type: 'constant', value: 1 },
      ...Array.from({ length: (1 << n) - 1 }, (_, i) => ({ type: 'balanced' as const, mask: i + 1 })),
    ],
    [n],
  );

  const result = useMemo(() => runDeutschJozsa(oracle, n), [oracle, n]);
  const ops = useMemo(() => djCircuit(oracle, n), [oracle, n]);
  const hidden = mystery && !revealed;

  function pick(o: DJOracle) {
    patch({ oracle: o, mystery: false, counts: null });
  }

  function pickMystery() {
    patch({ oracle: options[Math.floor(Math.random() * options.length)], mystery: true, revealed: false, counts: null });
  }

  function changeN(q: number) {
    patch({ n: q, oracle: { type: 'constant', value: 0 }, mystery: false, counts: null });
  }

  return (
    <div className="space-y-4">
      <details className="rounded-lg border border-line bg-paper/70 px-3 py-1.5 text-sm text-stone-700">
        <summary className="label cursor-pointer">How it works</summary>
        <p className="mt-1">
          A black-box function f takes n bits and is promised to be either <strong>constant</strong> (same output for every input) or{' '}
          <strong>balanced</strong> (0 for half the inputs, 1 for the other half). Classically you may need {(1 << (n - 1)) + 1} queries to be
          sure. The quantum circuit queries f once, on a superposition of all inputs, and measures.
        </p>
      </details>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Input qubits" value={n} onChange={changeN} options={[1, 2, 3].map((q) => ({ value: q, label: `n = ${q}` }))} />
        <Button variant="primary" onClick={pickMystery}>
          🎲 Mystery oracle
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose oracle">
        {options.map((o) => {
          const active = !mystery && JSON.stringify(o) === JSON.stringify(oracle);
          return (
            <Button key={JSON.stringify(o)} variant={active ? 'primary' : 'secondary'} className="!px-2.5 !py-1.5 text-xs" onClick={() => pick(o)}>
              {o.type === 'constant' ? `const ${o.value}` : `balanced ${o.mask.toString(2).padStart(n, '0')}`}
            </Button>
          );
        })}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          {hidden ? (
            <div className="flex h-32 items-center justify-center rounded-xl border-2 border-dashed border-stone-300 text-stone-500">Oracle hidden: run it and decide!</div>
          ) : (
            <CircuitEditor numQubits={n + 1} ops={ops} />
          )}
          {!hidden && (
            <details className="rounded-xl border border-line bg-paper p-2">
              <summary className="cursor-pointer text-sm font-medium text-leaf-800">▶ Watch this circuit run gate by gate</summary>
              <div className="mt-2">
                <CircuitPlayback ops={ops} numQubits={n + 1} title="Deutsch–Jozsa in motion" autoPlay={false} />
              </div>
            </details>
          )}
          <p className="text-xs text-stone-500">Qubits q0…q{n - 1} are inputs; q{n} is the helper qubit, prepared in |−⟩ so the oracle writes f(x) into the phase.</p>
          <div className="overflow-x-auto">
            <table className="text-center text-sm" aria-label="Truth table">
              <tbody>
                <tr>
                  <th className="pr-3 text-left font-medium text-stone-600">x</th>
                  {Array.from({ length: 1 << n }, (_, x) => (
                    <td key={x} className="px-2 font-mono">{basisLabel(x, n)}</td>
                  ))}
                </tr>
                <tr>
                  <th className="pr-3 text-left font-medium text-stone-600">f(x)</th>
                  {Array.from({ length: 1 << n }, (_, x) => (
                    <td key={x} className="px-2 font-mono">{hidden ? '?' : djEvaluate(oracle, x)}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div className="space-y-3">
          <Button variant="primary" onClick={() => setCounts(sampleFromProbabilities(result.inputProbabilities, 100))}>
            Run circuit (100 shots)
          </Button>
          {counts && (
            <>
              <Histogram labels={Array.from({ length: 1 << n }, (_, x) => basisLabel(x, n))} counts={counts} ideal={result.inputProbabilities} height={110} title="Input register measurements" />
              <p className="rounded-lg bg-leaf-50 p-3 text-sm text-leaf-800" role="status">
                P(all zeros) = {pct(result.probAllZeros, 0)}, so f is <strong>{result.verdict}</strong>, decided with a single oracle query.
                {mystery && !revealed && (
                  <button type="button" className="ml-2 underline" onClick={() => setRevealed(true)}>
                    Reveal oracle
                  </button>
                )}
                {mystery && revealed && <span className="block mt-1">It was: {oracleName(oracle, n)}.</span>}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Grover ----------------------------- */

/** Line = closed-form theory sin²((2k+1)θ); dots = success probability measured from the engine's state after k iterations. */
function SuccessChart({ n, values, current }: { n: number; values: number[]; current: number }) {
  const maxIter = values.length - 1;
  const W = 300;
  const H = 120;
  const pad = 24;
  const x = (k: number) => pad + (k / maxIter) * (W - 2 * pad);
  const y = (p: number) => H - pad - p * (H - 2 * pad);
  const curve = Array.from({ length: 101 }, (_, i) => {
    const k = (i / 100) * maxIter;
    return `${i ? 'L' : 'M'}${x(k)},${y(groverTheoreticalSuccess(n, k))}`;
  }).join('');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-sm" role="img" aria-label="Success probability versus iterations">
      <line x1={pad} x2={W - pad} y1={y(0)} y2={y(0)} stroke="#cbd5e1" />
      <line x1={pad} x2={W - pad} y1={y(1)} y2={y(1)} stroke="#e2e8f0" strokeDasharray="3 3" />
      <path d={curve} fill="none" stroke="#a5b4fc" strokeWidth={2} />
      {values.map((v, k) => (
        <g key={k}>
          <circle cx={x(k)} cy={y(v)} r={k === current ? 6 : 3.5} fill={k === current ? '#4f46e5' : '#818cf8'} />
          <text x={x(k)} y={H - 6} fontSize={10} textAnchor="middle" fill="#64748b">{k}</text>
        </g>
      ))}
      <text x={4} y={y(1) + 4} fontSize={10} fill="#64748b">1</text>
      <text x={4} y={y(0) + 4} fontSize={10} fill="#64748b">0</text>
    </svg>
  );
}

interface GroverState {
  n: number;
  marked: number;
  halfSteps: number;
}

function Grover({ g, setG }: { g: GroverState; setG: Dispatch<SetStateAction<GroverState>> }) {
  const { n, marked, halfSteps } = g;
  const setN = (q: number) => setG((s) => ({ ...s, n: q }));
  const setMarked = (m: number) => setG((s) => ({ ...s, marked: m }));
  const setHalfSteps = (h: number) => setG((s) => ({ ...s, halfSteps: h }));
  const maxIter = n === 2 ? 4 : 6;

  const iterStates = useMemo(() => groverIterationStates(n, marked, maxIter), [n, marked, maxIter]);
  const k = Math.floor(halfSteps / 2);
  const afterOracle = halfSteps % 2 === 1;
  // Odd half-steps show the state after the oracle only: the engine applies the oracle to the k-iteration state.
  const state = useMemo(() => (afterOracle ? runCircuit(groverOracle(n, marked), n, iterStates[k]) : iterStates[k]), [afterOracle, iterStates, k, n, marked]);
  const pMarked = probabilities(state)[marked];
  const opt = optimalGroverIterations(n);

  function changeN(q: number) {
    setN(q);
    setMarked(q === 2 ? 2 : 5);
    setHalfSteps(0);
  }

  return (
    <div className="space-y-4">
      <details className="rounded-lg border border-line bg-paper/70 px-3 py-1.5 text-sm text-stone-700">
        <summary className="label cursor-pointer">How it works</summary>
        <p className="mt-1">
          Grover search finds a marked item among N = 2ⁿ in about √N steps. Each iteration has two parts: the <strong>oracle</strong> flips the
          sign of the marked amplitude, and the <strong>diffuser</strong> reflects every amplitude about the mean (dashed line). Together they
          move amplitude onto the marked item.
        </p>
      </details>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Qubits" value={n} onChange={changeN} options={[2, 3].map((q) => ({ value: q, label: `${q} qubits (N=${1 << q})` }))} />
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Marked item">
          <span className="mr-1 text-sm text-stone-600">Marked:</span>
          {Array.from({ length: 1 << n }, (_, i) => (
            <Button key={i} variant={i === marked ? 'primary' : 'secondary'} className="!px-2 !py-1 font-mono text-xs" onClick={() => { setMarked(i); setHalfSteps(0); }}>
              {basisLabel(i, n)}
            </Button>
          ))}
        </div>
      </div>
      <Slider
        label="Grover steps"
        value={halfSteps}
        min={0}
        max={maxIter * 2}
        step={1}
        onChange={setHalfSteps}
        format={() => (afterOracle ? `${k} iteration${k === 1 ? '' : 's'} + oracle` : `${k} iteration${k === 1 ? '' : 's'}`)}
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_auto]">
        <AmplitudeBars state={state} mode="signed" showMean highlight={[marked]} height={140} />
        <div className="space-y-2">
          <SuccessChart n={n} values={iterStates.map((st) => probabilities(st)[marked])} current={afterOracle ? -1 : k} />
          <div className="grid grid-cols-2 gap-2">
            <Readout label={`P(${basisLabel(marked, n)})`} value={pct(pMarked)} />
            <Readout label="Optimal iterations" value={`${opt} (${pct(probabilities(iterStates[opt])[marked], 1)})`} />
          </div>
          {!afterOracle && k > opt && (
            <p className="rounded-lg bg-orange-50 p-2 text-sm text-orange-900" role="status">
              Overshoot! After {opt} iteration{opt > 1 ? 's' : ''} the probability falls again.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Lesson7() {
  const [tab, setTab] = useState<'dj' | 'grover'>('dj');
  const [dj, setDj] = useState<DJState>(DJ_INITIAL);
  const [g, setG] = useState<GroverState>({ n: 3, marked: 5, halfSteps: 0 });
  const [solvedMystery, setSolvedMystery] = useState(false);

  const tour: TourStep[] = [
    {
      title: 'Constant oracle, one query',
      body: 'f(x) = 0 for every input. After one run, every shot reads 00: the verdict is "constant".',
      run: () => { setTab('dj'); setDj(runDJ({ ...DJ_INITIAL, oracle: { type: 'constant', value: 0 } })); },
    },
    {
      title: 'Balanced oracle, one query',
      body: 'f(x) = parity of both bits. The interference now sends all amplitude away from 00: "balanced".',
      run: () => { setTab('dj'); setDj(runDJ({ ...DJ_INITIAL, oracle: { type: 'balanced', mask: 3 } })); },
    },
    {
      title: 'Grover: the oracle marks 101',
      body: 'Starting from a uniform superposition, the oracle flips the sign of the marked item (orange bar below zero).',
      run: () => { setTab('grover'); setG({ n: 3, marked: 5, halfSteps: 1 }); },
    },
    {
      title: 'Two iterations: 94.5%',
      body: 'Each oracle + diffuser round lifts the marked amplitude. Two rounds are optimal for 8 items.',
      run: () => { setTab('grover'); setG({ n: 3, marked: 5, halfSteps: 4 }); },
    },
    {
      title: 'Overshoot',
      tag: 'problem' as const,
      note: 'Grover is a rotation by a fixed angle, so you must stop at the right moment: about (π/4)·√N iterations.',
      body: 'Keep going and the state rotates past the target: after 4 rounds the success probability is almost 0.',
      run: () => { setTab('grover'); setG({ n: 3, marked: 5, halfSteps: 8 }); },
    },
  ];

  // Mystery solved = learner ran the circuit on a hidden oracle and then revealed it.
  if (dj.mystery && dj.revealed && dj.counts && !solvedMystery) setSolvedMystery(true);
  const goals = [
    { text: 'Run a mystery oracle, decide constant or balanced, then reveal it.', done: solvedMystery },
    { text: 'Switch to 2 qubits (N = 4) and find the iteration count that gives 100% success.', done: g.n === 2 && g.halfSteps === 2 * optimalGroverIterations(2) },
  ];
  return (
    <LessonLayout
      id={7}
      metrics={
        tab === 'dj'
          ? [
              { label: 'Algorithm', value: 'Deutsch–Jozsa' },
              { label: 'Input qubits', value: String(dj.n) },
              { label: 'Oracle queries', value: '1' },
              { label: 'Classical worst case', value: String((1 << (dj.n - 1)) + 1) },
              { label: 'Verdict', value: dj.counts ? (dj.mystery && !dj.revealed ? '? run → decide' : runDeutschJozsa(dj.oracle, dj.n).verdict) : '—', accent: true },
            ]
          : [
              { label: 'Algorithm', value: 'Grover' },
              { label: 'Items N', value: String(1 << g.n) },
              { label: 'Iterations', value: `${Math.floor(g.halfSteps / 2)}${g.halfSteps % 2 ? ' + oracle' : ''}` },
              { label: 'Optimal', value: String(optimalGroverIterations(g.n)) },
              {
                label: `P(${basisLabel(g.marked, g.n)})`,
                value: pct(probabilities(groverIterationStates(g.n, g.marked, Math.floor(g.halfSteps / 2)).at(-1)!)[g.marked], 1),
                accent: true,
              },
            ]
      }
      learn={['Interference as a computing tool', 'One query beats many: Deutsch–Jozsa', 'Grover: oracle + diffuser', 'Why too many iterations overshoot']}
      explanation={
        <p>
          Quantum algorithms work by arranging interference: paths leading to wrong answers cancel and paths leading to the right answer
          add up. Deutsch–Jozsa tells whether a function is constant or balanced with one query, where a classical computer may need
          many. Grover's algorithm searches an unsorted list of N items in about √N steps instead of N. Both circuits below run gate by
          gate on the same simulator as the rest of the course.
        </p>
      }
      tryThis={[
        'In Deutsch–Jozsa, press "Mystery oracle", run it, decide constant or balanced, then reveal it.',
        'In Grover with 3 qubits, slide to 2 iterations (about 95%), then keep going to 3 and 4 to see the overshoot.',
      ]}
      quiz={quiz}
      tour={tour}
      animation={<GroverAnimation />}
      goals={goals}
    >
      <div className="space-y-4">
        <Segmented
          label="Algorithm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'dj', label: 'Deutsch–Jozsa' },
            { value: 'grover', label: 'Grover search' },
          ]}
        />
        {tab === 'dj' ? <DeutschJozsa dj={dj} setDj={setDj} /> : <Grover g={g} setG={setG} />}
      </div>
    </LessonLayout>
  );
}
