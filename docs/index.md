---
layout: home
hero:
    name: RandMatQuGeA
    text: Random Math Question Generator Algorithm
    tagline: 243 topics across 11 subjects — Tauri v2 desktop app with a full web fallback
    actions:
        - theme: brand
          text: Get Started
          link: /guide/getting-started
        - theme: alt
          text: API Reference
          link: /api/
        - theme: alt
          text: View on GitHub
          link: https://github.com/richie-rich90454/random-math-question-generator-app
features:
    - title: 243 Topics, 11 Subjects
      details: Arithmetic (12), Algebra (61), Calculus (19), Linear Algebra (22), Trigonometry (37), Discrete Mathematics (29), and Geometry (24).
    - title: Three Modes
      details: Single practice for focused study, Mental Math timed sessions with a leaderboard, and a Daily Challenge that is the same ten seeded questions for everyone.
    - title: Adaptive Learning
      details: On the desktop build, difficulty adjusts to accuracy and a spaced-repetition scheduler brings back weak topics and procedures with a stated reason.
    - title: LaTeX Rendering
      details: Local MathJax 3.2.2 typesets every question, with a KaTeX live preview of the answer you are typing.
    - title: Multiple Choice
      details: Choose 2–6 options, default 4. Exactly one option is correct; duplicate, unusable, and accidentally-correct distractors are repaired or rejected, and word answers are never padded.
    - title: PDF Worksheets
      details: Printable worksheets with configurable answer keys, seeded for reproducible questions, rendered through the Rust PDF engine (printpdf + RaTeX).
    - title: Cross-Platform
      details: Tauri 2 desktop app for Windows, macOS, and Linux, plus a complete web build with Vite 8.
    - title: Offline Ready
      details: A service worker precaches the app shell and the local MathJax/KaTeX assets, then caches other same-origin assets at runtime. Data stays in SQLite on desktop or IndexedDB in the browser when persistence is enabled; a private session keeps it in memory only.
    - title: Four Test Layers
      details: 12,100+ Vitest unit cases, a 111-test semantic generator oracle across all 243 topics, 435 Playwright end-to-end tests, and 290 Rust tests.
    - title: Accessibility
      details: OpenDyslexic font support, keyboard navigation, reduced-motion handling, and ARIA labels.
---
