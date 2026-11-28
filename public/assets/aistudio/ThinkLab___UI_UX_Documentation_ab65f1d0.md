# ThinkLab — UI/UX Documentation

*Hackathon MVP · Version 1.0 · 27 November 2026 · Owner: P3 (UI/UX & frontend), reviewed by P1 and P2*

## 1. Design goals

1. **Make the reasoning visible.** The product's value is showing *why* a finding was made, so every finding sits beside the exact words it refers to.
2. **Be calm and specific, not flattering.** No confetti, no vague praise, no decimal scores. Plain language and concrete next steps.
3. **Never hide that this is an AI estimate.** Every diagnosis carries a visible label and a Contest action.
4. **Survive slow AI calls.** Calls may take several seconds \[Guessing\], so loading, error and retry states are first-class designs, not afterthoughts.
5. **Demo in four minutes.** The screens that matter most for judging are the Diagnosis screen and the Before/After screen. Polish those first.

## 2. Decision on high-fidelity designs

A full Figma high-fidelity pass for every screen is poor value in a 24-hour build \[Likely\]. Decision:

- P3 produces **low-fidelity wireframes in the first 2 hours** (section 5) and builds the rest **directly in Tailwind** using the design tokens below.
- A high-fidelity mock is made **only for two screens**: Diagnosis (S6) and Before/After (S9), because they carry the demo.
- If time runs short, the high-fidelity mocks are the first thing cut; the coded UI is the source of truth.

## 3. Screen inventory

| ID | Screen | Purpose |
| --- | --- | --- |
| S1 | Sign in / sign up | Authentication |
| S2 | Home | Profile snapshot and "Start next step" |
| S3 | Choose motion | Select a motion and a side |
| S4 | Build arguments | Submit 1–3 arguments |
| S5 | AI challenge | Answer probing questions |
| S6 | Diagnosis | Up to two findings with evidence, contest option |
| S7 | Exercise | Targeted practice and feedback |
| S8 | Retest intro | Explains that this is a new topic checking the same skill |
| S9 | Before / After | Side-by-side comparison with outcome label |
| S10 | Skill profile | Skills, statuses, history chart |
| S11 | Validation (internal) | Gold-set agreement table |

## 4. User flows

**Main flow**

S1 Sign in → S2 Home → S3 Choose motion → S4 Build arguments → S5 AI challenge → S6 Diagnosis → S7 Exercise → S2 Home (next step becomes "Retest") → S8 Retest intro → S3 → S4 → S5 → S6 → S9 Before / After → S10 Skill profile.

**Branches**

| Branch | Trigger | Result |
| --- | --- | --- |
| Contest | User clicks Contest on a finding in S6 | Inline reason box; finding shows "Disputed" |
| No clear weakness | Evaluator returns none | S6 shows a neutral message and skips to S2 with a suggestion to try a harder motion |
| AI failure | Function returns an error | Error state with Retry; user's text preserved |
| Returning user | Signs in with history | S2 shows recommended next step |
| Skip question | User skips a challenge | Allowed; recorded; S5 continues |

## 5. Wireframes (low fidelity)

### S4 — Build arguments

```
+------------------------------------------------------------+
| Motion: Universities should make attendance compulsory     |
| Your side: Opposition                         Step 2 of 5  |
+------------------------------------------------------------+
| Argument 1                                                 |
| Claim *            [ one sentence ....................... ] |
| Explanation *      [ why does the claim lead to the      ] |
|                    [ impact? ........................... ] |
|                                              0 / 1200      |
| Evidence (optional)[ ................................... ] |
+------------------------------------------------------------+
| [ + Add argument ]  (max 3)                                |
|                                    [ Submit to challenge ] |
+------------------------------------------------------------+
```

### S6 — Diagnosis (demo-critical)

```
+------------------------------------------------------------+
| What we noticed                      AI estimate - contest |
+------------------------------------------------------------+
| 1. Missing explanation of how                  Moderate    |
|    attendance reduces independence             Confidence: |
|                                                Medium      |
|  Your words:                                               |
|  "compulsory attendance makes students dependent"          |
|                                                            |
|  Why this matters: you name an effect but not the          |
|  steps that cause it.                                      |
|  Type of gap: Reasoning                                    |
|  [ Contest this finding ]   [ Start suggested exercise ]   |
+------------------------------------------------------------+
| 2. (second finding, same layout, or hidden if none)        |
+------------------------------------------------------------+
```

### S9 — Before / After (demo-critical)

```
+-----------------------------+-----------------------------+
| BEFORE  Motion: Attendance  | AFTER  Motion: Social media |
|                             |                             |
| "...makes students lazy"    | "...students replace        |
| Finding: missing warrant    |  effortful recall with ..." |
|                             | Finding: none found         |
+-----------------------------+-----------------------------+
| Outcome: Improved on this skill (2 observations)           |
| Note: this is an AI-assisted estimate from a single retest |
| [ View full profile ]                                      |
+------------------------------------------------------------+
```

### S10 — Skill profile

```
+------------------------------------------------------------+
| Skill              Status        Seen in      Last seen    |
| Reasoning          Improving     2 motions    Today        |
| Causal reasoning   Suspected     1 motion     3 days ago   |
| Evidence           Not assessed  -            -            |
| Rebuttal           Not assessed  -            -            |
+------------------------------------------------------------+
| [ Line chart: level per session ]                          |
+------------------------------------------------------------+
```

## 6. Design system

### Colour tokens (Tailwind)

