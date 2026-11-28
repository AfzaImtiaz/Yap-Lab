import type { SkillKey } from '../types/thinklab.ts';

export type RoadmapResourceKind = 'article' | 'video' | 'tool';

export type InAppToolId = 'warrant_builder' | 'confounder_tester' | 'prep_timer';

export interface RoadmapResource {
  id: string;
  kind: RoadmapResourceKind;
  skill: SkillKey;
  title: string;
  source: string;
  meta: string;
  summary: string;
  url?: string;
  inAppToolId?: InAppToolId;
  actionLabel: string;
}

export interface CoachingTip {
  id: string;
  skill: SkillKey;
  headline: string;
  body: string;
  quickCheck: string;
  toolId?: InAppToolId;
}

export const ROADMAP_RESOURCES: RoadmapResource[] = [
  // --- ARTICLES ---
  {
    id: 'art-toulmin-warrant',
    kind: 'article',
    skill: 'reasoning',
    title: 'The Toulmin Model: Claims, Grounds & Warrants',
    source: 'Purdue OWL',
    meta: '6 min read · Argument Structure',
    summary:
      'Breaks down why a claim plus a fact still fails without an explicit warrant bridging why the evidence proves the claim.',
    url: 'https://owl.purdue.edu/owl/general_writing/academic_writing/historical_perspectives_on_argumentation/toulmin_argument.html',
    actionLabel: 'Read article',
  },
  {
    id: 'art-informal-logic',
    kind: 'article',
    skill: 'reasoning',
    title: 'Informal Logic & Hidden Premises in Public Debate',
    source: 'Stanford Encyclopedia of Philosophy',
    meta: '10 min read · Deep Dive',
    summary:
      'Explains how unstated assumptions create logical leaps and how to reconstruct missing steps in everyday arguments.',
    url: 'https://plato.stanford.edu/entries/logic-informal/',
    actionLabel: 'Read article',
  },
  {
    id: 'art-spurious-correlations',
    kind: 'article',
    skill: 'causal_reasoning',
    title: 'Spurious Correlations & Confounding Variables',
    source: 'Spurious Correlations',
    meta: '4 min interactive read · Visual Proof',
    summary:
      'Striking real-world examples showing why two trends moving together rarely establishes a direct causal link.',
    url: 'https://www.tylervigen.com/spurious-correlations',
    actionLabel: 'Explore examples',
  },
  {
    id: 'art-sep-fallacies',
    kind: 'article',
    skill: 'causal_reasoning',
    title: 'Reasoning Errors: Post Hoc & Causal Fallacies',
    source: 'Stanford Encyclopedia of Philosophy',
    meta: '9 min read · Reference',
    summary:
      'Catalogues false-cause reasoning patterns and teaches how to test whether an alternative third variable drives both trends.',
    url: 'https://plato.stanford.edu/entries/fallacies/',
    actionLabel: 'Read article',
  },
  {
    id: 'art-establishing-args',
    kind: 'article',
    skill: 'evidence',
    title: 'Organizing & Grounding Arguments with Evidence',
    source: 'Purdue OWL',
    meta: '5 min read · Evidence Strategy',
    summary:
      'Shows how to pair specific empirical data, institutional incentives, or concrete mechanisms with every assertion.',
    url: 'https://owl.purdue.edu/owl/general_writing/academic_writing/establishing_arguments/index.html',
    actionLabel: 'Read article',
  },
  {
    id: 'art-graham-disagree',
    kind: 'article',
    skill: 'rebuttal',
    title: "How to Disagree: Graham's Hierarchy of Disagreement",
    source: 'Paul Graham Essays',
    meta: '5 min read · Classic Essay',
    summary:
      'Contrasts weak tone-policing or wording nitpicks (DH3–DH4) with refuting the opponent’s central strongest claim (DH6).',
    url: 'https://paulgraham.com/disagree.html',
    actionLabel: 'Read essay',
  },

  // --- YOUTUBE VIDEOS ---
  {
    id: 'vid-crashcourse-logic',
    kind: 'video',
    skill: 'reasoning',
    title: 'How to Argue: Induction, Deduction & Valid Links',
    source: 'CrashCourse Philosophy (YouTube)',
    meta: 'Video Series · Foundation',
    summary:
      'Clear 10-minute visual breakdowns of premises, validity, and how to stop asserting conclusions without intermediate steps.',
    url: 'https://www.youtube.com/playlist?list=PL8dPuuaLjXtNgK6MZucdYldNkMybYIHKR',
    actionLabel: 'Watch on YouTube',
  },
  {
    id: 'vid-wudc-warrants',
    kind: 'video',
    skill: 'reasoning',
    title: 'WUDC Workshops: Building Mechanized Warrants',
    source: 'YouTube Debate Workshops',
    meta: 'Workshop Search · University Level',
    summary:
      'Competitive university workshops on turning one-line intuitions into multi-step actor-incentive mechanisms.',
    url: 'https://www.youtube.com/results?search_query=WUDC+British+Parliamentary+debate+warrant+analysis+workshop',
    actionLabel: 'Watch on YouTube',
  },
  {
    id: 'vid-causal-inference',
    kind: 'video',
    skill: 'causal_reasoning',
    title: 'Correlation vs. Causation in Policy Debates',
    source: 'YouTube Educational Clips',
    meta: 'Video Drills · Causal Testing',
    summary:
      'Short visual guides on confounders, reverse causality, and counterfactual baselines when arguing real-world policies.',
    url: 'https://www.youtube.com/results?search_query=correlation+vs+causation+confounding+variables+explained',
    actionLabel: 'Watch on YouTube',
  },
  {
    id: 'vid-impact-weighing',
    kind: 'video',
    skill: 'evidence',
    title: 'Debate Impact Calculus & Evidence Weighing',
    source: 'YouTube Debate Coaching',
    meta: 'Workshop Clips · Comparative Proof',
    summary:
      'Teaches how to back claims with concrete comparative metrics (scale, probability, reversibility) instead of broad generalizations.',
    url: 'https://www.youtube.com/results?search_query=debate+impact+calculus+weighing+evidence+workshop',
    actionLabel: 'Watch on YouTube',
  },
  {
    id: 'vid-oxford-rebuttal',
    kind: 'video',
    skill: 'rebuttal',
    title: 'Oxford Union: Live Rebuttal & Clash Targeting',
    source: 'Oxford Union (YouTube)',
    meta: 'Live Speeches · Channel',
    summary:
      'Observe top university speakers steelmanning the strongest version of an opponent’s point before dismantling its core mechanism.',
    url: 'https://www.youtube.com/@OxfordUnion/videos',
    actionLabel: 'Watch on YouTube',
  },

  // --- ASSISTING TOOLS (In-App + External) ---
  {
    id: 'tool-warrant-builder',
    kind: 'tool',
    skill: 'reasoning',
    title: 'Warrant Bridge Builder (Interactive Lab)',
    source: 'Built-in YapLab Tool',
    meta: 'Interactive Tool · In-App',
    summary:
      'Draft your Claim, test a 2-step "Because → Therefore" mechanism, check structural completeness, and send straight to Debate Lab.',
    inAppToolId: 'warrant_builder',
    actionLabel: 'Open tool',
  },
  {
    id: 'tool-confounder-tester',
    kind: 'tool',
    skill: 'causal_reasoning',
    title: 'Confounder & Counterfactual Stress-Tester',
    source: 'Built-in YapLab Tool',
    meta: 'Interactive Tool · In-App',
    summary:
      'Stress-test any causal claim against reverse causation, hidden third factors, and selection bias before entering a round.',
    inAppToolId: 'confounder_tester',
    actionLabel: 'Open tool',
  },
  {
    id: 'tool-prep-timer',
    kind: 'tool',
    skill: 'rebuttal',
    title: 'Tournament Prep & Rebuttal Countdown Timer',
    source: 'Built-in YapLab Tool',
    meta: 'Interactive Timer · 2m / 5m / 7m / 15m',
    summary:
      'Practice generating sharp claims and targeted rebuttals under real BP prep-time or impromptu drill clocks.',
    inAppToolId: 'prep_timer',
    actionLabel: 'Open timer',
  },
  {
    id: 'tool-debatedata-archive',
    kind: 'tool',
    skill: 'rebuttal',
    title: 'DebateData.io Motion & Infoslide Bank',
    source: 'DebateData.io (1981–2026)',
    meta: 'External Tool · 38,000+ Motions',
    summary:
      'Search historical Worlds, Euros, and university tournament motions with official infoslides for targeted rebuttal drills.',
    url: 'https://debatedata.io/?dateFrom=1981&dateTo=2026',
    actionLabel: 'Open DebateData',
  },
  {
    id: 'tool-kialo-edu',
    kind: 'tool',
    skill: 'evidence',
    title: 'Kialo Edu — Visual Pro/Con Argument Mapper',
    source: 'Kialo Edu',
    meta: 'External Tool · Argument Trees',
    summary:
      'Map branches of your case visually to spot any leaf claims that lack supporting sub-arguments or empirical backing.',
    url: 'https://www.kialo-edu.com/',
    actionLabel: 'Open Kialo Edu',
  },
  {
    id: 'tool-owid-data',
    kind: 'tool',
    skill: 'evidence',
    title: 'Our World in Data — Empirical Chart Explorer',
    source: 'Our World in Data',
    meta: 'External Tool · Global Datasets',
    summary:
      'Find real longitudinal charts across education, labor, climate, and public health to replace vague anecdotes.',
    url: 'https://ourworldindata.org/',
    actionLabel: 'Explore data',
  },
];

