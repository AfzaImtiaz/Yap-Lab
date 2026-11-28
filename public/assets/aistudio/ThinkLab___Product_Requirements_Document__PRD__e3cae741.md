# ThinkLab — Product Requirements Document (PRD)

*Hackathon MVP · Version 1.0 · 27 November 2026 · Owner: P1 (Product & demo lead)*

## 1. Purpose

This document states what ThinkLab must do so that developers do not have to guess. Anything not listed here is out of scope (see the Scope Document). Requirement IDs (FR-, NFR-) are used in tasks and tests.

## 2. User personas

### Persona A — Ali, the beginner debater (primary)

- **Background:** First-year university student, joined the debating society a month ago.
- **Goals:** Stop losing rounds because arguments "sound right but don't convince". Understand *why* an argument fails.
- **Frustrations:** Feedback like "explain more" with no idea what to explain. Cannot afford regular coaching.
- **Behaviour:** Practises in short evening sessions on a laptop or phone; will abandon a tool that takes more than a few minutes per exercise.
- **Success looks like:** After a few sessions he can state his claim, the mechanism linking it to the impact, and the evidence, without prompting.

### Persona B — Sara, the experienced debater (secondary)

- **Background:** Third-year, competes at inter-university tournaments.
- **Goals:** Find the blind spots she no longer notices (hidden assumptions, weak weighing).
- **Frustrations:** Generic tools produce arguments she already knows. She will *distrust* an AI that mislabels a fallacy.
- **Implication:** Feedback must show its evidence and let her contest a label.

### Persona C — Coach Imran (tertiary, post-hackathon)

- **Goals:** See recurring weaknesses across his team. Not built in MVP; named so we do not design against him.

## 3. User journeys

### Journey 1 — The core loop (MVP)

1. Ali signs in and opens the motion list.
2. He picks *"Universities should make attendance compulsory"* and selects **Opposition**.
3. He writes up to three arguments (each: claim, explanation, optional evidence).
4. The AI opponent asks two or three probing questions targeting his actual text.
5. Ali answers each question (he may revise the original argument).
6. The evaluator returns a diagnosis: up to **two priority weaknesses**, each with a quoted excerpt, a plain-language explanation and a confidence level.
7. Ali can **contest** any finding ("I disagree") with a short reason; the contest is stored.
8. The coach assigns one targeted exercise (e.g. "find the missing warrant").
9. Ali completes the exercise and sees immediate feedback.
10. Later, Ali debates a *different* motion. The system checks the same skill and records whether it transferred.
11. Ali opens his profile and sees assessment history and a before/after comparison.

### Journey 2 — Returning user

Ali logs in, sees his profile with suspected and confirmed weaknesses, picks the recommended next exercise, and continues.

### Journey 3 — Contesting feedback (Sara)

Sara disagrees with a flagged "hidden assumption". She clicks Contest, writes why, and the finding is marked *disputed*. Disputed findings do not count towards a confirmed weakness until reviewed.

## 4. Core features and priorities

Priority uses MoSCoW: **Must**, **Should**, **Could**, **Won't (this version)**.

| ID | Feature | Priority |
| --- | --- | --- |
| F1 | Motion selection and argument submission | Must |
| F2 | AI challenge (2–3 probing questions) | Must |
| F3 | Reasoning diagnosis with quoted evidence | Must |
| F4 | Targeted exercise and result storage | Must |
| F5 | Retest on a new motion and before/after view | Must |
| F6 | Skill profile with suspected/confirmed status | Must |
| F7 | Contest a finding | Should |
| F8 | Progress chart across sessions | Should |
| F9 | Gold-set validation page (AI vs human labels) | Should |
| F10 | Difficulty adaptation of exercises | Could |
| F11 | Weekly email report | Could |
| F12 | Voice debate, multiplayer, tournaments, coach dashboard, full curriculum | Won't |

## 5. Functional requirements

### Accounts and sessions

- **FR-1:** A user can sign up and sign in with email and password.
- **FR-2:** A user can only read and write their own data.
- **FR-3:** The system stores each debate session with motion, side and timestamp.

### F1 — Motion and argument submission

- **FR-4:** The system offers a fixed list of at least 4 motions (2 for training, 2 reserved for retest).
- **FR-5:** The user selects a side and submits 1–3 arguments. Each has a claim (required), explanation (required) and evidence (optional).
- **FR-6:** The system rejects empty arguments and arguments over 1,200 characters, with a clear message.

### F2 — AI challenge

- **FR-7:** For each submitted argument the system generates one probing question that refers to the student's actual wording.
- **FR-8:** Questions must not state a verdict ("this is a fallacy"). They probe.
- **FR-9:** The user submits an answer to each question. A user may skip a question; skipping is recorded.

### F3 — Reasoning diagnosis

- **FR-10:** The evaluator returns structured JSON for each finding with these fields: `skill`, `weakness_label`, `evidence_quote`, `explanation`, `severity` (low/moderate/high), `confidence` (low/medium/high), `gap_type` (knowledge/reasoning/communication/strategic), `recommended_exercise`.
- **FR-11:** `evidence_quote` must be a verbatim substring of the student's submitted text. A finding whose quote cannot be matched is discarded and the evaluator is retried once.
- **FR-12:** The UI shows at most two priority weaknesses per session, ranked by severity then confidence.
- **FR-13:** The evaluator may return "no clear weakness found". It must not invent a weakness to fill space.
- **FR-14:** The evaluator must not label a disagreement as a fallacy unless it names the specific mechanism.
- **FR-15:** The full raw assessment is stored and never overwritten.

### F4 — Targeted exercise

