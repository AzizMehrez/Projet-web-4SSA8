import type { Application, ApplicationStatus } from '../api/types';

export interface StatusMeta {
  label: string;
  /** CSS custom property holding the status colour. */
  tone: string;
  /** Final decisions get a rubber stamp on their card. */
  stamp?: string;
}

export const STATUS_META: Record<ApplicationStatus, StatusMeta> = {
  SUBMITTED: { label: 'Submitted', tone: 'var(--st-new)' },
  UNDER_REVIEW: { label: 'In review', tone: 'var(--st-review)' },
  SHORTLISTED: { label: 'Shortlisted', tone: 'var(--st-short)' },
  INTERVIEW: { label: 'Interview', tone: 'var(--st-interview)' },
  ACCEPTED: { label: 'Hired', tone: 'var(--st-hired)', stamp: 'Hired' },
  REJECTED: { label: 'Rejected', tone: 'var(--st-rejected)', stamp: 'Rejected' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'var(--st-withdrawn)', stamp: 'Withdrawn' },
};

export interface PipelineColumn {
  id: string;
  title: string;
  hint: string;
  /** Status given to a card dropped on this column. */
  dropStatus: ApplicationStatus;
  statuses: ApplicationStatus[];
}

/** Board columns, left to right, in hiring order. Withdrawn candidates sit with rejections. */
export const PIPELINE_COLUMNS: PipelineColumn[] = [
  { id: 'new', title: 'Submitted', hint: 'New applications', dropStatus: 'SUBMITTED', statuses: ['SUBMITTED'] },
  { id: 'review', title: 'In review', hint: 'CV being read', dropStatus: 'UNDER_REVIEW', statuses: ['UNDER_REVIEW'] },
  { id: 'short', title: 'Shortlisted', hint: 'Worth a conversation', dropStatus: 'SHORTLISTED', statuses: ['SHORTLISTED'] },
  { id: 'interview', title: 'Interview', hint: 'Meeting planned', dropStatus: 'INTERVIEW', statuses: ['INTERVIEW'] },
  { id: 'hired', title: 'Hired', hint: 'Offer accepted', dropStatus: 'ACCEPTED', statuses: ['ACCEPTED'] },
  { id: 'closed', title: 'Not retained', hint: 'Rejected or withdrawn', dropStatus: 'REJECTED', statuses: ['REJECTED', 'WITHDRAWN'] },
];

export function groupByColumn(applications: Application[]): Record<string, Application[]> {
  const groups: Record<string, Application[]> = Object.fromEntries(PIPELINE_COLUMNS.map((c) => [c.id, []]));
  for (const application of applications) {
    const column = PIPELINE_COLUMNS.find((c) => c.statuses.includes(application.status));
    if (column) groups[column.id].push(application);
  }
  for (const list of Object.values(groups)) {
    list.sort((a, b) => b.applicationDate.localeCompare(a.applicationDate) || b.id - a.id);
  }
  return groups;
}

/** Applications that can still move forward (used for interview scheduling). */
export function isActive(status: ApplicationStatus): boolean {
  return !['ACCEPTED', 'REJECTED', 'WITHDRAWN'].includes(status);
}
