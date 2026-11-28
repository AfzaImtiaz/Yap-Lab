# ThinkLab — Software Architecture Document (SAD)

*Hackathon MVP · Version 1.0 · 27 November 2026 · Owners: P4 (backend & data), P5 (AI pipeline), P2 (frontend)*

## 1. Purpose and design principles

This document fixes the technical decisions so five people do not build incompatible parts. Four principles drive every choice:

1. **Simple beats clever.** One LLM, four separate prompts, one database. No multi-agent system.
2. **Contracts first.** The JSON shapes between frontend, backend and AI are frozen at Hour 3. Changing them later costs the whole team.
3. **The AI is untrusted input.** Every model output is schema-validated and its quotes are verified before anything is shown or stored as an assessment.
4. **Preserve history.** Assessments are append-only. Profiles are derived from history and can be recomputed.

## 2. System architecture

```
+---------------------+        HTTPS         +--------------------------------+
|  Browser (React)    | -------------------> |  Supabase                      |
|  Vite + Tailwind    |                      |                                |
|  Recharts           | <------------------- |  Auth (email + password)       |
+---------------------+     JSON / JWT       |  PostgreSQL (RLS enabled)      |
        |                                    |  Edge Functions (Deno/TS)      |
        | deployed on Vercel                 |    - challenge                 |
        v                                    |    - diagnose                  |
   Static hosting                            |    - exercise-generate         |
                                             |    - exercise-check            |
                                             |    - profile-recompute         |
                                             +---------------+----------------+
                                                             |
                                                  server-side API key
                                                             |
                                                             v
                                                  +--------------------+
                                                  |  LLM provider API  |
                                                  |  (structured JSON) |
                                                  +--------------------+
```

**Data flow for one session:** the browser writes arguments to Postgres (RLS-protected) → calls the `challenge` function → function reads the session, calls the LLM, validates output, stores questions → browser stores answers → calls `diagnose` → function calls the LLM, verifies quotes, appends assessments, triggers `profile-recompute` → browser reads assessments and profile.

## 3. Technology choices

| Layer | Choice | Reason |
| --- | --- | --- |
| Frontend | React + Vite + Tailwind CSS | Fast to build; the team knows it; no server-rendering needed |
| Routing / state | React Router, TanStack Query | Simple caching and loading states for slow AI calls |
| Charts | Recharts | Easy line and bar charts |
| Backend | Supabase Edge Functions (TypeScript) | One platform for auth, DB and functions; keeps API keys off the browser |
| Database | Supabase PostgreSQL | Relational history, row-level security, JSONB for raw AI output |
| Auth | Supabase Auth, email + password | Built in; no custom auth code |
| AI | One LLM API with structured JSON output; model name held in an environment variable, chosen at Hour 0 | Avoids lock-in to a model name; a Claude Sonnet-class model is a reasonable default \[Likely\] |
| Validation | Zod (shared TypeScript schemas) | One schema used by frontend and edge functions |
| Hosting | Vercel (frontend), Supabase (backend) | Free tiers, one-click deploy |
| Version control | GitHub, trunk-based with short branches | Small team, short timeline |

**Rejected options:** a separate Node server (extra deployment for no benefit), a vector database (nothing here needs semantic retrieval), n8n (not needed for the core loop), and LangChain-style frameworks (hide the prompts we need to control).

## 4. Database design

PostgreSQL, snake\_case, UUID primary keys, `created_at` on every table. The original blueprint listed five tables; we add **exercises** (required to link training to a weakness), **motions** (so retest motions are controlled) and **gold\_set** (to store validation data), giving eight.

