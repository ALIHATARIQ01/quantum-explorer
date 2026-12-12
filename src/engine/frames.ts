/**
 * Frame generators for the concept animations. Each frame is a genuine
 * engine state: continuous motion comes from applying gates with a
 * fractional angle (e.g. Ry(t·π)) or from repeating a weak noise channel,
 * never from interpolating pictures.
 */
import { blochFromState, stateFromAngles, type Vec3 } from './bloch';
import { FIXED_GATES, GATE_ROTATIONS, rotation, Ry, xPower, type FixedSingleGate } from './gates';
import { collapse } from './measure';
import { applyNoise, pureDensity, type NoiseType } from './noise';
import type { Density2 } from './bloch';
import { applyControlledGate, applySingleQubitGate, type StateVector, zeroState } from './statevector';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ts = (n: number) => Array.from({ length: n }, (_, i) => (i + 1) / n);

/** Lesson 1: tip |0⟩ down to the equator, circle the equator (phase), then down to |1⟩. */
export function qubitTourFrames(perLeg = 36): { state: StateVector; leg: number }[] {
  const frames: { state: StateVector; leg: number }[] = [{ state: stateFromAngles(0, 0), leg: 0 }];
  for (const t of ts(perLeg)) frames.push({ state: stateFromAngles(lerp(0, Math.PI / 2, t), 0), leg: 0 });
  for (const t of ts(perLeg * 2)) frames.push({ state: stateFromAngles(Math.PI / 2, lerp(0, 2 * Math.PI, t)), leg: 1 });
  for (const t of ts(perLeg)) frames.push({ state: stateFromAngles(lerp(Math.PI / 2, Math.PI, t), 0), leg: 2 });
  return frames;
}

/**
 * Lesson 2: apply a sequence of gates to |0⟩ as continuous Bloch rotations.
 * Frame k inside gate g is R_axis(t·angle) applied to the state before g; the
 * last frame of each gate snaps to the exact gate output (equal up to phase).
 */
export function gateSequenceFrames(seq: FixedSingleGate[], perGate = 30): { state: StateVector; gate: number }[] {
  let state = zeroState(1);
  const frames = [{ state, gate: -1 }];
  seq.forEach((g, gi) => {
    const { axis, angle } = GATE_ROTATIONS[g];
    const start = state;
    for (const t of ts(perGate - 1)) frames.push({ state: applySingleQubitGate(start, rotation(axis, t * angle), 0, 1), gate: gi });
    state = applySingleQubitGate(start, FIXED_GATES[g], 0, 1);
    frames.push({ state, gate: gi });
  });
  return frames;
}

/**
 * Lessons 4 and 5: build a two-qubit state continuously.
 * Phase "q0": Ry(t·θ0) on q0. Phase "q1": Ry(t·θ1) on q1. Phase "cnot":
 * controlled-X^t, which gradually moves amplitude from |1 b⟩ to |1 (1−b)⟩
 * and at t = 1 is exactly CNOT (so |+0⟩ ends at (|00⟩ + |11⟩)/√2).
 */
export function twoQubitBuildFrames(theta0: number, theta1: number, perPhase = 40): { state: StateVector; phase: 'q0' | 'q1' | 'cnot' }[] {
  const n = 2;
  let s = zeroState(2);
  const frames: { state: StateVector; phase: 'q0' | 'q1' | 'cnot' }[] = [{ state: s, phase: 'q0' }];
  const start0 = s;
  for (const t of ts(perPhase)) frames.push({ state: applySingleQubitGate(start0, Ry(t * theta0), 0, n), phase: 'q0' });
  s = frames[frames.length - 1].state;
  if (theta1 !== 0) {
    const start1 = s;
    for (const t of ts(perPhase)) frames.push({ state: applySingleQubitGate(start1, Ry(t * theta1), 1, n), phase: 'q1' });
    s = frames[frames.length - 1].state;
  }
  const start2 = s;
  for (const t of ts(perPhase)) frames.push({ state: applyControlledGate(start2, xPower(t), 0, 1, n), phase: 'cnot' });
  return frames;
}

/** Lesson 5: Bell pair formation followed by a measurement of q0 and the collapse it causes. */
export function bellCollapseFrames(outcome: 0 | 1, perPhase = 40, hold = 30): { state: StateVector; phase: 'h' | 'cnot' | 'measure' }[] {
  const build = twoQubitBuildFrames(Math.PI / 2, 0, perPhase).map((f) => ({ state: f.state, phase: (f.phase === 'q0' ? 'h' : 'cnot') as 'h' | 'cnot' }));
  const bell = build[build.length - 1].state;
  const collapsed = collapse(bell, 0, outcome, 2);
  const frames: { state: StateVector; phase: 'h' | 'cnot' | 'measure' }[] = [...build];
  for (let i = 0; i < hold; i++) frames.push({ state: i < hold / 3 ? bell : collapsed, phase: 'measure' });
  return frames;
}

/** Lesson 8: a qubit sitting in a noisy environment, one weak channel application per frame. */
export function noiseFrames(theta: number, phi: number, type: NoiseType, perStep: number, steps = 90): Density2[] {
  const psi = stateFromAngles(theta, phi);
  let rho = pureDensity(psi[0], psi[1]);
  const frames = [rho];
  for (let i = 0; i < steps; i++) {
    rho = applyNoise(rho, type, perStep);
    frames.push(rho);
  }
  return frames;
}

/** Bloch vectors of a list of single-qubit states (for trails). */
export const blochPath = (states: StateVector[]): Vec3[] => states.map(blochFromState);
