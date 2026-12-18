<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Entity\Job;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/**
 * Functional coverage of authentication, role-based access control and the
 * company job CRUD (ownership, CSRF-protected forms, validation).
 * Runs against the demo fixtures loaded by tests/bootstrap.php.
 */
final class SecurityAndCompanyJobsTest extends WebTestCase
{
    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();
    }

    public function testHomeListsOnlyPublishedJobs(): void
    {
        $this->client->request('GET', '/');

        self::assertResponseIsSuccessful();
        self::assertSelectorTextContains('body', 'Junior Symfony Developer');
        self::assertSelectorTextNotContains('body', 'DevOps Engineer (draft)');
    }

    public function testLoginFormAuthenticatesDemoRecruiter(): void
    {
        $crawler = $this->client->request('GET', '/login');
        $form = $crawler->selectButton('Login')->form([
            '_username' => 'recruiter@jobboard.local',
            '_password' => 'password',
        ]);
        $this->client->submit($form);
        $this->client->followRedirect();

        $this->client->request('GET', '/company/jobs');
        self::assertResponseIsSuccessful();
        self::assertSelectorTextContains('h1', 'Company jobs');
    }

    public function testLoginRejectsWrongPassword(): void
    {
        $crawler = $this->client->request('GET', '/login');
        $this->client->submit($crawler->selectButton('Login')->form([
            '_username' => 'recruiter@jobboard.local',
            '_password' => 'wrong',
        ]));
        $this->client->followRedirect();

        self::assertSelectorExists('.flash.danger');
    }

    public function testAnonymousUserIsRedirectedToLogin(): void
    {
        $this->client->request('GET', '/company/jobs');

        self::assertResponseRedirects('/login');
    }

    public function testCandidateCannotAccessCompanyOrAdminArea(): void
    {
        $this->client->loginUser($this->user('candidate@jobboard.local'));

        $this->client->request('GET', '/company/jobs');
        self::assertResponseStatusCodeSame(403);

        $this->client->request('GET', '/admin');
        self::assertResponseStatusCodeSame(403);

        $this->client->request('GET', '/candidate/applications');
        self::assertResponseIsSuccessful();
    }

    public function testAdminSeesDashboard(): void
    {
        $this->client->loginUser($this->user('admin@jobboard.local'));
        $this->client->request('GET', '/admin');

        self::assertResponseIsSuccessful();
        self::assertSelectorTextContains('h1', 'Administration dashboard');
    }

    public function testRecruiterCannotEditAnotherCompanysJob(): void
    {
        $this->client->loginUser($this->user('recruiter@jobboard.local'));
        $foreignJob = $this->job('Spring Boot Backend Intern'); // owned by SoftHouse

        $this->client->request('GET', sprintf('/company/jobs/%d/edit', $foreignJob->getId()));
        self::assertResponseStatusCodeSame(404);

        $this->client->request('POST', sprintf('/company/jobs/%d/delete', $foreignJob->getId()));
        self::assertResponseStatusCodeSame(404);
    }

    public function testCreateJobRejectsBlankTitleAndAcceptsValidInput(): void
    {
        $this->client->loginUser($this->user('recruiter@jobboard.local'));
        $crawler = $this->client->request('GET', '/company/jobs/new');

        $this->client->submit($crawler->selectButton('Create')->form([
            'title' => '   ',
            'description' => 'Some description',
        ]));
        self::assertResponseStatusCodeSame(422);
        self::assertSelectorTextContains('.flash.danger', 'The title is required.');

        $crawler = $this->client->request('GET', '/company/jobs/new');
        $this->client->submit($crawler->selectButton('Create')->form([
            'title' => 'QA Automation Engineer',
            'description' => 'Write end-to-end tests.',
            'contractType' => 'CDD',
            'location' => 'Tunis',
        ]));
        self::assertResponseRedirects('/company/jobs');
        self::assertNotNull($this->job('QA Automation Engineer'));
    }

    public function testJobCreationRequiresValidCsrfToken(): void
    {
        $this->client->loginUser($this->user('recruiter@jobboard.local'));
        $this->client->request('POST', '/company/jobs/new', [
            'title' => 'Forged job',
            'description' => 'No token',
            '_token' => 'invalid',
        ]);

        self::assertResponseStatusCodeSame(403);
    }

    private function user(string $email): User
    {
        return $this->em()->getRepository(User::class)->findOneBy(['email' => $email])
            ?? throw new \LogicException(sprintf('Fixture user %s is missing.', $email));
    }

    private function job(string $title): ?Job
    {
        return $this->em()->getRepository(Job::class)->findOneBy(['title' => $title]);
    }

    private function em(): EntityManagerInterface
    {
        return static::getContainer()->get(EntityManagerInterface::class);
    }
}
