import { describe, expect, it } from 'vitest';
import type { Application, ApplicationStatus } from '../api/types';
import { groupByColumn, isActive, PIPELINE_COLUMNS } from '../lib/pipeline';

const app = (id: number, status: ApplicationStatus, date = '2026-01-10'): Application => ({
  id,
  candidateId: 1,
  jobId: 1,
  applicationDate: date,
  motivation: null,
  status,
});

describe('groupByColumn', () => {
  it('places every status in exactly one column', () => {
    const statuses = PIPELINE_COLUMNS.flatMap((c) => c.statuses);
    expect(new Set(statuses).size).toBe(statuses.length);
    expect(statuses).toHaveLength(7);
  });

  it('puts rejected and withdrawn together, newest first', () => {
    const groups = groupByColumn([app(1, 'REJECTED', '2026-01-01'), app(2, 'WITHDRAWN', '2026-02-01'), app(3, 'SUBMITTED')]);
    expect(groups.closed.map((a) => a.id)).toEqual([2, 1]);
    expect(groups.new.map((a) => a.id)).toEqual([3]);
    expect(groups.hired).toEqual([]);
  });

  it('breaks date ties by the newest id', () => {
    const groups = groupByColumn([app(4, 'SHORTLISTED'), app(9, 'SHORTLISTED')]);
    expect(groups.short.map((a) => a.id)).toEqual([9, 4]);
  });
});

describe('isActive', () => {
  it('excludes final decisions', () => {
    expect(isActive('INTERVIEW')).toBe(true);
    expect(isActive('ACCEPTED')).toBe(false);
    expect(isActive('WITHDRAWN')).toBe(false);
  });
});
