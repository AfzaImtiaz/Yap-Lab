import type { CuratedMotion, GoldSetItem } from '../types/thinklab.ts';

export const CURATED_MOTIONS: CuratedMotion[] = [
  {
    id: 'motion-attendance',
    text: 'This House would make university lecture attendance compulsory',
    role: 'training',
    category: 'Education Policy',
    source: 'YapLab Core',
  },
  {
    id: 'motion-social-media',
    text: 'This House believes social media platforms cause more academic harm than benefit',
    role: 'training',
    category: 'Technology & Society',
    source: 'YapLab Core',
  },
  {
    id: 'motion-internships',
    text: 'This House would ban unpaid internships across all industries',
    role: 'training',
    category: 'Labor & Economics',
    source: 'YapLab Core',
  },
  {
    id: 'motion-admissions',
    text: 'This House would replace standardized university entrance exams with holistic admissions',
    role: 'retest',
    category: 'Education Policy',
    source: 'YapLab Retest Bank',
  },
  {
    id: 'motion-watermarks',
    text: 'This House would require all AI-generated media to carry mandatory cryptographic watermarks',
    role: 'retest',
    category: 'Digital Governance',
    source: 'YapLab Retest Bank',
  },
  {
    id: 'motion-congestion',
    text: 'This House would implement congestion pricing in all major metropolitan centers',
    role: 'retest',
    category: 'Urban Policy',
    source: 'YapLab Retest Bank',
  },
];

export const ALI_SAMPLE_ARGUMENTS = [
  {
    id: 'arg-1',
    claim: 'Compulsory attendance makes university students dependent on lecturers.',
    explanation:
      'When attendance is mandatory, students just sit in class because they have to, which makes them lazy and hurts their independent study habits over the semester.',
    evidence:
      'Many first-year students already say they prefer watching recorded lectures at their own pace.',
  },
  {
    id: 'arg-2',
    claim: 'Attendance policies punish students who work part-time jobs.',
    explanation:
      'Students who work shifts to pay tuition miss morning lectures. Because attendance is tied to grades, their GPA drops even when they master the textbook material.',
    evidence: 'In surveys, working students report higher stress when strict attendance caps exist.',
  },
];