export const COACHING_TIPS: CoachingTip[] = [
  {
    id: 'tip-because-twice',
    skill: 'reasoning',
    headline: 'Ask "Why?" Twice Before Submitting',
    body: 'Most missing warrants happen when you state a consequence ("students become lazy") without explaining the actor’s incentive. Add "because" twice to expose the mechanism.',
    quickCheck: 'Check: Policy → Actor Incentive → Behavioral Shift → Impact.',
    toolId: 'warrant_builder',
  },
  {
    id: 'tip-reverse-causation',
    skill: 'causal_reasoning',
    headline: 'Flip the Arrow to Catch Reverse Causation',
    body: 'Before claiming X causes Y, ask: could Y be causing X, or could a third factor like income or culture be driving both simultaneously?',
    quickCheck: 'Test your claim in the Confounder Stress-Tester before debating.',
    toolId: 'confounder_tester',
  },
  {
    id: 'tip-steelman-first',
    skill: 'rebuttal',
    headline: 'Attack the Strongest Version, Not a Phrasing Slip',
    body: 'Rebuttals fail when they mock an opponent’s word choice instead of refuting their core logic. Name their best premise, then show why it fails even on their best day.',
    quickCheck: 'Start your answer with: "Even if X is true, it does not lead to Y because…"',
    toolId: 'prep_timer',
  },
  {
    id: 'tip-replace-many',
    skill: 'evidence',
    headline: 'Swap "Many People" for a Specific Mechanism or Metric',
    body: 'Phrases like "everyone knows" or "many studies show" signal an unsupported claim. Anchor your point to one concrete real-world example or measurable trend.',
    quickCheck: 'Ask: What observable evidence would look different if my claim were false?',
  },
  {
    id: 'tip-comparative-world',
    skill: 'reasoning',
    headline: 'Compare Against the Counterfactual World',
    body: 'Debate never asks whether a policy has zero flaws—only whether it is better than the status quo. Always explain what happens if we do nothing.',
    quickCheck: 'Compare Proposition world vs. Opposition counterfactual directly.',
    toolId: 'warrant_builder',
  },
  {
    id: 'tip-two-minute-drill',
    skill: 'rebuttal',
    headline: 'Run a 2-Minute Impromptu Clash Sprint',
    body: 'Set a 2-minute countdown, pick one random motion from DebateData, and write a single 3-sentence defense against the toughest counter-question you can imagine.',
    quickCheck: 'Short timed sprints build faster warrant recall than passive reading.',
    toolId: 'prep_timer',
  },
  {
    id: 'tip-baseline-rates',
    skill: 'causal_reasoning',
    headline: 'Watch Out for Selection Bias in Examples',
    body: 'If you cite voluntary participants (like honors students or early adopters), remember they already differ from the wider population affected by a mandatory rule.',
    quickCheck: 'Ask: Who selects into this group, and would mandatory rules work identically?',
    toolId: 'confounder_tester',
  },
  {
    id: 'tip-impact-bridge',
    skill: 'evidence',
    headline: 'Show Why the Harm Actually Matters',
    body: 'Even a true mechanism feels minor without impact framing. Explain who is affected, how severe the harm is, and whether it is irreversible.',
    quickCheck: 'Pair every factual claim with Scope + Severity.',
  },
];

export function getResourcesForMilestone(
  skill: SkillKey,
  resourceIds?: string[]
): RoadmapResource[] {
  const byId = new Map(ROADMAP_RESOURCES.map((r) => [r.id, r]));
  const picked: RoadmapResource[] = [];

  if (Array.isArray(resourceIds)) {
    for (const id of resourceIds) {
      const found = byId.get(id);
      if (found && !picked.some((p) => p.id === found.id)) {
        picked.push(found);
      }
    }
  }

  // Ensure every milestone always surfaces at least 1 article, 1 video, and 1 tool
  const kinds: RoadmapResourceKind[] = ['article', 'video', 'tool'];
  for (const kind of kinds) {
    if (!picked.some((p) => p.kind === kind)) {
      const skillMatch = ROADMAP_RESOURCES.find(
        (r) => r.kind === kind && r.skill === skill && !picked.some((p) => p.id === r.id)
      );
      const anyMatch = ROADMAP_RESOURCES.find(
        (r) => r.kind === kind && !picked.some((p) => p.id === r.id)
      );
      const fallback = skillMatch || anyMatch;
      if (fallback) picked.push(fallback);
    }
  }

  return picked;
}
