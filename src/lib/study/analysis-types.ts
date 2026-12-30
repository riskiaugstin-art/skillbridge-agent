
export type AnalyzedConceptPoint = {
  id: string;
  title: string;
  keyTakeaway: string;
};

export type GlossaryTermItem = {
  term: string;
  meaning: string;
};

export type TeachingSection = {
  title: string;
  simpleExplanation: string;
  deeperExplanation?: string;
  analogy?: string;
  sourcePages: number[];
};

export type StudyExample = {
  title: string;
  scenario: string;
  explanation: string;
  sourcePages: number[];
};

export type FormulaGuide = {
  title: string;
  formula: string;
  symbols: {
    symbol: string;
    meaning: string;
  }[];
  steps: string[];
  example?: string;
  sourcePages: number[];
};

export type VisualInsight = {
  pageNumber: number;
  visualType: string;
  title: string;
  explanation: string;
  observations: string[];
};

export type CommonMisconception = {
  misconception: string;
  correction: string;
};

export type KnowledgeCheck = {
  question: string;
  answer: string;
  explanation: string;
  sourcePages: number[];
};

export type StudyMaterialAnalysis = {
  id: string;
  moduleName: string;
  fileName: string;
  summary: string;
  concepts: AnalyzedConceptPoint[];
  glossary: GlossaryTermItem[];
  createdAt: string;

  // Kemampuan Teaching Intelligence
  teachingSections?: TeachingSection[];
  examples?: StudyExample[];
  formulaGuides?: FormulaGuide[];
  visualInsights?: VisualInsight[];
  commonMisconceptions?: CommonMisconception[];
  knowledgeChecks?: KnowledgeCheck[];
};
