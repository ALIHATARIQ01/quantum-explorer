/** Lesson metadata, kept separate from lesson components to avoid import cycles. */
export interface LessonMeta {
  id: number;
  title: string;
  summary: string;
  icon: string;
  /** Short concept tags shown as pills. */
  tags: string[];
}

export const LESSONS: LessonMeta[] = [
  { id: 1, title: 'The Qubit', summary: 'Drag a state around the Bloch sphere and read off α, β and probabilities.', icon: '◉', tags: ['Superposition', 'Bloch sphere'] },
  { id: 2, title: 'Single-Qubit Gates', summary: 'X, Y, Z, H, S and T as rotations of the Bloch vector.', icon: '↻', tags: ['Gates', 'Rotations'] },
  { id: 3, title: 'Measurement', summary: 'Sample a qubit many times and watch the Born rule emerge.', icon: '▥', tags: ['Born rule', 'Collapse'] },
  { id: 4, title: 'Two Qubits', summary: 'Four amplitudes, tensor products and the CNOT gate.', icon: '⊗', tags: ['Tensor product', 'CNOT'] },
  { id: 5, title: 'Entanglement', summary: 'Build a Bell state, measure one qubit and see the other collapse.', icon: '∞', tags: ['Bell state', 'Correlation'] },
  { id: 6, title: 'Circuit Builder', summary: 'Compose 1–3 qubit circuits and step through them.', icon: '⎍', tags: ['Sandbox', 'Step-through'] },
  { id: 7, title: 'Quantum Algorithms', summary: 'Deutsch–Jozsa in one query and Grover amplitude amplification.', icon: '⚡', tags: ['Interference', 'Search'] },
  { id: 8, title: 'Noise & Decoherence', summary: 'Watch noise shrink the Bloch vector and blur results.', icon: '≈', tags: ['Density matrix', 'Kraus'] },
  { id: 9, title: 'Final Challenge', summary: 'Make a Bell state with the fewest gates and verify it.', icon: '★', tags: ['Capstone', 'Lab'] },
];

export const lessonById = (id: number): LessonMeta | undefined => LESSONS.find((l) => l.id === id);

/** Course modules, used by the sidebar tree and breadcrumbs. */
export interface CourseModule {
  index: number;
  title: string;
  lessons: number[];
  /** Folder colour in the course tree. */
  color: string;
}

export const MODULES: CourseModule[] = [
  { index: 1, title: 'Foundations', lessons: [1, 2, 3], color: '#d9a441' },
  { index: 2, title: 'Many Qubits', lessons: [4, 5, 6], color: '#4f8a2b' },
  { index: 3, title: 'Algorithms', lessons: [7], color: '#7c5cc4' },
  { index: 4, title: 'Real Hardware', lessons: [8], color: '#c2553d' },
  { index: 5, title: 'Capstone', lessons: [9], color: '#2f7fa8' },
];

export const moduleOf = (lessonId: number): CourseModule | undefined => MODULES.find((m) => m.lessons.includes(lessonId));
