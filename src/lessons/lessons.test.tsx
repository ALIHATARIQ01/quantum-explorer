import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentType } from 'react';
import { ProgressProvider } from '../lib/progress';
import { LESSONS } from './meta';
import Lesson1 from './Lesson1Qubit';
import Lesson2 from './Lesson2Gates';
import Lesson3 from './Lesson3Measurement';
import Lesson4 from './Lesson4TwoQubits';
import Lesson5 from './Lesson5Entanglement';
import Lesson6 from './Lesson6CircuitBuilder';
import Lesson7 from './Lesson7Algorithms';
import Lesson8 from './Lesson8Noise';
import Lesson9, { verifyByMeasurement } from './Lesson9Challenge';

afterEach(cleanup);

const ALL: [number, ComponentType][] = [
  [1, Lesson1],
  [2, Lesson2],
  [3, Lesson3],
  [4, Lesson4],
  [5, Lesson5],
  [6, Lesson6],
  [7, Lesson7],
  [8, Lesson8],
  [9, Lesson9],
];

describe('lessons', () => {
  it.each(ALL)('lesson %i renders its title, experiment, two prompts and a quiz', (id, Lesson) => {
    render(
      <ProgressProvider>
        <Lesson />
      </ProgressProvider>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(LESSONS[id - 1].title);
    // Explore screen: experiment, live readouts, step panel, try-this list.
    expect(screen.getByRole('region', { name: 'Experiment' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Live readouts' }).children.length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText("You'll learn")).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Try this', hidden: true }).querySelectorAll('li')).toHaveLength(2);
    const sections = screen.getAllByRole('tab', { name: /Explore|Watch|Quiz|Finish/ }).map((t) => t.textContent);
    if (id !== 9) {
      // Watch screen: the engine-driven concept animation.
      expect(sections.some((t) => /Watch/.test(t ?? ''))).toBe(true);
      fireEvent.click(screen.getByRole('tab', { name: /Watch/ }));
      expect(screen.getByText('See it in motion')).toBeVisible();
      expect(screen.getAllByRole('group', { name: 'Animation controls' }).length).toBeGreaterThan(0);
    }
    // Quiz screen: one question per page, 2-3 questions in total.
    fireEvent.click(screen.getByRole('tab', { name: /Quiz/ }));
    const dots = screen.getAllByRole('tab', { name: /Question \d/ });
    expect(dots.length).toBeGreaterThanOrEqual(2);
    expect(dots.length).toBeLessThanOrEqual(3);
    // Finish screen.
    fireEvent.click(screen.getByRole('tab', { name: /Finish/ }));
    expect(screen.getByRole('button', { name: 'Complete lesson' })).toBeDisabled();
  });

  it('lesson 3 histogram accumulates measurements', () => {
    render(
      <ProgressProvider>
        <Lesson3 />
      </ProgressProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Measure 100×' }));
    expect(screen.getByText(/100 shots/)).toBeInTheDocument();
  });

  it('lesson 9 is solved by H + CNOT and verification', () => {
    render(
      <ProgressProvider>
        <Lesson9 />
      </ProgressProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add H on qubit 0' }));
    fireEvent.click(screen.getByRole('button', { name: 'CNOT' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add CNOT on qubit 0' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add CNOT on qubit 1' }));
    expect(screen.getByText(/Bell state Φ\+/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Verify by measurement/ }));
    expect(screen.getByText(/🎉 Challenge solved!/)).toBeInTheDocument();
  });
});

describe('verifyByMeasurement', () => {
  it('accepts correlated 50/50 data and rejects uncorrelated or lopsided data', () => {
    expect(verifyByMeasurement([498, 0, 0, 502]).passed).toBe(true);
    expect(verifyByMeasurement([0, 510, 490, 0]).passed).toBe(true);
    expect(verifyByMeasurement([250, 250, 250, 250]).passed).toBe(false);
    expect(verifyByMeasurement([1000, 0, 0, 0]).passed).toBe(false);
    expect(verifyByMeasurement([497, 1, 0, 502]).passed).toBe(false);
  });
});

describe('guided tours and goals', () => {
  it('lesson 1 tour step 2 drives the engine to |1⟩', async () => {
    render(
      <ProgressProvider>
        <Lesson1 />
      </ProgressProvider>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /Step 2/ }));
    expect(screen.getByText('P(1) = |β|²').nextSibling).toHaveTextContent('100.0%');
    expect(screen.getByText('Step 2 / 4')).toBeInTheDocument();
    // "What changed" lists the engine readouts that moved.
    expect(await screen.findByText('What changed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Next: Superposition/ })).toBeInTheDocument();
  });

  it('lesson 4 goal is checked live by the engine and latches', () => {
    render(
      <ProgressProvider>
        <Lesson4 />
      </ProgressProvider>,
    );
    expect(screen.getByText(/Make exactly \|01⟩/)).toHaveTextContent('(not yet)');
    fireEvent.click(screen.getAllByRole('button', { name: 'X' })[1]); // X on q1
    expect(screen.getByText(/Make exactly \|01⟩/)).toHaveTextContent('(achieved)');
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText(/Make exactly \|01⟩/)).toHaveTextContent('(achieved)');
  });

  it('lesson 6 shows an execution trace whose rows jump to steps', () => {
    render(
      <ProgressProvider>
        <Lesson6 />
      </ProgressProvider>,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Execution trace' }));
    const trace = screen.getByRole('table', { name: 'Execution trace' });
    expect(trace).toHaveTextContent('0.71|00⟩ + 0.71|11⟩');
    fireEvent.click(screen.getByRole('button', { name: 'Go to step 1' }));
    expect(screen.getByText('Step 1 / 2')).toBeInTheDocument();
  });
});

describe('lesson screens', () => {
  it('shows one screen at a time and moves with Next and the arrow keys', () => {
    render(
      <ProgressProvider>
        <Lesson3 />
      </ProgressProvider>,
    );
    const panel = (name: string) => document.querySelector(`[role=tabpanel][aria-label="${name}"]`) as HTMLElement;
    expect(panel('Explore')).toBeVisible();
    expect(panel('Quiz')).not.toBeVisible();
    // Arrow keys first walk the guided tour, then move to the next screen.
    const steps = screen.getAllByRole('tab', { name: /^Step \d/ }).length;
    for (let i = 0; i <= steps; i++) fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(panel('Explore')).not.toBeVisible();
    expect(panel('Watch')).toBeVisible();
    const nav = screen.getByRole('navigation', { name: 'Lesson screens' });
    fireEvent.click(within(nav).getByRole('button', { name: /→/ }));
    expect(panel('Quiz')).toBeVisible();
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(panel('Watch')).toBeVisible();
  });
});

describe('concept animations', () => {
  it('lesson 9 shows playback and verification animations once a circuit exists', () => {
    render(
      <ProgressProvider>
        <Lesson9 />
      </ProgressProvider>,
    );
    expect(screen.queryByRole('region', { name: 'Verification in motion' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add H on qubit 0' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Watch your circuit' }));
    expect(screen.getByRole('region', { name: 'Verification in motion' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Your circuit in motion' })).toBeInTheDocument();
  });

  it('step controls move one engine frame at a time', () => {
    render(
      <ProgressProvider>
        <Lesson2 />
      </ProgressProvider>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /Watch/ }));
    const region = screen.getByRole('region', { name: 'Gates as rotations' });
    const slider = region.querySelector('input[type=range]') as HTMLInputElement;
    fireEvent.click(screen.getByRole('button', { name: 'Replay from start' }));
    fireEvent.click(screen.getAllByRole('button', { name: /Pause|Play|Replay/ }).find((b) => b.getAttribute('aria-pressed') === 'true') ?? screen.getByRole('button', { name: 'Step forward one frame' }));
    fireEvent.change(slider, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Step forward one frame' }));
    expect(slider.value).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Step back one frame' }));
    expect(slider.value).toBe('0');
  });
});
