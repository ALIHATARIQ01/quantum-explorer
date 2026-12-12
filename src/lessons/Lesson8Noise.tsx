import { useEffect, useMemo, useState } from 'react';
import {
  applyNoise,
  applyUnitaryToDensity,
  densityBloch,
  densityProbabilities,
  H,
  NOISE_LABELS,
  type NoiseType,
  pureDensity,
  purity,
  sampleFromProbabilities,
  stateFromAngles,
  vectorLength,
} from '../engine';
import { BlochSphere, Button, Histogram, LessonLayout, Panes, Readout, Segmented, Slider, type QuizQuestion, type TourStep } from '../components';
import { num } from '../lib/format';
import { NoiseAnimation } from './animations';


const PRESETS = [
  { label: '|0⟩', theta: 0, phi: 0 },
  { label: '|1⟩', theta: Math.PI, phi: 0 },
  { label: '|+⟩', theta: Math.PI / 2, phi: 0 },
  { label: '|+i⟩', theta: Math.PI / 2, phi: Math.PI / 2 },
];

const SHOTS = 1000;

const quiz: QuizQuestion[] = [
  {
    prompt: 'What does a Bloch vector shorter than 1 mean?',
    options: ['The qubit is in |0⟩', 'The state is mixed: the qubit has lost information to its environment', 'The qubit is entangled with itself', 'A measurement happened'],
    answer: 1,
    explanation: 'Pure states lie on the surface. Noise makes a statistical mixture, whose vector lies inside; the centre is a completely random qubit.',
  },
  {
    prompt: 'You apply dephasing to |+⟩ and measure in the usual 0/1 basis. What changes?',
    options: ['Nothing: P(0) stays 50%', 'P(0) goes to 100%', 'P(1) goes to 100%', 'The histogram becomes 25/75'],
    answer: 0,
    explanation: 'Dephasing destroys phase (x and y) but keeps z. Switch to X-basis measurement to see the damage.',
  },
  {
    prompt: 'Which noise drags every state toward |0⟩?',
    options: ['Depolarizing', 'Dephasing', 'Amplitude damping', 'None of them'],
    answer: 2,
    explanation: 'Amplitude damping models energy loss: an excited |1⟩ decays to the ground state |0⟩.',
  },
];

