# Quantum Explorer

An interactive course that teaches quantum computing through live visualizations. Nine short lessons, each with a plain-language explanation, one hands-on experiment, "Try this" prompts and a quiz. Every sphere, bar chart and histogram is computed by a hand-written state-vector simulator that runs in the browser. There is no backend: the site is fully static and deploys for free on Vercel.

## Features

- **Hand-written simulation engine** (`src/engine/`): complex arithmetic, 12 gates, state vectors up to 5 qubits, Born-rule sampling and collapse, Bloch vectors (including reduced vectors of entangled qubits), single-qubit density matrices with Kraus noise channels, Deutsch–Jozsa, Grover and teleportation. No quantum libraries.
- **Nine lessons**: The Qubit · Single-Qubit Gates · Measurement · Two Qubits · Entanglement · Circuit Builder · Quantum Algorithms · Noise & Decoherence · Final Challenge.
- **Reusable visual components**: draggable SVG Bloch sphere with smooth transitions, amplitude bars with phase dials, measurement histograms against ideal probabilities, a click-to-place circuit editor with step-through highlighting, quizzes with instant feedback.
- **Explainer-style lesson player** (modelled on designed-to-scale.vercel.app): a course tree with module folders and a progress panel, a stage with live engine readouts, the experiment on an isometric grid and an "In this lesson" step timeline, and a step panel (STEP n / N, tag badge, narration, "Good to know", an automatic **What changed** diff of the readouts, Back / Next, keyboard ← → step · R replay · Space pause) plus "You'll learn" and "Challenges" checklists.
- **One screen at a time, no page scrolling**: each lesson is split into four full-window screens, **1 Explore** (stage + step panel), **2 Watch** (concept animation), **3 Quiz** (one question per page) and **4 Finish** (what you learned, Complete lesson, next lesson). Move with the screen tabs, the Back / Next bar at the bottom, or the arrow keys (← → walk the tour steps first, then move to the next screen). Tall experiments are split into in-stage **View** tabs (for example Amplitudes / Execution trace / Each qubit in the sandbox). On phones each screen scrolls inside its own window while the Back / Next bar stays put.
- **Look**: cream paper surfaces, ink-outlined buttons with a small solid shadow, JetBrains Mono type and a leaf-green accent; quantum data keeps an indigo/orange palette.
- **Gate cheatsheet** (`#/cheatsheet`): every gate's matrix, its Bloch rotation and its effect, all computed by the engine.
- **Concept animation in every lesson** ("See it in motion"): a player with Play/Pause, frame step back/forward, Replay, a scrubber, chapter markers and 0.5×/1×/2× speed (Space toggles play). Every frame is an engine state: L1 a qubit sweeping the sphere with a trail, L2 gates as continuous rotations, L3 shots streaming in with a converging frequency line, L4 a tensor-product grid and a gradual CNOT (controlled-X^t), L5 entanglement forming then measurement collapse, L6 your circuit playing gate by gate, L7 Grover's oracle/diffuser rounds and a Deutsch–Jozsa playback, L8 decoherence over time with purity curve, L9 your circuit and its verification shots.
- **Guided tours**: every lesson has a numbered step player (1 / 4, Prev / Next, ▶ Play with auto-advance, arrow keys). Each step drives the live experiment by setting real inputs that the engine simulates; learners can take over at any moment.
- **Live goals**: two mini-missions per lesson (for example "make an entangled pair whose qubits always disagree"), checked against the simulator on every change, latched once reached, with a "Goal reached!" pop.
- **Gate inspector**: click any gate in any circuit to see its matrix and the engine's state just before and after it; remove it or jump to that step.
- **Execution trace**: the circuit builder lists every step with the full state written as kets; click a row to jump there.
- **Playful feedback**: interactive draggable qubit on the landing page, completion celebration, "Up next" highlighting, concept tags, warm cream theme with monospace labels inspired by interactive explainer sites.
- **Saved progress** in `localStorage` (failures handled gracefully), shown in a sidebar and on the landing page.
- **Hash routing** (`#/lesson/3`) so deep links work on any static host, with a 404 page and per-page titles.
- **Responsive and accessible**: mobile drawer for the lesson list, keyboard-operable controls (including SVG circuit gates), visible focus rings, ARIA labels on every visualization, reduced-motion support.
- **68 Vitest tests** covering the physics, components, lessons and app shell.

