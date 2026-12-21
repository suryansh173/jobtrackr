export const STATUSES = ["wishlist", "applied", "interview", "offer", "rejected"] as const;
export type Status = (typeof STATUSES)[number];

export interface Application {
  id: number;
  company: string;
  title: string;
  status: Status;
  jobDescription: string;
  notes: string;
  matchScore: number | null;
  createdAt: string;
}

export type AppInput = Omit<Application, "id" | "matchScore" | "createdAt">;

export interface MatchResult {
  score: number;
  coverage: number;
  similarity: number;
  matched: string[];
  missing: string[];
}