export const GOLD_SET_ITEMS: GoldSetItem[] = [
  {
    id: 'gs-01',
    motion: 'Compulsory university attendance',
    responseExcerpt:
      'Compulsory attendance makes students dependent and lazy, reducing overall academic maturity.',
    humanLabel: 'missing_warrant',
    baselineAiLabel: 'missing_warrant',
    labellerNote: 'States outcome without explaining why sitting in lectures prevents independent study.',
  },
  {
    id: 'gs-02',
    motion: 'Social media and academic performance',
    responseExcerpt:
      'Students who spend 4 hours a day on TikTok have lower GPAs, proving short-form video destroys memory.',
    humanLabel: 'correlation_as_causation',
    baselineAiLabel: 'correlation_as_causation',
    labellerNote: 'Confuses usage correlation with direct cognitive causation; ignores reverse causality.',
  },
  {
    id: 'gs-03',
    motion: 'Banning unpaid internships',
    responseExcerpt:
      'Every company exploits unpaid interns for free coffee runs and never teaches them anything useful.',
    humanLabel: 'unsupported_claim',
    baselineAiLabel: 'unsupported_claim',
    labellerNote: 'Universal generalization without evidence or institutional incentive mechanism.',
  },
  {
    id: 'gs-04',
    motion: 'Compulsory university attendance',
    responseExcerpt:
      'Question asked about working students; student replied: Lectures are boring anyway so nobody listens.',
    humanLabel: 'rebuttal_misdirected',
    baselineAiLabel: 'rebuttal_misdirected',
    labellerNote: 'Evades the scheduling-conflict challenge instead of addressing grade penalties.',
  },
  {
    id: 'gs-05',
    motion: 'Congestion pricing in cities',
    responseExcerpt:
      'Charging drivers $15 at peak hours shifts discretionary trips to off-peak transit, cutting gridlock because buses move faster on clearer lanes.',
    humanLabel: 'no_clear_weakness',
    baselineAiLabel: 'no_clear_weakness',
    labellerNote: 'Clear step-by-step price signal -> mode shift -> bus speed mechanism.',
  },
  {
    id: 'gs-06',
    motion: 'Holistic university admissions',
    responseExcerpt:
      'Holistic admissions are fairer because standardized tests only measure wealth.',
    humanLabel: 'missing_warrant',
    baselineAiLabel: 'unsupported_claim',
    labellerNote: 'Borderline between missing mechanism and sweeping unsupported claim.',
  },
  {
    id: 'gs-07',
    motion: 'Mandatory AI watermarking',
    responseExcerpt:
      'Countries with strict media laws have less election interference, so watermarking will stop disinformation.',
    humanLabel: 'correlation_as_causation',
    baselineAiLabel: 'correlation_as_causation',
    labellerNote: 'Equates regulatory regime correlation with specific technical watermark efficacy.',
  },
  {
    id: 'gs-08',
    motion: 'Banning unpaid internships',
    responseExcerpt:
      'When firms must pay minimum wage, small nonprofits cut intern seats because their grant budgets are fixed, shrinking entry-level access.',
    humanLabel: 'no_clear_weakness',
    baselineAiLabel: 'no_clear_weakness',
    labellerNote: 'Explicit budget constraint mechanism linking wage floor to seat reduction.',
  },
  {
    id: 'gs-09',
    motion: 'Social media and academic performance',
    responseExcerpt:
      'Challenge asked how notifications impair deep reading; student answered: Older professors always complain about new technology.',
    humanLabel: 'rebuttal_misdirected',
    baselineAiLabel: 'rebuttal_misdirected',
    labellerNote: 'Dismisses source motive instead of answering the cognitive interruption mechanism.',
  },
  {
    id: 'gs-10',
    motion: 'Compulsory university attendance',
    responseExcerpt:
      'Peer discussion in seminar rooms forces students to articulate half-formed ideas aloud, which exposes gaps they miss when reading alone.',
    humanLabel: 'no_clear_weakness',
    baselineAiLabel: 'no_clear_weakness',
    labellerNote: 'Concrete pedagogical mechanism connecting presence to active recall.',
  },
  {
    id: 'gs-11',
    motion: 'Congestion pricing in cities',
    responseExcerpt:
      'London saw retail footfall drop in 2020 after expanding road charges, proving congestion fees kill downtown shops.',
    humanLabel: 'correlation_as_causation',
    baselineAiLabel: 'correlation_as_causation',
    labellerNote: 'Ignores 2020 pandemic confounding factor.',
  },
  {
    id: 'gs-12',
    motion: 'Holistic university admissions',
    responseExcerpt:
      'Essays and recommendation letters are subjective, which favors applicants with private counselors who polish narratives.',
    humanLabel: 'no_clear_weakness',
    baselineAiLabel: 'missing_warrant',
    labellerNote: 'Human judged mechanism clear enough; baseline AI flagged missing link on counselor access.',
  },
  {
    id: 'gs-13',
    motion: 'Mandatory AI watermarking',
    responseExcerpt:
      'Watermarks will definitely be broken in five minutes by anyone online, so the policy is useless.',
    humanLabel: 'unsupported_claim',
    baselineAiLabel: 'unsupported_claim',
    labellerNote: 'Asserts trivial circumvention without explaining why average users or platforms would strip metadata.',
  },
  {
    id: 'gs-14',
    motion: 'Banning unpaid internships',
    responseExcerpt:
      'Paying interns guarantees higher workplace productivity across the entire economy.',
    humanLabel: 'missing_warrant',
    baselineAiLabel: 'missing_warrant',
    labellerNote: 'Jumps from intern pay to macro productivity without an intermediary link.',
  },
  {
    id: 'gs-15',
    motion: 'Social media and academic performance',
    responseExcerpt:
      'Algorithmic feeds optimize for intermittent variable rewards, pulling students back every 10 minutes and resetting working-memory consolidation.',
    humanLabel: 'no_clear_weakness',
    baselineAiLabel: 'no_clear_weakness',
    labellerNote: 'Strong causal mechanism.',
  },
  {
    id: 'gs-16',
    motion: 'Congestion pricing in cities',
    responseExcerpt:
      'Challenge asked about low-income night-shift workers; student answered: Nobody likes paying tolls, taxes are always unpopular.',
    humanLabel: 'rebuttal_misdirected',
    baselineAiLabel: 'rebuttal_misdirected',
    labellerNote: 'Fails to engage with regressive distributional impact.',
  },
  {
    id: 'gs-17',
    motion: 'Compulsory university attendance',
    responseExcerpt:
      'Universities with mandatory attendance have higher graduation rates, so forcing students into seats makes them graduate.',
    humanLabel: 'correlation_as_causation',
    baselineAiLabel: 'correlation_as_causation',
    labellerNote: 'Selection bias: structured programs with attendance policies also offer advising/support.',
  },
  {
    id: 'gs-18',
    motion: 'Mandatory AI watermarking',
    responseExcerpt:
      'Public trust in journalism has collapsed completely since 2023 solely because of unlabelled AI images.',
    humanLabel: 'unsupported_claim',
    baselineAiLabel: 'correlation_as_causation',
    labellerNote: 'Human labelled unsupported single-cause claim; AI labelled correlation as causation.',
  },
  {
    id: 'gs-19',
    motion: 'Holistic university admissions',
    responseExcerpt:
      'When admissions officers weigh extracurricular leadership alongside grades, rural applicants without AP classes can demonstrate initiative through community work.',
    humanLabel: 'no_clear_weakness',
    baselineAiLabel: 'no_clear_weakness',
    labellerNote: 'Clear comparative mechanism for rural access.',
  },
  {
    id: 'gs-20',
    motion: 'Banning unpaid internships',
    responseExcerpt:
      'Challenge asked whether small charities would close intern tracks; student answered: Large tech companies make billions and can easily afford wages.',
    humanLabel: 'rebuttal_misdirected',
    baselineAiLabel: 'rebuttal_misdirected',
    labellerNote: 'Rebuts big tech capacity instead of the small-charity constraint asked.',
  },
];