## Architecture

```
                 ┌──────────────────────────── Browser ────────────────────────────┐
                 │                                                                 │
  #/lesson/N ──► │  App shell (App.tsx)                                            │
                 │   ├─ useHashRoute ─► Landing | Lesson N (lazy) | NotFound       │
                 │   ├─ ProgressProvider ◄──► localStorage (try/catch)             │
                 │   └─ ProgressSidebar                                            │
                 │                                                                 │
                 │  Lessons (src/lessons/)                                         │
                 │   └─ LessonLayout: explanation · experiment · try-this · quiz   │
                 │        │                                                        │
                 │        ▼  props are engine outputs only                         │
                 │  Components (src/components/)                                   │
                 │   BlochSphere · AmplitudeBars · Histogram · CircuitEditor · Quiz│
                 │        ▲                                                        │
                 │        │  pure functions, no React                              │
                 │  Engine (src/engine/)                                           │
                 │   complex → gates → statevector → measure / bloch / circuit     │
                 │                     noise (density matrices, Kraus)             │
                 │                     algorithms (DJ, Grover, teleport, Bell)     │
                 └─────────────────────────────────────────────────────────────────┘
```

Data flows one way: a lesson holds a small amount of React state (angles, a list of gate operations, a noise strength), asks the engine for the resulting quantum state, and hands that state to the components to draw.

### Project layout

```
src/
  engine/        Simulation engine (pure TypeScript), frames.ts for animations + engine.test.ts
  components/    BlochSphere, AmplitudeBars, Histogram, CircuitEditor (with inspector),
                 Animator, Goals, Quiz, LessonLayout, ProgressSidebar, ui + tests
  lessons/       Lesson1Qubit … Lesson9Challenge, animations.tsx, meta.ts, lazy registry + tests
  pages/         Landing, NotFound
  lib/           progress (localStorage), hash router, formatting, animation hook
  App.tsx        Shell: header, sidebar, routing, transitions, page titles
```

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

## Test

```bash
npm run test       # runs all Vitest suites once
npm run test:watch # watch mode
```

## Build

```bash
npm run build      # type-checks (tsc -b) and builds to dist/
npm run preview    # serve the production build locally
```

## Deploy to Vercel

1. Push this folder to a GitHub, GitLab or Bitbucket repository.
2. Sign in at [vercel.com](https://vercel.com) and click **Add New… → Project**.
3. Import the repository. Vercel detects **Vite** automatically.
4. Check the settings: Build Command `npm run build`, Output Directory `dist`, Install Command `npm install`. No environment variables are needed.
5. Click **Deploy**. After about a minute you get a URL such as `https://quantum-explorer.vercel.app`.
6. Every push to the main branch redeploys; pull requests get preview URLs.

Alternatively, from the command line: `npm i -g vercel`, then run `vercel` (preview) and `vercel --prod` (production) in this folder.

Because routing uses the URL hash, no rewrite rules are required.

## Limitations

- **Ideal simulator.** The state-vector engine is noiseless; noise is modelled only in lesson 8.
- **Up to 5 qubits.** The engine enforces `MAX_QUBITS = 5` (32 amplitudes). The circuit builder exposes 1 to 3 qubits to keep the visuals readable; Deutsch–Jozsa uses up to 4.
- **Noise on 1 qubit only.** Density-matrix simulation and the depolarizing, dephasing and amplitude-damping channels are implemented for a single qubit.
- **Bloch sphere dragging** reaches the front hemisphere; the θ and φ sliders reach every state.
- **Measurement** is in the computational basis (the noise lesson adds an X-basis option by applying H first).
- Progress is stored per browser; there are no accounts.
