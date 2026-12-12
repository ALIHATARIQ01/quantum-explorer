import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Lesson components, code-split so each lesson loads on demand.
 * Order matches LESSONS in meta.ts.
 */
export const LESSON_COMPONENTS: Record<number, LazyExoticComponent<ComponentType>> = {
  1: lazy(() => import('./Lesson1Qubit')),
  2: lazy(() => import('./Lesson2Gates')),
  3: lazy(() => import('./Lesson3Measurement')),
  4: lazy(() => import('./Lesson4TwoQubits')),
  5: lazy(() => import('./Lesson5Entanglement')),
  6: lazy(() => import('./Lesson6CircuitBuilder')),
  7: lazy(() => import('./Lesson7Algorithms')),
  8: lazy(() => import('./Lesson8Noise')),
  9: lazy(() => import('./Lesson9Challenge')),
};

export { LESSONS, lessonById, type LessonMeta } from './meta';
