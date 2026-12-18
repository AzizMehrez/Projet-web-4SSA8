import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../components/Toast';
import { PipelinePage } from '../pages/PipelinePage';

const data: Record<string, unknown> = {
  '/api/applications?size=500&sort=id': [
    { id: 1, candidateId: 10, jobId: 20, applicationDate: '2026-03-02', motivation: 'Loves APIs', status: 'SUBMITTED' },
    { id: 2, candidateId: 10, jobId: 20, applicationDate: '2026-03-01', motivation: null, status: 'ACCEPTED' },
  ],
  '/api/candidates': [{ id: 10, firstname: 'Amira', lastname: 'Ben Salah', email: 'amira@example.tn', address: null }],
  '/api/jobs': [
    { id: 20, name: 'Backend developer', description: null, available: true, date: '2026-02-01', category: { id: 1, name: 'Engineering', description: null } },
  ],
};

afterEach(() => vi.restoreAllMocks());

const renderPage = () =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <PipelinePage />
      </ToastProvider>
    </MemoryRouter>,
  );

describe('PipelinePage', () => {
  it('shows applications in their columns and moves one with the status menu', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ ...(data[Object.keys(data)[0]] as object[])[0], status: body.status }));
      }
      return new Response(JSON.stringify(data[url]));
    });

    renderPage();

    const submitted = await screen.findByRole('region', { name: /Submitted/ });
    const card = within(submitted).getByRole('article', { name: /Amira Ben Salah, Backend developer, Submitted/ });
    expect(within(card).getByText('“Loves APIs”')).toBeInTheDocument();

    const hired = screen.getByRole('region', { name: /Hired/ });
    expect(within(hired).getByText('Hired', { selector: '.stamp' })).toBeInTheDocument();

    await userEvent.selectOptions(within(card).getByRole('combobox'), 'SHORTLISTED');

    const shortlisted = screen.getByRole('region', { name: /Shortlisted/ });
    expect(within(shortlisted).getByRole('article', { name: /Amira Ben Salah/ })).toBeInTheDocument();
    expect(await screen.findByText('Moved to Shortlisted')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/applications/1',
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ status: 'SHORTLISTED' }) }),
    );
  });

  it('offers demo data when there are no applications', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      return new Response(JSON.stringify(url.startsWith('/api/applications') ? [] : data[url]));
    });
    renderPage();
    expect(await screen.findByRole('heading', { name: 'No applications yet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load demo data' })).toBeInTheDocument();
  });

  it('explains how to fix an unreachable gateway', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(/port 8080/);
  });
});
