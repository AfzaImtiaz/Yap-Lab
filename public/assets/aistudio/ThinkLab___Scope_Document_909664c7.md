# ThinkLab — Scope Document

*Hackathon MVP · Version 1.0 · 27 November 2026 · Owner: P1 (scope guard), final authority: project owner*

## 1. Purpose

This document draws the boundary around the 24-hour build. If a feature, screen or idea is not in section 2, it is not being built. The owner may move items between lists only by swapping (something comes out when something goes in).

## 2. In-scope features

These map to PRD features F1–F9.

| ID | In-scope item | Depth we will build |
| --- | --- | --- |
| F1 | Motion selection and argument submission | 4 hard-coded motions; one side per session; 1–3 arguments with claim / explanation / evidence fields |
| F2 | AI challenge | One probing question per argument, answered in text; no live back-and-forth speech |
| F3 | Reasoning diagnosis | Four active skills (warrant, causal reasoning, evidence, rebuttal); max two priority weaknesses; quoted evidence; low/medium/high confidence |
| F4 | Targeted exercise | Three exercise types; one exercise per session; AI-generated, AI-checked |
| F5 | Retest and before/after | Retest on a motion not previously seen; side-by-side comparison |
| F6 | Skill profile | Per-skill status (suspected / confirmed / improving); full assessment history stored |
| F7 | Contest a finding | Free-text reason; finding flagged disputed |
| F8 | Progress chart | One line or bar chart of rubric level per session using Recharts |
| F9 | Validation page | Table of gold-set items, human label, AI label, agreement percentage |
| — | Authentication | Email and password via Supabase |
| — | Seeded demo data | A pre-built "Ali" account with two sessions of history |
| — | Deployment | Frontend on Vercel, backend on Supabase |

F1–F6 are **Must**. F7–F9 are **Should** and are the first things cut (see section 7).

## 3. Out-of-scope features

These are explicitly **not** being built. Writing them down is the point.

| Out of scope | Why it is excluded |
| --- | --- |
| Voice debates and speech delivery analysis | Speech-to-text and delivery scoring add a second hard problem unrelated to reasoning diagnosis |
| Live multiplayer, tournaments, practice rooms | Requires real-time infrastructure and many users to be meaningful |
| Full curriculum (beginner to advanced) | Needs pedagogy design that 24 hours cannot support |
| Coach and society dashboards | Different persona and permissions model |
| Multi-agent AI architecture | Unnecessary; four separate prompts on one model are sufficient |
| Assumption detection, adaptability and weighing skills | Defined in the rubric but disabled; they are the hardest to assess reliably \[Likely\] |
| Intellectual humility training | Valuable, but requires careful design to avoid rewarding mind-changing for its own sake; roadmap only |
| Adaptive exercise difficulty | Could-have; needs more than a few sessions of data |
| Weekly email reports and n8n automation | Not needed to demonstrate the core loop |
| Custom user-entered motions | Hard-coded motions let us control quality of challenges and retests |
| Payments, subscriptions, admin console | Irrelevant to proving the idea |
| Native mobile apps | Responsive web is enough |
| Multi-language support | English only |
| BP-specific, WSDC-specific or other format-specific rules | Needs format expertise and separate rubrics |
| Claims of measured learning gains | Cannot be supported by a hackathon demo (see section 6) |

## 4. MVP definition

**The MVP is the smallest build that demonstrates the loop: diagnose → train → retest.**

A user can:

1. Sign in.
2. Choose a motion and side.
3. Submit one to three arguments.
4. Answer AI challenges.
5. See a diagnosis of up to two weaknesses, each with a quote from their own text.
6. Complete one targeted exercise.
7. Debate a second, different motion.
8. See a before/after comparison and a stored profile.

**Definition of done for the MVP:** a person who did not build the app completes steps 1–8 without help, and the system stores every assessment for later comparison.

**What the MVP deliberately demonstrates:** the assessment history and retest logic. A fancy debate interface without these is not the MVP.

## 5. Project limitations

- **Assessment reliability is unproven.** AI labels are estimates. We will check a small gold set and report agreement honestly, but 20 items cannot establish general accuracy \[Certain\].
- **No causal evidence of learning.** Retest score changes may reflect topic difficulty, practice with the format, or evaluator bias rather than improved thinking \[Likely\].
- **Narrow skill coverage.** Only four skills are assessed.
- **Limited motions.** Four motions means a student can exhaust the content quickly.
- **Latency and cost depend on the LLM provider.** Not controlled by us.
- **One language, one debate style.** English and general-purpose argument structure.
- **Sample is small.** Any pilot with 5–10 students has no control group and no statistical power for firm conclusions \[Certain\].

## 6. Assumptions

| # | Assumption | If wrong |
| --- | --- | --- |
| A1 | The chosen LLM can return valid structured JSON at acceptable reliability | We add schema validation and one retry; if still unreliable, reduce fields |
| A2 | The model can quote the student's text verbatim | We match quotes programmatically and discard unmatched findings |
| A3 | A fixed taxonomy of four weaknesses is enough to demonstrate the idea | Add one label only if the gold set shows a frequent miss |
| A4 | At least one outside person can provide human labels | Team labels in pairs and states the limitation |
| A5 | Venue internet is adequate | Use the seeded fallback session |
| A6 | The team can use AI coding tools for scaffolding | Reduce UI polish; keep backend and prompts hand-reviewed |
| A7 | The judges value a working loop over feature breadth | Demo still focuses on one student story |
| A8 | Users will accept that feedback comes from AI if the evidence is shown | Contest button and visible quotes mitigate |

## 7. Constraints

- **Time:** 24 hours, including testing, deployment and demo preparation.
- **People:** Five team members with the roles listed in the Charter.
- **Budget:** API spend cap to be set at Hour 0; no paid infrastructure beyond free or hackathon tiers \[Guessing, confirm\].
- **Technology:** React, Tailwind CSS, Supabase (PostgreSQL, Auth, Edge Functions), an LLM API with structured output, Recharts, Vercel.
- **Data:** Real student text is sensitive; no real names or personal data in the demo.
- **Compliance:** Users must be told their text is stored and processed by an AI provider.

## 8. Scope-change rules

1. Any new idea goes into a "Parking Lot" list owned by P1. Nobody starts building from the parking lot.
2. A change is accepted only if the owner approves **and** names what is removed.
3. After Hour 12, no new features. Only integration, bug fixes and demo preparation.
4. After Hour 20, only bug fixes and demo rehearsal.

## 9. Cut order if time runs short

Cut from the bottom of this list first. Never cut F1–F6.

1. Weekly emails, n8n, anything on the parking lot
2. Progress chart (F8): replace with a simple table
3. Validation page (F9): keep the spreadsheet of results and show it in the pitch instead
4. Contest button (F7): keep as a stored flag only
5. Third exercise type
6. Third argument slot (allow only two)

The validation work itself (the labelled gold set and agreement number) is **not** cut even if the page is, because it is the defence against the strongest criticism of the project.

## 10. Parking lot (ideas not in this build)

- Intellectual humility training
- Voice-based debate
- Coach dashboard for teams
- Adaptive difficulty
- Per-format rubrics
- Pilot study with a comparison group
