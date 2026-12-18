import { http } from './client';
import type {
  Application,
  ApplicationStatus,
  Candidate,
  CandidateInput,
  Category,
  Interview,
  InterviewInput,
  Job,
  JobInput,
  Notification,
} from './types';

// Every business call goes through the API Gateway (/api/** is proxied to :8080).

export const candidatesApi = {
  list: () => http.get<Candidate[]>('/api/candidates'),
  create: (input: CandidateInput) => http.post<Candidate>('/api/candidates', input),
  update: (id: number, input: CandidateInput) => http.put<Candidate>(`/api/candidates/${id}`, input),
  remove: (id: number) => http.del(`/api/candidates/${id}`),
  /** Signed-in candidate's own profile (404 until they create it). */
  me: () => http.get<Candidate>('/api/candidates/me'),
  saveMe: (input: CandidateInput) => http.put<Candidate>('/api/candidates/me', input),
};

export const categoriesApi = {
  list: () => http.get<Category[]>('/api/categories'),
  create: (name: string, description: string) => http.post<Category>('/api/categories', { name, description }),
  remove: (id: number) => http.del(`/api/categories/${id}`),
};

export const jobsApi = {
  list: () => http.get<Job[]>('/api/jobs'),
  create: (input: JobInput) => http.post<Job>('/api/jobs', input),
  update: (id: number, input: JobInput) => http.put<Job>(`/api/jobs/${id}`, input),
  setAvailability: (id: number, available: boolean) =>
    http.patch<Job>(`/api/jobs/${id}/availability?available=${available}`),
  remove: (id: number) => http.del(`/api/jobs/${id}`),
};

export const applicationsApi = {
  list: () => http.get<Application[]>('/api/applications?size=500&sort=id'),
  create: (candidateId: number, jobId: number, motivation: string) =>
    http.post<Application>('/api/applications', { candidateId, jobId, motivation }),
  changeStatus: (id: number, status: ApplicationStatus) =>
    http.patch<Application>(`/api/applications/${id}`, { status }),
  remove: (id: number) => http.del(`/api/applications/${id}`),
  /** Signed-in candidate's own applications. */
  mine: () => http.get<Application[]>('/api/applications/me'),
  applyAsMe: (jobId: number, motivation: string) => http.post<Application>('/api/applications/me', { jobId, motivation }),
  withdrawMine: (id: number) => http.patch<Application>(`/api/applications/me/${id}/withdraw`),
};

export const interviewsApi = {
  list: () => http.get<Interview[]>('/api/interviews?size=100'),
  schedule: (input: InterviewInput) => http.post<Interview>('/api/interviews', input),
  cancel: (id: string, reason: string) =>
    http.patch<Interview>(`/api/interviews/${id}/status`, { status: 'CANCELLED', reason }),
};

export const notificationsApi = {
  list: (limit = 100) =>
    http.get<{ count: number; notifications: Notification[] }>(`/api/notifications?limit=${limit}`),
  sendTest: (toEmail: string) =>
    http.post<Record<string, unknown>>('/api/notifications/test', { to_email: toEmail }),
};
