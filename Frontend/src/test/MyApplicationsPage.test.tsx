import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Tracker } from '../pages/MyApplicationsPage';

describe('Tracker', () => {
  it('marks the steps already passed and the current one', () => {
    render(<Tracker status="SHORTLISTED" />);
    expect(screen.getByText('Submitted')).toHaveClass('is-done');
    expect(screen.getByText('In review')).toHaveClass('is-done');
    expect(screen.getByText('Shortlisted')).toHaveClass('is-current');
    expect(screen.getByText('Decision')).not.toHaveClass('is-current');
  });

  it('shows the decision without pretending every step happened', () => {
    render(<Tracker status="REJECTED" />);
    expect(screen.getByText('Rejected')).toHaveClass('is-decision');
    expect(screen.getByText('Interview')).not.toHaveClass('is-done');
  });

  it('shows a hire as a completed path', () => {
    render(<Tracker status="ACCEPTED" />);
    expect(screen.getByText('Interview')).toHaveClass('is-done');
    expect(screen.getByText('Hired')).toHaveClass('is-decision');
  });
});
