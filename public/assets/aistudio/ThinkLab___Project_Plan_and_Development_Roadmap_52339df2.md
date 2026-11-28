# ThinkLab — Project Plan and Development Roadmap

*Hackathon MVP · Version 1.0 · 27 November 2026 · Owner: P1 (plan), final authority: project owner*

## 1. Planning principles

The original blueprint ran as a single sequence (UI, then backend, then AI, then evaluator). That suits one builder, not five. This plan works in parallel instead, and starts the hardest part, the diagnosis quality, at Hour 0 rather than Hour 13.

1. **Freeze contracts at Hour 3.** After that, frontend works against mock data while backend and AI are built.
2. **Integrate by Hour 12, not Hour 20.** Late integration is the most common way hackathon builds fail \[Likely\].
3. **Diagnosis quality is on the critical path.** The evaluator is validated against a hand-labelled gold set before UI polish.
4. **Scheduled cut points.** The owner reviews scope at Hour 16 and Hour 20.
5. **Fatigue is a risk.** Stagger one 90–120 minute rest per person between Hour 8 and Hour 16, never during the Hour 12 integration milestone. Tired developers produce more bugs \[Likely\].

## 2. Team and ownership

| Code | Role | Primary ownership | Backup |
| --- | --- | --- | --- |
| P1 | Product & demo lead | Plan, seed content, user testing, demo script, scope guard | P3 |
| P2 | Frontend lead | React app, routing, API integration, screens S1–S5, S7, S8 | P3 |
| P3 | UI/UX & frontend | Design tokens, components, S6, S9, S10, accessibility, responsive checks | P2 |
| P4 | Backend & data | Supabase schema, RLS, auth, edge functions, deployment | P5 |
| P5 | AI & evaluation lead | Prompts, schemas, gold set, validation, prompt iteration | P4 |

Replace codes with names at Hour 0.

## 3. Phases and milestones

| Phase | Hours | Goal | Deliverable |
| --- | --- | --- | --- |
| 0. Kickoff | 0–1 | Decisions made, accounts ready | Owner named, accounts and keys, repo, agreed demo story |
| 1. Foundations | 1–3 | Contracts frozen | JSON schemas, DB design, wireframes, app scaffold |
| 2. Parallel build | 3–12 | Each layer works independently | Mock-driven UI, working schema and auth, prompts v1, gold set drafted |
| 3. Integration | 12–16 | Real end-to-end loop | Debate to diagnosis to exercise on live data |
| 4. Completion | 16–20 | Full MVP behaviour | Retest, before/after, profile, validation result |
| 5. Hardening | 20–22 | Stable and secure | Bug fixes, RLS test, accessibility pass, production deploy |
| 6. Demo | 22–24 | Ready to present | Rehearsed demo, fallback, backup video, validation note |

### Milestone gates

| ID | Hour | Gate | Pass condition |
| --- | --- | --- | --- |
| M0 | 1 | Decisions made | Owner named, budget cap set, evaluator labeller identified |
| M1 | 3 | Contracts frozen | Zod schemas and API shapes merged to `main`; nobody changes them without P5 and owner approval |
| M2 | 8 | Prompts v1 usable | Challenge and diagnose prompts return valid JSON on 10 handwritten test responses |
| M3 | 12 | First end-to-end | One real session runs from argument to diagnosis using live functions |
| M4 | 16 | Full loop; scope review | Exercise and profile recompute work; owner makes cut decisions |
| M5 | 18 | Validation reported | Gold-set agreement computed and documented, whatever the number |
| M6 | 20 | Feature freeze | No new features after this point |
| M7 | 22 | Production ready | Deployed, RLS cross-user test passed, 3 outside testers completed the loop |
| M8 | 23 | Deploy lock | No further deploys; backup video recorded |
| M9 | 24 | Demo | Present |

## 4. Task breakdown

Times are hours from kickoff. "Depends on" lists task IDs that must finish first.

### Phase 0–1: Kickoff and foundations (Hours 0–3)

| ID | Task | Owner | Hours | Depends on | Deliverable |
| --- | --- | --- | --- | --- | --- |
| T1 | Name owner; confirm judging criteria; set API budget cap | P1 | 0–1 | — | Decisions logged |
| T2 | Create repo, Supabase project, Vercel project, LLM API key; configure secrets | P4 | 0–1 | — | Working accounts, empty deploy |
| T3 | Agree the demo story (Ali, missing warrant, causal argument, two motions) | All | 0–1 | — | One-page story |
| T4 | Draft and freeze evaluator and challenge JSON schemas (Zod) | P5 with P4 | 1–3 | T3 | M1 schemas |
| T5 | Low-fidelity wireframes for S4, S6, S9, S10 | P3 | 1–3 | T3 | Wireframes |
| T6 | Draft database migrations (8 tables) | P4 | 1–3 | T4 | SQL files |
| T7 | Vite + Tailwind + React Router scaffold, mock API layer | P2 | 1–3 | T4 | Running app with mocked data |
| T8 | Write 4 motions, exercise templates, Ali's seed content | P1 | 1–3 | T3 | Seed content file |

