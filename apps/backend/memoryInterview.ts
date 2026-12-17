export interface InterviewContext {
  candidateName: string;
  role: string;
  experience: "Fresher" | "Experienced";
  stage: string;
  previousAnswer: string;
  history: string[];
  resumeText: string;
  github: string;
  askedQuestions: string[];
  pastQuestions: string[];
  weakAreas: string[];
}
