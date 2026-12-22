export type ReadingHabit = 'skip' | 'skim' | 'thorough';
export type SpendingStyle = 'f2p' | 'light' | 'mid' | 'whale';
export type SeverityLevel = 'critical' | 'high' | 'medium' | 'suggestion';
export type ConfidenceLevel = 'high' | 'medium' | 'low';
export type EmotionState = 'engaged' | 'curious' | 'confused' | 'frustrated' | 'delighted' | 'bored';
export type CalibrationVerdict = 'aligned' | 'overestimated' | 'underestimated' | 'pending';

export interface PlayerPersona {
  id: string;
  ownerId?: string;
  isPreset?: boolean;
  name: string;
  archetype: string;
  summary: string;
  avatarUrl: string;
  ageGroup: string;
  playFrequency: string;
  skillLevel: number;
  patienceMinutes: number;
  frustrationSensitivity: number;
  readingHabit: ReadingHabit;
  spendingStyle: SpendingStyle;
  explorationDrive: number;
  socialReliance: number;
  coreHabits: string;
  painTriggers: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DimensionScores {
  onboarding: number;
  coreLoop: number;
  controlsFeedback: number;
  uiReadability: number;
  retentionDrive: number;
  monetizationFairness: number;
}

export interface TimelineNode {
  minute: number;
  stageLabel: string;
  action: string;
  innerThought: string;
  emotionState: EmotionState;
  flowScore: number;
  frustrationScore: number;
  spendingImpulse: number;
  frictionFlag: boolean;
}

export interface PersonaIssue {
  severity: SeverityLevel;
  title: string;
  evidence: string;
  suggestion: string;
}

export interface PersonaEvaluation {
  personaId: string;
  personaName: string;
  archetype: string;
  spendingStyle: SpendingStyle;
  readingHabit: ReadingHabit;
  skillLevel: number;
  patienceMinutes: number;
  overallScore: number;
  wouldContinuePlaying: boolean;
  predictedRetention: string;
  churnPointMinute: number;
  firstImpression: string;
  monetizationReaction: string;
  uiVisualObservation: string;
  dimensionScores: DimensionScores;
  timeline: TimelineNode[];
  issues: PersonaIssue[];
}

export interface ConsensusIssue {
  severity: SeverityLevel;
  title: string;
  affectedPersonas: string[];
  rootCause: string;
  actionItem: string;
  ownerRole: string;
}

export interface RecommendedAction {
  priority: 'P0' | 'P1' | 'P2';
  action: string;
  expectedImpact: string;
  verifyWithHumans: string;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface EvaluationReportData {
  executiveSummary: string;
  hasScreenshots: boolean;
  screenshotCount: number;
  dimensionScores: DimensionScores;
  confidenceNotes: string[];
  blindSpots: string[];
  strengths: string[];
  consensusIssues: ConsensusIssue[];
  recommendedActions: RecommendedAction[];
  personaEvaluations: PersonaEvaluation[];
  sources?: GroundedSource[];
}

export interface EvaluationReport {
  id: string;
  ownerId?: string;
  gameTitle: string;
  genre: string;
  platform: string;
  monetization: string;
  stage: string;
  scenarioDescription: string;
  overallScore: number;
  confidenceLevel: ConfidenceLevel;
  confidenceScore: number;
  personaCount: number;
  reportData: EvaluationReportData;
  createdAt: string;
  updatedAt?: string;
  savedToCloud?: boolean;
}

export interface CalibrationRecord {
  id: string;
  ownerId?: string;
  reportId: string;
  gameTitle: string;
  dimension: string;
  aiScore: number;
  humanScore: number;
  verdict: CalibrationVerdict;
  notes: string;
  createdAt: string;
}

export interface DebriefMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export type AppView = 'overview' | 'personas' | 'simulator' | 'reports' | 'calibration';