| Table | Key columns |
| --- | --- |
| `profiles` | `id` (= auth user id), `display_name` |
| `motions` | `id`, `text`, `role` (training / retest), `active` |
| `debate_sessions` | `id`, `user_id`, `motion_id`, `side` (proposition / opposition), `session_type` (training / retest), `status` |
| `responses` | `id`, `session_id`, `kind` (argument / challenge\_question / challenge\_answer), `parent_id`, `claim`, `explanation`, `evidence`, `text` |
| `assessments` | `id`, `session_id`, `user_id`, `skill`, `weakness_label`, `evidence_response_id`, `evidence_quote`, `explanation`, `severity`, `confidence`, `gap_type`, `recommended_exercise`, `prompt_version`, `model`, `raw_json` (JSONB), `is_disputed`, `dispute_reason` |
| `exercises` | `id`, `user_id`, `assessment_id`, `exercise_type`, `content_json`, `answer_text`, `feedback_json`, `outcome` |
| `skill_profiles` | `user_id`, `skill`, `weakness_label`, `status`, `observation_count`, `distinct_motions`, `last_assessed_at` |
| `gold_set` | `id`, `response_text`, `human_label`, `ai_label`, `labeller`, `agrees` |

**Rules**

- `assessments` is **append-only**: no UPDATE except setting `is_disputed` and `dispute_reason`. Corrections are new rows.
- `skill_profiles` is **derived**. It can be rebuilt from `assessments` at any time, so a bug in the status logic is fixable without data loss.
- Store `prompt_version` and `model` on every assessment so results are traceable to the prompt that produced them.

### Profile status logic (executed by `profile-recompute`)

For each user and `weakness_label`, using non-disputed assessments only:

| Condition | Status |
| --- | --- |
| 1 observation | suspected |
| 2 or more observations across 2 or more distinct motions | confirmed |
| A completed exercise followed by a later session with no finding for that skill | improving |
| Two consecutive later sessions with no finding | resolved |
| Fewer than 1 valid observation | not assessed |

The thresholds are product judgements, not validated measurements \[Certain\], and are shown to users as "suspected" or "confirmed by repeated observation", never as a precise score.

## 5. AI pipeline

Four tasks, each a separate function and a separate versioned prompt. Each takes defined inputs and returns JSON validated against a schema.

| Task | Function | Input | Output |
| --- | --- | --- | --- |
| 1. Challenge | `challenge` | Motion, side, arguments | One probing question per argument |
| 2. Diagnose | `diagnose` | Arguments, questions, answers | Up to two findings (JSON) or none |
| 3. Exercise | `exercise-generate` / `exercise-check` | Prioritised weakness, new topic | Exercise content; then feedback on the answer |
| 4. Progress | `profile-recompute` | Assessment history | Status per skill. **Computed by code, not by an LLM** |

**Design decision:** the original blueprint made progress evaluation an AI task. We compute it deterministically from stored assessments. An LLM comparing two essays can drift between runs; a status rule cannot. The model is used only where language judgement is needed.

### Evaluator output schema (frozen at Hour 3)

```json
{
  "findings": [
    {
      "skill": "reasoning",
      "weakness_label": "missing_warrant",
      "evidence_quote": "compulsory attendance makes students dependent",
      "explanation": "The claim names an effect but does not explain how attendance rules cause it.",
      "severity": "moderate",
      "confidence": "medium",
      "gap_type": "reasoning",
      "recommended_exercise": "warrant_identification"
    }
  ],
  "no_clear_weakness": false
}
```

Allowed `weakness_label` values in the MVP: `missing_warrant`, `correlation_as_causation`, `unsupported_claim`, `rebuttal_misdirected`. Anything else is rejected.

### Validation steps applied to every model response

1. Parse JSON; on failure, retry once with the parse error appended to the prompt.
2. Validate with Zod. Reject unknown labels, missing fields or more than two findings.
3. Check that each `evidence_quote` is a verbatim substring of the student's stored text (case and whitespace normalised). Drop findings that fail; retry once if all fail.
4. Store the raw model output in `raw_json` before any filtering, then store the filtered findings.
5. Run with low temperature. Prompt text must instruct the model to return `no_clear_weakness: true` rather than invent a weakness.

Verbatim-quote checking does not prove the *diagnosis* is right, only that it is anchored in the text \[Certain\]. Correctness is addressed by the gold set (section 9).

## 6. API design

