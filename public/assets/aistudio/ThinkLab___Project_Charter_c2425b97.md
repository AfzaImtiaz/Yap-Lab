# ThinkLab — Project Charter

*Hackathon build · 5-person team · 24 hours · Version 1.0 · 27 November 2026*

## 1. Project name and description

**Name:** ThinkLab

**One-line description:** An AI coach that diagnoses how a student reasons across several debate exercises, assigns targeted practice for the specific weakness it finds, and retests the student on a new topic to see whether the skill transferred.

**What it is, concretely:** A web app where a student picks a debate motion and a side, submits arguments, answers AI challenges, receives a structured reasoning diagnosis, completes a short targeted exercise, and is retested on a different motion. Every assessment is stored, so the student's profile shows change over time.

**What it is not:** It is not an argument generator, a debate scorer, or a general-purpose chatbot. Its value is the loop of diagnose → train → retest, not the debate interface.

## 2. Problem statement

Students who debate regularly repeat the same reasoning mistakes: claims without an explained causal link (missing warrants), correlation treated as causation, unsupported assertions, unexamined assumptions, attacking an opponent's wording rather than their argument, and refusing to move when the evidence changes. Most AI debate tools respond to a single speech with a score or a stronger argument. They do not track which mistakes recur, and they do not check whether practice fixed anything \[Likely\].

The gap is therefore not argument generation. It is **longitudinal diagnosis**: noticing a pattern across sessions and training that specific pattern.

## 3. Why are we building this?

1. **Real learning gap.** Generic feedback ("strengthen your reasoning") is not actionable. Pattern-specific feedback with a follow-up exercise is.
2. **Differentiation.** Connecting an LLM to a debate screen is trivial and many teams will do it \[Likely\]. A stored assessment history with retesting is harder and demonstrable.
3. **Hackathon fit.** The core loop can be demonstrated end to end with one student story in a few minutes.
4. **Honest framing is itself a feature.** We will openly state that AI assessments are estimates validated against human labels, which most competing demos will not do.

## 4. Project objectives

| # | Objective | Measure | Target for hackathon |
| --- | --- | --- | --- |
| O1 | Working end-to-end loop | A tester completes debate → diagnosis → exercise → retest without developer help | 100% of 3 dry-run testers |
| O2 | Diagnosis is grounded | Every flagged weakness quotes the student's own text as evidence | 100% of assessments |
| O3 | Diagnosis is checked against humans | Team hand-labels a gold set; we report agreement between AI and human labels | 20 labelled responses, agreement reported honestly even if low |
| O4 | History is preserved | Assessments are append-only; profile shows at least two sessions | Demo account with 2+ sessions |
| O5 | Demo is reliable | Demo runs with live AI and has a pre-seeded fallback | Fallback tested before judging |

## 5. Target audience

**Primary (for the demo and first users):** University students who take part in debating societies or want to improve argumentation. Typical profile: 18–24, comfortable with web apps, wants specific feedback, has limited access to a coach.

**Secondary (later):** Debate coaches who want to see patterns across a team; students preparing for interviews, presentations or seminar discussion.

**Deliberate decision:** The MVP is built for competitive debaters because their output is structured (claims, warrants, impacts) and easier to assess. We position the broader audience as future work and do not build for it now.

## 6. Expected outcomes

**By the end of the hackathon**

- A deployed web app with the four-feature MVP (motion and argument submission, AI challenge, reasoning diagnosis, targeted exercise with stored progress).
- A pre-seeded student, "Ali", whose profile shows a before/after comparison.
- A one-page validation note: gold-set size, agreement rate, known failure cases.
- A 4-minute demo built around one student's journey.

**After the hackathon (not promised)**

- Pilot with 5–10 students. This can show how participants' rubric scores moved and whether they found feedback useful. It cannot show that ThinkLab *caused* improvement, because there is no control group \[Certain\]. We will word any claims accordingly.

## 7. Stakeholders and team members

| Role | Person | Responsibility |
| --- | --- | --- |
| Project owner / decision-maker | \[Name — decide at Hour 0\] | Final call on scope and trade-offs |
| Product & demo lead (P1) | \[Name\] | Docs, user journey, demo script, scope guard |
| Frontend lead (P2) | \[Name\] | React app, routing, state, integration with API |
| UI/UX & frontend (P3) | \[Name\] | Design system, screens, interaction states, dashboard charts |
| Backend & data (P4) | \[Name\] | Supabase schema, auth, row-level security, edge functions |
| AI & evaluation lead (P5) | \[Name\] | Prompts, JSON schemas, gold set, validation note |

**External stakeholders**

| Stakeholder | Interest |
| --- | --- |
| Hackathon judges | Clear problem, working demo, credible approach |
| Mentors | Technical and product feedback |
| Debating society coach (if reachable) | Independent human labels for the gold set; sanity check of rubric |
| Pilot students (post-hackathon) | Useful, understandable, fair feedback |

## 8. Project owner and decision rules

One person owns decisions. A five-person team without a named owner will lose hours to debate, which is ironic for this project.

- The owner settles any disagreement within five minutes.
- Any new feature request must name what it replaces. Nothing is added; things are swapped.
- The owner may cut a feature at Hour 16 and Hour 20 checkpoints without discussion.
- P5 has veto on any change to the evaluator JSON schema after it is frozen at Hour 3, because every other component depends on it.

## 9. What we will and will not claim

This section exists to protect credibility.

- We **will** say: "ThinkLab estimates reasoning skills using an AI rubric, validated on a small hand-labelled sample."
- We **will not** say: "ThinkLab improves critical thinking." Rising AI scores are not evidence of that \[Certain\]. They may reflect the evaluator rewarding a familiar pattern.
- Confidence is shown as **low / medium / high** with the quoted evidence, not as a decimal such as 0.87. A language model's self-reported decimal is not a calibrated probability \[Likely\].
- One observation produces a **suspected** weakness. A weakness becomes **confirmed** only after repeated observation across different motions.

## 10. High-level risks

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Evaluator gives inconsistent or wrong labels | High \[Likely\] | High | Low temperature, schema validation, required evidence quotes, gold-set check, human-readable explanation so student can contest |
| AI latency makes the demo drag | Medium \[Guessing\] | Medium | Loading states, shorter prompts, pre-seeded fallback session |
| Team builds interface and neglects diagnosis quality | High \[Likely\] | High | P5 starts at Hour 0 and has diagnosis working before UI polish |
| Scope creep (voice, multiplayer, extra modules) | High \[Likely\] | Medium | Scope Document, swap rule, owner veto |
| Integration failures late in the build | Medium | High | Freeze API contracts at Hour 3; integrate by Hour 12, not Hour 20 |
| API key or student text exposed | Low | High | Keys server-side only; row-level security; consent notice |

## 11. Definition of success for the hackathon

The build succeeds if a stranger can play through the full loop, the diagnosis quotes real text from their answer, and the team can state honestly how often the AI agreed with human labels. A polished interface over an unreliable evaluator counts as failure.

## 12. Items to confirm at Hour 0

- [ ] Name the project owner.
- [ ] Confirm the hackathon's judging criteria and demo length.
- [ ] Confirm the LLM provider, API key, rate limits and budget.
- [ ] Confirm who can give independent human labels (a coach, a senior debater).
- [ ] Agree the single demo story (Ali, missing warrants, causal argument).
