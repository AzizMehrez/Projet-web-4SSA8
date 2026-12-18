import { ApiError } from '../api/client';
import { applicationsApi, candidatesApi, categoriesApi, jobsApi } from '../api/endpoints';
import type { ApplicationStatus, Category, Job } from '../api/types';
import { todayIso } from './format';

/**
 * Fills an empty platform with a realistic hiring situation, through the public API only
 * (so it also exercises the services). Safe to run twice: existing records are reused.
 */
export async function loadDemoData(onProgress?: (step: string) => void): Promise<void> {
  const step = (s: string) => onProgress?.(s);

  step('Creating categories');
  const wantedCategories = [
    ['Engineering', 'Backend, frontend and platform roles'],
    ['Data', 'Analytics and machine learning'],
    ['Design', 'Product and interface design'],
  ];
  let categories: Category[] = await categoriesApi.list();
  for (const [name, description] of wantedCategories) {
    if (!categories.some((c) => c.name === name)) {
      categories = [...categories, await categoriesApi.create(name, description)];
    }
  }
  const cat = (name: string) => categories.find((c) => c.name === name)!.id;

  step('Publishing jobs');
  const today = todayIso();
  const wantedJobs = [
    { name: 'Backend Developer (Spring Boot)', category: 'Engineering', available: true,
      description: 'Build and run the microservices behind our hiring platform.' },
    { name: 'Frontend Developer (React)', category: 'Engineering', available: true,
      description: 'Own the recruiter desk interface and its design system.' },
    { name: 'DevOps Engineer', category: 'Engineering', available: true,
      description: 'Docker, CI pipelines and observability for 8 services.' },
    { name: 'Data Analyst', category: 'Data', available: true,
      description: 'Turn hiring funnel data into weekly decisions.' },
    { name: 'Product Designer', category: 'Design', available: false,
      description: 'Position filled: kept for history.' },
  ];
  let jobs: Job[] = await jobsApi.list();
  for (const j of wantedJobs) {
    if (!jobs.some((existing) => existing.name === j.name)) {
      const created = await jobsApi.create({
        name: j.name, description: j.description, available: true, date: today, categoryId: cat(j.category),
      });
      jobs = [...jobs, created];
    }
  }
  const job = (name: string) => jobs.find((j) => j.name === name)!;

  step('Adding candidates');
  const people = [
    ['Sami', 'Ben Ali', 'sami.benali@example.com', 'Rue de Carthage', '12', '1000'],
    ['Amira', 'Trabelsi', 'amira.trabelsi@example.com', 'Avenue Habib Bourguiba', '45', '1001'],
    ['Youssef', 'Hamdi', 'youssef.hamdi@example.com', 'Rue de Marseille', '8', '1002'],
    ['Lina', 'Chaabane', 'lina.chaabane@example.com', 'Rue Ibn Khaldoun', '21', '2080'],
    ['Karim', 'Mansour', 'karim.mansour@example.com', 'Avenue de la Liberté', '3', '1073'],
    ['Nour', 'Jaziri', 'nour.jaziri@example.com', 'Rue du Lac Léman', '17', '1053'],
  ];
  let candidates = await candidatesApi.list();
  for (const [firstname, lastname, email, street, houseNumber, zipCode] of people) {
    if (!candidates.some((c) => c.email === email)) {
      candidates = [...candidates, await candidatesApi.create({
        firstname, lastname, email, address: { street, houseNumber, zipCode },
      })];
    }
  }
  const person = (email: string) => candidates.find((c) => c.email === email)!.id;

  step('Filing applications');
  const plan: [string, string, ApplicationStatus, string][] = [
    ['sami.benali@example.com', 'Backend Developer (Spring Boot)', 'INTERVIEW', 'Built a Feign + Resilience4j project at ESPRIT.'],
    ['amira.trabelsi@example.com', 'Frontend Developer (React)', 'SHORTLISTED', 'I care about accessible interfaces.'],
    ['youssef.hamdi@example.com', 'DevOps Engineer', 'UNDER_REVIEW', 'Kubernetes and GitHub Actions daily.'],
    ['lina.chaabane@example.com', 'Data Analyst', 'SUBMITTED', 'SQL, Python and a soft spot for dashboards.'],
    ['karim.mansour@example.com', 'Backend Developer (Spring Boot)', 'ACCEPTED', 'Five years of Java services.'],
    ['nour.jaziri@example.com', 'Frontend Developer (React)', 'REJECTED', 'Looking for my first frontend role.'],
    ['amira.trabelsi@example.com', 'Data Analyst', 'SUBMITTED', 'Curious about the data side too.'],
    ['youssef.hamdi@example.com', 'Backend Developer (Spring Boot)', 'WITHDRAWN', 'Accepted another offer.'],
  ];
  const existing = await applicationsApi.list();
  for (const [email, jobName, status, motivation] of plan) {
    const candidateId = person(email);
    const jobId = job(jobName).id;
    if (existing.some((a) => a.candidateId === candidateId && a.jobId === jobId)) continue;
    try {
      const created = await applicationsApi.create(candidateId, jobId, motivation);
      if (status !== 'SUBMITTED') await applicationsApi.changeStatus(created.id, status);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) throw e;
    }
  }

  step('Closing filled positions');
  for (const j of wantedJobs.filter((w) => !w.available)) {
    const current = job(j.name);
    if (current.available) await jobsApi.setAvailability(current.id, false);
  }
}