### Phase 2: Parallel build (Hours 3–12)

| ID | Task | Owner | Hours | Depends on | Deliverable |
| --- | --- | --- | --- | --- | --- |
| T9 | Apply migrations; RLS policies; Supabase Auth | P4 | 3–6 | T6 | Secure schema, working login |
| T10 | Edge functions `challenge` and `diagnose` with schema validation, retry and quote verification | P4 | 4–9 | T4, T9 | Functions returning valid output |
| T11 | Challenge and diagnose prompts v1; test on 10 handwritten responses | P5 | 3–8 | T4 | M2 |
| T12 | Gold set: collect or write 20 varied student responses (mix of strong, weak, ambiguous) | P5, P1 | 3–8 | T3 | 20 responses ready to label |
| T13 | Independent human labelling of the gold set (outside labeller, or two team members separately) | P5, labeller | 8–12 | T12 | Human labels |
| T14 | Screens S1–S5 using mocks | P2 | 3–9 | T7 | Working screens on mock data |
| T15 | Design tokens, shared components, S6 and S9 UI | P3 | 3–10 | T5 | Component library, two key screens |
| T16 | Exercise prompts (generate and check) | P5 | 8–12 | T11 | Exercise prompts v1 |
| T17 | Edge functions `exercise-generate`, `exercise-check` | P4 | 9–12 | T9, T16 | Working functions |
| T18 | Screens S7, S8, S10 on mocks | P2, P3 | 9–12 | T14, T15 | Screens ready |

**M3 (Hour 12): first real end-to-end session through `diagnose`.**

### Phase 3: Integration (Hours 12–16)

| ID | Task | Owner | Hours | Depends on | Deliverable |
| --- | --- | --- | --- | --- | --- |
| T19 | Replace mocks with real API calls on all screens | P2 with P4 | 12–16 | M3 | Live loop |
| T20 | `profile-recompute` with status rules and unit tests | P4 | 12–15 | T10 | Derived profile |
| T21 | Run evaluator on gold set; compute agreement; list disagreements | P5 | 12–15 | T13 | Agreement table |
| T22 | Prompt v2 informed by disagreements; re-run gold set | P5 | 15–18 | T21 | Prompt v2, new agreement |
| T23 | Wire Before/After comparison and progress chart | P3 | 12–16 | T19 | S9, S10 on live data |

**M4 (Hour 16): full loop works; owner runs the cut review.**

### Phase 4: Completion (Hours 16–20)

| ID | Task | Owner | Hours | Depends on | Deliverable |
| --- | --- | --- | --- | --- | --- |
| T24 | Retest flow: unseen motion, same-skill comparison | P2, P4 | 16–19 | T20, T23 | Retest working |
| T25 | Contest button (stored flag at minimum) | P2, P4 | 16–18 | T19 | Contest working |
| T26 | Validation page (or exported table if cut) | P5, P3 | 16–19 | T22 | F9 |
| T27 | Seed the Ali account and a recorded fallback session | P1, P4 | 16–19 | T24 | Demo data |
| T28 | Outside dry run with 3 testers; record where they stall | P1 | 18–20 | T24 | Issue list |

**M5 (Hour 18): validation reported. M6 (Hour 20): feature freeze.**

### Phase 5: Hardening (Hours 20–22)

| ID | Task | Owner | Hours | Depends on | Deliverable |
| --- | --- | --- | --- | --- | --- |
| T29 | Fix issues from dry run, ranked by severity | P2, P3, P4 | 20–22 | T28 | Issue list cleared |
| T30 | Security checks: RLS cross-user test, no secrets in bundle | P4 | 20–22 | T9 | Passed checklist |
| T31 | Accessibility and responsive pass at 375px and 1280px | P3 | 20–22 | T29 | Checklist passed |
| T32 | Production deploy; warm edge functions | P4 | 21–22 | T29, T30 | **M7** |

### Phase 6: Demo (Hours 22–24)

| ID | Task | Owner | Hours | Depends on | Deliverable |
| --- | --- | --- | --- | --- | --- |
| T33 | Write one-page validation note (n, agreement, failure cases, limits) | P5 | 22–23 | T22 | Validation note |
| T34 | Demo script, slides or screenshots, hostile Q&A prep | P1 | 21–23 | T27 | Script |
| T35 | Record backup demo video | P3 | 22–23 | T32 | Video file |
| T36 | Three full rehearsals with timing | All | 23–24 | T34 | **M9** |