export default function Lesson8() {
  const [preset, setPreset] = useState(2);
  const [type, setType] = useState<NoiseType>('dephasing');
  const [strength, setStrength] = useState(0.3);
  const [repeats, setRepeats] = useState(1);
  const [basis, setBasis] = useState<'Z' | 'X'>('X');
  const [seed, setSeed] = useState(0);

  const { theta, phi } = PRESETS[preset];
  const ideal = useMemo(() => {
    const psi = stateFromAngles(theta, phi);
    return pureDensity(psi[0], psi[1]);
  }, [theta, phi]);

  // Apply the noise channel `repeats` times, as if the qubit sat idle through several noisy time steps.
  const noisy = useMemo(() => {
    let rho = ideal;
    for (let i = 0; i < repeats; i++) rho = applyNoise(rho, type, strength);
    return rho;
  }, [ideal, type, strength, repeats]);

  // Measuring in the X basis = apply H, then measure in Z.
  const toBasis = (rho: typeof ideal) => (basis === 'X' ? applyUnitaryToDensity(rho, H) : rho);
  const pIdeal = densityProbabilities(toBasis(ideal));
  const pNoisy = densityProbabilities(toBasis(noisy));

  const [countsIdeal, setCountsIdeal] = useState<number[]>([0, 0]);
  const [countsNoisy, setCountsNoisy] = useState<number[]>([0, 0]);
  useEffect(() => {
    setCountsIdeal(sampleFromProbabilities(pIdeal, SHOTS));
    setCountsNoisy(sampleFromProbabilities(pNoisy, SHOTS));
  }, [pIdeal[0], pNoisy[0], seed]);

  const vIdeal = densityBloch(ideal);
  const vNoisy = densityBloch(noisy);
  const labels = basis === 'Z' ? ['0', '1'] : ['+', '−'];

  const configure = (p: number, t: NoiseType, s: number, r: number, b: 'Z' | 'X') => {
    setPreset(p);
    setType(t);
    setStrength(s);
    setRepeats(r);
    setBasis(b);
  };
  const tour: TourStep[] = [
    { title: 'A perfect |+⟩', body: 'No noise: the orange vector lies on the sphere, exactly on top of the ideal one.', run: () => configure(2, 'dephasing', 0, 1, 'X') },
    { title: 'Dephasing creeps in', body: 'Strength 0.5: the vector shrinks to half length along x. The phase information is fading.', run: () => configure(2, 'dephasing', 0.5, 1, 'Z') },
    { title: 'Look in the right basis', tag: 'insight', note: 'Noise can hide from one kind of measurement. Real labs characterise qubits in several bases.', body: 'Measured as 0/1 nothing seemed wrong. In the +/− basis, the noisy histogram has drifted toward 50/50.', run: () => configure(2, 'dephasing', 0.5, 1, 'X') },
    { title: 'Energy loss', body: 'Start in |1⟩ with amplitude damping over 5 steps. The vector slides up toward |0⟩, like an excited atom decaying.', run: () => configure(1, 'amplitude-damping', 0.3, 5, 'Z') },
  ];
  const rNoisy = vectorLength(vNoisy);
  const goals = [
    { text: 'Use dephasing to shrink the Bloch vector below length 0.5.', done: type === 'dephasing' && rNoisy < 0.5 },
    { text: 'Find a starting state that strong dephasing (≥ 0.5) cannot damage at all.', done: type === 'dephasing' && strength >= 0.5 && rNoisy > 0.999 },
  ];

  return (
    <LessonLayout
      id={8}
      metrics={[
        { label: 'Noise', value: NOISE_LABELS[type] },
        { label: 'Strength × steps', value: `${strength.toFixed(2)} × ${repeats}` },
        { label: '|r| noisy', value: num(vectorLength(vNoisy), 2), accent: true },
        { label: 'Purity', value: num(purity(noisy), 2) },
        { label: `P(${labels[0]}) noisy`, value: `${(pNoisy[0] * 100).toFixed(0)}%` },
      ]}
      learn={['Pure vs mixed states', 'Depolarizing noise', 'Dephasing hides in the Z basis', 'Amplitude damping decays to |0⟩']}
      explanation={
        <p>
          Real qubits are not isolated: stray interactions with the environment leak information out, a process called decoherence. We
          describe this with a density matrix ρ and noise channels built from Kraus operators. On the Bloch sphere, noise pulls the vector
          inside the sphere, so the qubit becomes partly random. Depolarizing noise shrinks it toward the centre, dephasing squeezes it
          onto the z-axis, and amplitude damping drags it toward |0⟩.
        </p>
      }
      tryThis={[
        'Choose |+⟩ and dephasing. Measure in the Z basis: the histograms match. Switch to the X basis: the noisy one drifts toward 50/50.',
        'Choose |1⟩ and amplitude damping, then increase "time steps". The vector slides up to |0⟩, like an excited atom decaying.',
      ]}
      quiz={quiz}
      tour={tour}
      animation={<NoiseAnimation />}
      goals={goals}
    >
      <Panes
        label="Experiment views"
        panes={[
          {
            label: 'Bloch sphere',
            content: (
              <div className="grid gap-6 md:grid-cols-[minmax(0,260px)_1fr] md:items-start">
                <div className="mx-auto w-full max-w-[260px] text-center">
                  <BlochSphere vector={vNoisy} ghost={vIdeal} size={260} color="#ea580c" label={`Noisy Bloch vector length ${num(vectorLength(vNoisy), 2)}; dashed is ideal`} />
                  <p className="text-xs text-stone-500">Orange: noisy state. Dashed grey: ideal state.</p>
                </div>
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Initial state">
                    {PRESETS.map((p, i) => (
                      <Button key={p.label} variant={i === preset ? 'primary' : 'secondary'} className="font-mono" onClick={() => setPreset(i)}>
                        {p.label}
                      </Button>
                    ))}
                  </div>
                  <Segmented label="Noise type" value={type} onChange={setType} options={(Object.keys(NOISE_LABELS) as NoiseType[]).map((t) => ({ value: t, label: NOISE_LABELS[t] }))} />
                  <Slider label="Strength per step (p or γ)" value={strength} min={0} max={1} step={0.01} onChange={setStrength} format={(v) => v.toFixed(2)} />
                  <Slider label="Time steps" value={repeats} min={1} max={10} step={1} onChange={setRepeats} />
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Readout label="|r| ideal" value={num(vectorLength(vIdeal), 3)} />
                    <Readout label="|r| noisy" value={num(vectorLength(vNoisy), 3)} />
                    <Readout label="Purity Tr(ρ²)" value={num(purity(noisy), 3)} />
                    <Readout label="ρ₀₁ (coherence)" value={`${num(noisy[0][1].re, 2)}${noisy[0][1].im >= 0 ? '+' : '−'}${num(Math.abs(noisy[0][1].im), 2)}i`} />
                  </div>
                </div>
              </div>
            ),
          },
          {
            label: 'Measure 1000 shots',
            content: (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Segmented
                    label="Measurement basis"
                    value={basis}
                    onChange={setBasis}
                    options={[
                      { value: 'Z', label: 'Measure 0/1 (Z basis)' },
                      { value: 'X', label: 'Measure +/− (X basis)' },
                    ]}
                  />
                  <Button onClick={() => setSeed((s) => s + 1)}>Re-run {SHOTS} shots</Button>
                </div>
                <div className="grid gap-6 sm:grid-cols-2">
                  <Histogram title="Ideal (no noise)" labels={labels} counts={countsIdeal} ideal={pIdeal} height={120} color="#64748b" />
                  <Histogram title={`Noisy (${NOISE_LABELS[type].toLowerCase()})`} labels={labels} counts={countsNoisy} ideal={pNoisy} height={120} color="#ea580c" />
                </div>
              </div>
            ),
          },
        ]}
      />
    </LessonLayout>
  );
}