- **FR-16:** Given a prioritised weakness, the system selects one exercise from a library of at least 3 exercise types: *identify the missing warrant*, *connect claim to impact*, *separate correlation from causation*.
- **FR-17:** Each exercise is generated from content related to a motion different from the one just debated.
- **FR-18:** The system gives feedback on the exercise answer and stores the result linked to the weakness.

### F5 — Retest

- **FR-19:** A retest session uses a motion the student has not seen.
- **FR-20:** The system compares findings for the same skill before and after and records one of: *improved*, *no change*, *worse*, *not enough evidence*.
- **FR-21:** The before/after view shows both responses side by side with the rubric result.

### F6 — Skill profile

- **FR-22:** The profile lists each skill with status: *not assessed*, *suspected* (one observation), *confirmed* (two or more observations across at least two motions), *improving*, *resolved*.
- **FR-23:** A skill's status is derived from stored assessments, not from the latest score alone.
- **FR-24:** Disputed findings are excluded from "confirmed" until resolved.

### F7 — Contest

- **FR-25:** The user can contest any finding with a free-text reason of at most 500 characters.

### F9 — Validation page

- **FR-26:** An internal page shows the gold set, the human label, the AI label and agreement, with overall agreement percentage.

## 6. Non-functional requirements

| ID | Category | Requirement |
| --- | --- | --- |
| NFR-1 | Performance | AI challenge or diagnosis returns within 20 seconds for 95% of calls; a loading state with progress text is shown after 1 second. Targets are our own estimates \[Guessing\] and will be measured in dry runs. |
| NFR-2 | Reliability | Invalid or malformed AI output is retried once, then fails gracefully with a human-readable message and the user's input preserved. |
| NFR-3 | Reliability | A pre-seeded demo account lets the demo continue if the AI service is unavailable. |
| NFR-4 | Security | API keys exist only in server-side functions, never in the browser bundle. |
| NFR-5 | Security | Row-level security is enabled on every table holding user data. |
| NFR-6 | Privacy | Users are told that their text is stored and sent to an AI provider. A delete-my-data action is a Should. |
| NFR-7 | Accessibility | Text contrast meets WCAG AA (4.5:1), all actions are keyboard reachable, inputs have labels, error messages are not conveyed by colour alone. |
| NFR-8 | Responsiveness | Works on a 375px-wide phone and a 1280px laptop. |
| NFR-9 | Fairness and honesty | Every finding shows its evidence and can be contested. The interface states that assessments are AI estimates. |
| NFR-10 | Determinism | Evaluator runs at low temperature with a versioned prompt; the prompt version is stored with each assessment so results can be traced. |
| NFR-11 | Auditability | Assessments are append-only; edits create new records. |
| NFR-12 | Cost | A full session must stay under a budget agreed at Hour 0 (set a cap on API spend). |

## 7. Evaluation rubric (the product's methodology)

The evaluator scores these skills. For the MVP, only the first four are active; the rest are defined but disabled so scope stays small.

| Skill | Active in MVP | What it checks |
| --- | --- | --- |
| Reasoning (warrant) | Yes | Does the explanation connect the claim to the impact? |
| Causal reasoning | Yes | Correlation vs causation, mechanism present? |
| Evidence | Yes | Is support relevant and sufficient for the claim? |
| Rebuttal | Yes | Does the answer address the actual challenge rather than its wording? |
| Assumption detection | Later | Does the student see what the argument takes for granted? |
| Adaptability | Later | Does the student update when evidence warrants, and hold when it does not? |
| Weighing | Later | Can the student explain why their impact matters more? |

Gap types (knowledge, reasoning, communication, strategic) determine the exercise chosen.

## 8. Acceptance criteria

Written as Given / When / Then. A feature is done only when all its criteria pass.

**F1 Submission**

- Given a signed-in user, when they select a motion and side and submit one valid argument, then the session and argument are stored and the AI challenge screen appears.
- Given an empty claim field, when the user submits, then submission is blocked and the field shows an error.

**F2 Challenge**

- Given a submitted argument, when the challenge is generated, then each question quotes or clearly references text from that argument.
- Given the AI call fails, when the user waits, then an error with a Retry button appears and their text is not lost.

**F3 Diagnosis**

- Given a completed challenge round, when diagnosis runs, then no more than two weaknesses are shown, each with a quote found verbatim in the user's text.
- Given a response with no clear weakness, when diagnosis runs, then the screen says so and shows no invented weakness.
- Given the user clicks Contest and submits a reason, then the finding is marked disputed and the reason is stored.

**F4 Exercise**

- Given a diagnosed weakness, when the user continues, then an exercise matching that weakness appears on a different topic.
- Given the user submits an exercise answer, then feedback appears and the result is stored against the weakness.

**F5 Retest**

- Given two sessions covering the same skill, when the user opens the comparison view, then both responses are shown side by side with the status improved / no change / worse / not enough evidence.

**F6 Profile**

- Given one observation of a weakness, then its status is *suspected*. Given a second observation in a different motion, then its status becomes *confirmed*.

**F9 Validation**

- Given a gold set of 20 labelled responses, when the validation page loads, then it shows per-item agreement and overall percentage.

## 9. Dependencies and assumptions

- LLM provider supports structured JSON output reliably \[Likely\]; if not, we add validation and retry (already required by NFR-2).
- At least one person outside the team can supply human labels for the gold set. If not, the team labels independently in pairs and the limitation is stated.
- Network at the venue is stable enough for live AI calls; otherwise we use the seeded fallback.

## 10. Open questions

- Which human is the independent labeller?
- What is the API spend cap?
- Do we allow anonymous demo access, or require sign-up for judges?