Contrast ratios below are estimates; P3 verifies each pair with a contrast checker before the demo \[Likely\].

| Token | Value | Use | Pairing |
| --- | --- | --- | --- |
| `bg` | `#F8FAFC` (slate-50) | Page background | — |
| `surface` | `#FFFFFF` | Cards | — |
| `text` | `#0F172A` (slate-900) | Body text | On `bg` and `surface` |
| `text-muted` | `#475569` (slate-600) | Secondary text | On `surface` |
| `primary` | `#4F46E5` (indigo-600) | Buttons, links, active states | White text on primary |
| `primary-soft` | `#EEF2FF` (indigo-50) | Selected rows, highlights | `text` on soft |
| `success` | `#047857` (emerald-700) | Improved, completed | White or `surface` |
| `warning` | `#92400E` on `#FFFBEB` | Suspected, disputed | Text on tinted background |
| `danger` | `#B91C1C` (red-700) | Errors | White or `surface` |
| `quote` | `#FEF3C7` (amber-100) | Highlight of student's quoted words | `text` on quote |

**Rule:** colour never carries meaning alone. Every status has a text label and an icon.

### Typography

- Font: Inter, falling back to system sans-serif.
- Scale: page title 28/36 semibold; section title 20/28 semibold; body 16/24 regular; caption 14/20 regular. Minimum body size is 16px.
- Student quotes use a distinct style (highlighted background, quotation marks), so the AI's words and the student's words are never confused.

### Spacing and shape

- 4px base unit; use Tailwind steps 2, 3, 4, 6, 8, 12.
- Card padding 24px desktop, 16px mobile.
- Radius: 8px inputs and buttons, 12px cards.
- Max content width 720px for forms and diagnosis; 1040px for comparison and profile.

### Components

| Component | Notes |
| --- | --- |
| Button | Primary, secondary, ghost; 44px minimum touch height; disabled and loading variants |
| Textarea | Visible label, character counter, error text beneath |
| Card | Surface background, light border |
| StatusBadge | Suspected, Confirmed, Improving, Resolved, Disputed, Not assessed; each has icon and text |
| QuoteBlock | Highlighted verbatim student text |
| ConfidenceTag | Low / Medium / High with a short tooltip explaining it is an estimate |
| Stepper | Shows step in the session (Motion, Arguments, Challenge, Diagnosis, Exercise) |
| Skeleton | Placeholder while AI results load |
| Alert | Info, error, success; always has a text message |

## 7. Interaction states

Every screen listed must have all four states designed and implemented.

| Screen | Loading | Error | Success | Empty |
| --- | --- | --- | --- | --- |
| S1 Auth | Button spinner | Inline message (wrong password, invalid email) | Redirect to S2 | — |
| S2 Home | Skeleton cards | Alert with Retry | Profile snapshot and next step | "No sessions yet — start your first debate" |
| S3 Motion | Skeleton list | Alert with Retry | Motion and side selected | "No motions available" (should not occur) |
| S4 Arguments | — | Field-level validation | Moves to S5 | Blank form with one argument slot |
| S5 Challenge | Staged text: "Reading your arguments…" then "Writing questions…" | Retry; user text preserved | All questions answered | — |
| S6 Diagnosis | Staged text: "Checking your reasoning…"; skeleton findings | Retry; option to continue without diagnosis | Findings with evidence | "No clear weakness found in this session" |
| S7 Exercise | Skeleton exercise | Retry | Feedback shown; outcome recorded | — |
| S9 Before/After | Skeleton | Alert | Comparison with outcome label | "Not enough evidence yet — complete a retest" |
| S10 Profile | Skeleton table | Alert | Table and chart | "No assessments yet" |

**AI-specific states**

- **Long wait (>10 seconds):** show "This is taking longer than usual" and keep the user's text visible.
- **Partial output rejected:** if the evaluator's quote cannot be verified, show "We could not find a reliable finding this time" rather than an unverified claim.
- **Disputed:** finding is greyed with a Disputed badge and the user's reason beneath.

## 8. Content and tone guidelines

- State what was observed, then why it matters, then what to do next.
- Avoid verdict language like "wrong" or "fallacy" unless the mechanism is named.
- Avoid empty praise ("Great job!"). Prefer "You explained the mechanism this time."
- Always show an "AI estimate" label near findings and the outcome label.
- Do not display numeric scores to two decimal places or percentages for individual skills.

## 9. Responsive layouts

| Breakpoint | Behaviour |
| --- | --- |
| Below 640px (phone) | Single column; stepper becomes "Step 3 of 5"; Before/After uses tabs instead of two columns; buttons full width |
| 640–1023px (tablet) | Single column, wider cards; Before/After side by side if width allows |
| 1024px and above | Centred content; Before/After in two columns; profile table with chart beside it |

Test at 375px and 1280px as a minimum (PRD NFR-8).

## 10. Accessibility checklist

- Text and key UI contrast meets WCAG AA (4.5:1 for body text) \[Certain that this is the AA threshold\].
- Every input has a visible label, not just a placeholder.
- All actions reachable and operable with a keyboard; visible focus ring.
- Loading and error messages use `aria-live` so screen readers announce them.
- Status badges include text, not colour only.
- Touch targets at least 44px high.
- Respect reduced-motion preference for any animation.

## 11. Demo script alignment

The UI must support this sequence without detours: S2 → S3 → S4 (pre-filled Ali argument is loaded from seed) → S5 → S6 → S7 → S9 → S10. The "Load demo argument" shortcut is hidden behind a query parameter and used only in rehearsal and as a fallback.