**M8 (Hour 23): deploy lock.** After this, only data or text changes that cannot break the build.

## 5. Critical path and dependencies

The chain that determines whether the demo works:

**T4 (schema freeze) → T10 and T11 (functions and prompts) → M3 (first end-to-end, Hour 12) → T19 (integration) → T20 and T24 (profile and retest) → T28 (outside dry run) → T32 (deploy).**

The second chain is credibility: **T12 (gold set) → T13 (human labels) → T21 and T22 (agreement and fixes) → T33 (validation note).** If the human labelling at T13 slips past Hour 12, T21 and T22 slip and the project loses its answer to the question "how do you know the AI is right?"

**Biggest single-point dependencies**

| Dependency | Risk | Contingency |
| --- | --- | --- |
| Outside human labeller | May not be available | Two team members label separately; state the limitation |
| LLM API reliability and limits | Rate limits or outage | Keep seeded fallback; cache one verified Ali session |
| P5 | One person owns prompts and validation | P4 is backup; prompts are versioned in the repo from Hour 3 |
| Schema freeze at Hour 3 | Late changes break everyone | P5 and owner approval required |

## 6. Working agreements

- **Check-ins:** 10-minute standup every 3 hours (Hours 3, 6, 9, 12, 15, 18, 21): what is done, what is blocked, what is next.
- **Channel:** one shared chat; blockers are posted immediately, not saved for standup.
- **Git:** short-lived branches, pull request, one reviewer, merge to `main`. No direct pushes after Hour 12.
- **Definition of done for any task:** merged to `main`, deployed to preview, and the related acceptance criteria in the PRD pass.
- **Prompt changes:** every prompt change gets a new version tag and a gold-set re-run if it affects the evaluator.
- **AI coding tools** may write code, but the author of each pull request must be able to explain it. P5 reviews every prompt personally.

## 7. Demo plan (4 minutes)

| Time | Content | Presenter |
| --- | --- | --- |
| 0:00–0:30 | Problem: debaters repeat the same reasoning mistakes and generic feedback does not help | P1 |
| 0:30–2:00 | Ali debates *attendance*; AI challenges; diagnosis shows a quoted missing warrant; Ali contests nothing and starts the exercise | P2 |
| 2:00–3:00 | Exercise, then retest on *social media and academic performance*; Before/After view | P3 |
| 3:00–3:30 | Validation: gold-set agreement reported honestly, with one example where the AI was wrong | P5 |
| 3:30–4:00 | Limits and roadmap; ask | P1 |

### Hostile questions to prepare for

| Question | Prepared answer |
| --- | --- |
| Isn't this a ChatGPT wrapper? | The value is the stored assessment history, evidence-anchored findings, deterministic progress status and retest logic, not the chat |
| How do you know the AI's diagnosis is right? | Show gold-set agreement, the disagreement list and the contest button; state that 20 items is small |
| Did anyone actually improve? | We show a retest comparison, not proof of learning; we have no control group |
| Can a student game it? | Retest uses unseen motions; yes, partly, which is why a real pilot needs human review |
| What about privacy? | Text is stored and sent to an AI provider; users are told; delete-my-data is on the roadmap |

## 8. Post-hackathon roadmap (not promised)

| Phase | Focus |
| --- | --- |
| Next 2–4 weeks | Pilot with 5–10 students and a human coach scoring a sample; add assumption detection and weighing skills; add delete-my-data |
| Next 2–3 months | Voice debates, adaptive difficulty, coach view, intellectual humility training with careful design |
| Longer term | Curriculum, society accounts, format-specific rubrics, a study with a comparison group so any improvement claim is defensible |

## 9. Risk register

| Risk | Likelihood | Impact | Owner | Response |
| --- | --- | --- | --- | --- |
| Evaluator accuracy is low on the gold set | High \[Likely\] | High | P5 | Report honestly, narrow labels, add examples to the prompt, show evidence and contest button |
| Integration slips past Hour 12 | Medium | High | P2 / P4 | Daily contract checks; mock-to-live swap screen by screen |
| Demo fails live | Medium | High | P1 | Seeded fallback and backup video |
| Scope creep | High | Medium | P1 / owner | Parking lot; swap rule |
| Team fatigue causes defects | High \[Likely\] | Medium | P1 | Staggered rest; freeze at Hour 20 |
| API cost or rate limit | Medium | Medium | P4 | Spend cap; input length limits; cached demo session |
