/**
 * Circuit representation shared by the circuit editor, the lessons and the
 * algorithms module. A circuit is an ordered list of operations; running it
 * produces the state after every step so the UI can step through execution.
 */
import { singleGateMatrix, type SingleGateName } from './gates';
import {
  applyCNOT,
  applyCZ,
  applyMultiControlledZ,
  applySingleQubitGate,
  applySwap,
  type StateVector,
  zeroState,
} from './statevector';

export type Operation =
  | { kind: 'single'; gate: SingleGateName; target: number; theta?: number }
  | { kind: 'cnot'; control: number; target: number }
  | { kind: 'cz'; control: number; target: number }
  | { kind: 'swap'; a: number; b: number }
  /** Multi-controlled Z on all listed qubits (CZ for 2, CCZ for 3). */
  | { kind: 'mcz'; qubits: number[] };

export const single = (gate: SingleGateName, target: number, theta?: number): Operation => ({ kind: 'single', gate, target, theta });
export const cnot = (control: number, target: number): Operation => ({ kind: 'cnot', control, target });
export const cz = (control: number, target: number): Operation => ({ kind: 'cz', control, target });
export const swap = (a: number, b: number): Operation => ({ kind: 'swap', a, b });
export const mcz = (qubits: number[]): Operation => ({ kind: 'mcz', qubits });

export function applyOperation(state: StateVector, op: Operation, n: number): StateVector {
  switch (op.kind) {
    case 'single':
      return applySingleQubitGate(state, singleGateMatrix(op.gate, op.theta ?? 0), op.target, n);
    case 'cnot':
      return applyCNOT(state, op.control, op.target, n);
    case 'cz':
      return applyCZ(state, op.control, op.target, n);
    case 'swap':
      return applySwap(state, op.a, op.b, n);
    case 'mcz':
      return applyMultiControlledZ(state, op.qubits, n);
  }
}

/** Run all operations and return the final state. */
export function runCircuit(ops: Operation[], n: number, initial?: StateVector): StateVector {
  return ops.reduce((s, op) => applyOperation(s, op, n), initial ?? zeroState(n));
}

/** States before any gate (index 0) and after each gate (index k = after k gates). */
export function runCircuitSteps(ops: Operation[], n: number, initial?: StateVector): StateVector[] {
  const states: StateVector[] = [initial ?? zeroState(n)];
  for (const op of ops) states.push(applyOperation(states[states.length - 1], op, n));
  return states;
}

/** Qubits touched by an operation (for drawing and validation). */
export function operationQubits(op: Operation): number[] {
  switch (op.kind) {
    case 'single':
      return [op.target];
    case 'cnot':
    case 'cz':
      return [op.control, op.target];
    case 'swap':
      return [op.a, op.b];
    case 'mcz':
      return op.qubits;
  }
}

export function operationLabel(op: Operation): string {
  switch (op.kind) {
    case 'single':
      return op.theta !== undefined && op.gate.startsWith('R') ? `${op.gate}(${op.theta.toFixed(2)})` : op.gate;
    case 'cnot':
      return `CNOT q${op.control}→q${op.target}`;
    case 'cz':
      return `CZ q${op.control},q${op.target}`;
    case 'swap':
      return `SWAP q${op.a},q${op.b}`;
    case 'mcz':
      return `${'C'.repeat(op.qubits.length - 1)}Z`;
  }
}
