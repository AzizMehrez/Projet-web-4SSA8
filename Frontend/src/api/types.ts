// Shapes returned by the microservices (through the API Gateway).

export interface Address {
  id: number;
  street: string;
  houseNumber: string;
  zipCode: string;
  candidateId: number | null;
}

export interface Candidate {
  id: number;
  firstname: string;
  lastname: string;
  email: string;
  address: Address | null;
}

export interface CandidateInput {
  firstname: string;
  lastname: string;
  email: string;
  address?: { street: string; houseNumber: string; zipCode: string } | null;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
}

export interface Job {
  id: number;
  name: string;
  description: string | null;
  available: boolean;
  date: string; // ISO date (yyyy-mm-dd)
  category: Category;
}

export interface JobInput {
  name: string;
  description: string;
  available: boolean;
  date: string;
  categoryId: number;
}

export const APPLICATION_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface Application {
  id: number;
  candidateId: number;
  jobId: number;
  applicationDate: string;
  motivation: string | null;
  status: ApplicationStatus;
}

export interface Interview {
  id: string;
  applicationId: string;
  meetingUrl: string | null;
  notes: string | null;
  slot: { start: string; end: string };
  status: 'SCHEDULED' | 'CANCELLED';
}

export interface InterviewInput {
  applicationId: number;
  slot: { start: string; end: string };
  meetingUrl?: string;
  notes?: string;
}

export interface Notification {
  id: number;
  event_id: string;
  channel: string;
  recipient: string;
  subject: string;
  status: string;
  sent_at: string;
  error_message: string | null;
  template_name: string;
  payload: Record<string, unknown>;
}