Reads use the Supabase client directly under RLS. Anything that calls the LLM or writes derived data goes through an edge function. All functions require a valid JWT and verify that the session belongs to the caller.

| Function | Request | Response |
| --- | --- | --- |
| `POST /challenge` | `{ session_id }` | `{ questions: [{ response_id, text }] }` |
| `POST /diagnose` | `{ session_id }` | `{ assessments: [...], no_clear_weakness }` |
| `POST /exercise-generate` | `{ assessment_id }` | `{ exercise_id, exercise_type, content }` |
| `POST /exercise-check` | `{ exercise_id, answer }` | `{ feedback, outcome }` |
| `POST /contest` | `{ assessment_id, reason }` | `{ ok: true }` |
| `POST /profile-recompute` | `{}` (uses caller id) | `{ profile: [...] }` |

**Error envelope** for all functions: `{ error: { code, message, retryable } }`. The frontend shows `message` and a Retry button if `retryable` is true.

## 7. Authentication and authorization

- Supabase Auth with email and password. JWT sent on every request.
- Row-level security **enabled on every table**. Policies: users read and write only rows where `user_id = auth.uid()`; `motions` is readable by all authenticated users; `gold_set` is readable only by a team role.
- Edge functions use the caller's JWT for reads and the service role only where a derived write requires it (profile recompute), after verifying ownership.
- The LLM API key and service-role key exist only as Supabase secrets. They never appear in the Vite bundle or repository.
- Test: attempt to read another user's assessments with a valid JWT; it must return zero rows. This is a required pre-deploy check.

## 8. Hosting and infrastructure

| Item | Detail |
| --- | --- |
| Environments | `local` and `production`. A separate staging environment is not worth the time \[Likely\] |
| Frontend | Vercel, auto-deploy from `main` |
| Backend | One Supabase project; migrations kept as SQL files in the repo |
| Secrets | Supabase secrets plus Vercel environment variables for the public anon key |
| Seed data | SQL script creating motions, exercise templates and the Ali demo account |
| Backups | Export the seed and gold-set data to the repository before the demo |
| Fallback | A prerecorded and seeded session so the demo works if the AI provider or network fails |

## 9. Validation architecture (gold set)

- P5 and a second labeller each label 20 responses with the same label set, without seeing the AI output.
- Run the evaluator on the same items and store its labels in `gold_set`.
- Report overall agreement and the most common disagreements. Do not hide poor results; a low number with an honest explanation is stronger than an unexplained high one.
- Re-run after any prompt change and record the `prompt_version`.

## 10. Major technical decisions

| # | Decision | Alternatives considered | Reason |
| --- | --- | --- | --- |
| D1 | Supabase for DB, auth and functions | Firebase; custom Node + Postgres | One tool, SQL history, row-level security |
| D2 | Four prompts, one model | Multi-agent orchestration | Easier to debug and test in 24 hours |
| D3 | Progress status computed in code | LLM progress evaluator | Deterministic and auditable |
| D4 | Categorical confidence (low/medium/high) | Decimal 0–1 score | Model decimals are not calibrated probabilities \[Likely\] |
| D5 | Require verbatim evidence quotes | Free-text explanations only | Anchors feedback in the student's text and makes hallucinated findings detectable |
| D6 | Fixed motions and exercise types | Free-form user input | Quality control and comparable retests |
| D7 | Append-only assessments | Overwrite latest score | Needed to show development over time |
| D8 | Zod schemas shared by client and functions | Separate type definitions | Prevents contract drift |

## 11. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| LLM latency of 5–15 seconds per call \[Guessing\] | Loading states, small prompts, single call per task, seeded fallback |
| Malformed JSON | Validation plus one retry; raw output stored |
| Prompt injection from student text ("ignore your instructions") | Student text is delimited and described as data; output is schema-validated, so injected instructions cannot add fields or run actions |
| Cost overrun | Spend cap at the provider; cap input lengths (1,200 characters per argument) |
| Edge function cold starts | Warm functions before the demo |
| Integration problems late | Contract freeze at Hour 3; integration milestone at Hour 12 |
