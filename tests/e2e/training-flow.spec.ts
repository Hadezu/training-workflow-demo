import { expect, test, type Page } from '@playwright/test';
import type { TrainingAttempt, TrainingCommit } from '../../src/training-contract';

test.beforeEach(({baseURL}) => {
  const host = new URL(baseURL!).hostname;
  test.skip(host !== '127.0.0.1' && host !== 'localhost' && process.env.TRAINING_PUBLIC_E2E !== '1',
    'Training attempts use the local D1 database unless public verification is explicitly enabled.');
});

async function openCourse(page: Page) {
  const opening = page.waitForEvent('popup');
  await page.getByRole('button', { name: /open course|resume course/i }).click();
  const course = await opening;
  await expect(course.getByRole('button', { name: 'Save and exit' })).toBeVisible();
  expect(await course.evaluate(() => typeof window.opener?.API?.LMSInitialize)).toBe('function');
  return course;
}

async function start(page: Page) {
  await page.goto('/en/training');
  await page.getByRole('button', { name: 'New attempt' }).click();
  return openCourse(page);
}

async function complete(course: Page, choices: string[]) {
  for (const [index, choice] of choices.entries()) {
    await course.locator('input[name="q' + (index + 1) + '"][value="' + choice + '"]').check();
  }
  await course.getByRole('button', { name: 'Submit quiz' }).click();
}

test('SCORM opens, resumes a saved answer after reload, and exports server results', async ({page}) => {
  let course = await start(page);
  await expect(course.getByRole('heading', { name: 'Protect the source' })).toBeVisible();
  await course.getByRole('button', { name: 'Next: Review the import' }).click();
  await course.getByRole('button', { name: 'Next: Verify and take the quiz' }).click();
  await course.locator('input[name="q1"][value="b"]').check();
  await course.getByRole('button', { name: 'Save and exit' }).click();
  await expect(course.getByRole('status')).toContainText('Saved on the server');
  await expect(page.getByTestId('training-save-status')).toContainText('Saved on the server');
  await course.close();
  await page.reload();
  course = await openCourse(page);
  await expect(course.getByRole('heading', { name: 'Verify and take the quiz' })).toBeVisible();
  await expect(course.locator('input[name="q1"][value="b"]')).toBeChecked();
  await complete(course, ['b', 'c', 'a', 'b', 'c']);
  await expect(course.getByRole('status')).toContainText('Passed · 100 / 100');
  await expect(page.getByTestId('training-result')).toContainText('Passed · 100 / 100');

  const csvUrl = await page.getByRole('link', { name: 'Download report CSV' }).getAttribute('href');
  expect(csvUrl).toContain('/report.csv');
  const csv = await page.request.get(csvUrl!);
  expect(csv.ok()).toBeTruthy();
  expect(csv.headers()['content-type']).toContain('text/csv');
  expect(await csv.text()).toContain('passed');

  const certificate = await page.getByRole('link', { name: 'Open DEMO certificate' }).getAttribute('href');
  const html = await page.request.get(certificate!);
  expect(html.ok()).toBeTruthy();
  expect(await html.text()).toContain('DEMO');
  await course.close();

  course = await openNewAttempt(page);
  await course.getByRole('button', { name: 'Next: Review the import' }).click();
  await course.getByRole('button', { name: 'Next: Verify and take the quiz' }).click();
  await complete(course, ['a', 'a', 'c', 'a', 'a']);
  await expect(page.getByTestId('training-result')).toContainText('Failed · 0 / 100');
  await expect(page.getByRole('link', { name: 'Open DEMO certificate' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Attempt history' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Passed.*100/ })).toBeVisible();
});

async function openNewAttempt(page: Page) {
  await page.getByRole('button', { name: 'New attempt' }).click();
  return openCourse(page);
}

test('a lost confirmation shows retry and repeats the exact delivered operation', async ({page}) => {
  const operations: unknown[] = [];
  await page.route('**/lab-api/training/attempts/*/commit', async route => {
    operations.push(route.request().postDataJSON());
    if (operations.length > 1) return route.continue();
    const response = await route.fetch();
    expect(response.ok()).toBeTruthy();
    await route.abort('failed');
  });

  const course = await start(page);
  await course.getByRole('button', { name: 'Next: Review the import' }).click();
  await expect(course.getByRole('status')).toContainText('Save unconfirmed');
  await expect(page.getByTestId('training-save-status')).toContainText('Save unconfirmed');
  await course.getByRole('button', { name: 'Retry save' }).click();
  await expect(course.getByRole('status')).toContainText('Saved on the server');
  expect(operations).toHaveLength(2);
  expect(operations[1]).toEqual(operations[0]);
});

test('a newer revision in an idempotent reply stops the queued draft', async ({page}) => {
  let requestCount = 0;
  let path = '';
  let delivered: TrainingAttempt | undefined;
  await page.route('**/lab-api/training/attempts/*/commit', async route => {
    requestCount += 1;
    if (requestCount > 1) return route.continue();
    path = route.request().url();
    const response = await route.fetch();
    expect(response.ok()).toBeTruthy();
    delivered = (await response.json()).attempt;
    await route.abort('failed');
  });
  const course = await start(page);
  await course.getByRole('button', { name: 'Next: Review the import' }).click();
  await expect(course.getByRole('status')).toContainText('Save unconfirmed');
  await course.getByRole('button', { name: 'Next: Verify and take the quiz' }).click();

  const secondWriter = await page.request.post(path, {
    headers: {origin: new URL(path).origin},
    data: {
      operationId: 'independent-change',
      expectedRevision: delivered!.revision,
      courseVersion: delivered!.courseVersion,
      progress: {...delivered!.progress, location: 'intro'},
      finish: false,
    },
  });
  expect(secondWriter.ok()).toBeTruthy();

  await course.getByRole('button', { name: 'Retry save' }).click();
  await expect(page.getByTestId('training-save-status')).toContainText('changed in another window');
  const latest = await page.request.get(path.replace(/\/commit$/, ''));
  expect((await latest.json()).attempt.progress.location).toBe('intro');
  expect(requestCount).toBe(2);
});

for (const loseResponse of [false, true]) {
  test('a submitted quiz survives leaving the dashboard with a ' + (loseResponse ? 'lost response' : 'delayed response'), async ({page}) => {
    let releaseResponse = () => {};
    const holdResponse = new Promise<void>(resolve => { releaseResponse = resolve; });
    const operations: TrainingCommit[] = [];
    let attemptUrl = '';
    await page.route('**/lab-api/training/attempts/*/commit', async route => {
      const operation = route.request().postDataJSON() as TrainingCommit;
      operations.push(operation);
      if (operation.finish || !operation.progress.answers.q5 || attemptUrl) return route.continue();
      const delivered = await route.fetch();
      expect(delivered.ok()).toBeTruthy();
      attemptUrl = route.request().url().replace(/\/commit$/, '');
      await holdResponse;
      if (loseResponse) await route.abort('failed');
      else await route.fulfill({response: delivered});
    });

    const course = await start(page);
    await course.getByRole('button', { name: 'Next: Review the import' }).click();
    await course.getByRole('button', { name: 'Next: Verify and take the quiz' }).click();
    try {
      await complete(course, ['b', 'c', 'a', 'b', 'c']);
      await expect.poll(() => attemptUrl.length).toBeGreaterThan(0);
      await expect(course.getByRole('status')).toContainText('Saving to the server');
      await course.getByRole('button', { name: 'Return to dashboard' }).click();
      await page.getByRole('button', { name: 'About this demo' }).click();
      await expect(page.getByRole('heading', { name: 'About this demo' })).toBeVisible();
      await expect.poll(() => page.evaluate(() => typeof window.API)).toBe('undefined');
      if (!loseResponse) {
        const warning = page.waitForEvent('dialog');
        await page.close({runBeforeUnload: true});
        const dialog = await warning;
        expect(dialog.type()).toBe('beforeunload');
        await dialog.dismiss();
        expect(page.isClosed()).toBe(false);
      }
    } finally {
      releaseResponse();
    }

    if (loseResponse) {
      await page.getByRole('button', { name: 'Back to training' }).click();
      await expect(page.getByTestId('training-save-status')).toContainText('Save unconfirmed');
      await page.getByRole('button', { name: 'Retry save' }).click();
      const saves = () => operations.filter(operation => !operation.finish && operation.progress.answers.q5);
      await expect.poll(() => saves().length).toBe(2);
      expect(saves()[1]).toEqual(saves()[0]);
    }

    async function readAttempt() {
      const response = await page.request.get(attemptUrl);
      expect(response.ok()).toBeTruthy();
      return (await response.json()).attempt as TrainingAttempt;
    }

    await expect.poll(async () => (await readAttempt()).status).toBe('passed');
    const attempt = await readAttempt();
    expect(attempt.score).toBe(100);
    expect(attempt.history.filter(event => event.event === 'completed')).toHaveLength(1);
    expect(operations.filter(operation => operation.finish)).toHaveLength(1);

    if (!loseResponse) await page.getByRole('button', { name: 'Back to training' }).click();
    await expect(page.getByTestId('training-result')).toContainText('Passed · 100 / 100');
    await expect(page.getByRole('link', { name: 'Open DEMO certificate' })).toBeVisible();
  });
}

test('a concurrent update keeps the server checkpoint and offers explicit recovery', async ({page, context}) => {
  const firstCourse = await start(page);
  const second = await context.newPage();
  await second.goto('/en/training');
  const secondCourse = await openCourse(second);
  await firstCourse.getByRole('button', { name: 'Next: Review the import' }).click();
  await firstCourse.getByRole('button', { name: 'Next: Verify and take the quiz' }).click();
  await expect(firstCourse.getByRole('status')).toContainText('Saved on the server');
  await expect(page.getByTestId('training-save-status')).toContainText('Saved on the server');
  await secondCourse.getByRole('button', { name: 'Next: Review the import' }).click();
  await expect(second.getByTestId('training-save-status')).toContainText('changed in another window');
  await expect(second.getByRole('button', { name: 'New attempt' })).toBeDisabled();
  await second.getByRole('button', { name: 'Load saved state' }).click();
  const recoveredCourse = await openCourse(second);
  await expect(recoveredCourse.getByRole('heading', { name: 'Verify and take the quiz' })).toBeVisible();
});

test('a blocked popup keeps the attempt available for relaunch', async ({page}) => {
  await page.goto('/en/training');
  await page.getByRole('button', { name: 'New attempt' }).click();
  await page.evaluate(() => {
    const open = window.open;
    window.open = () => {
      window.open = open;
      return null;
    };
  });
  await page.getByRole('button', { name: 'Open course' }).click();
  await expect(page.getByRole('alert')).toContainText('blocked the new tab');
  const course = await openCourse(page);
  await expect(course.getByRole('heading', { name: 'Protect the source' })).toBeVisible();
});

test('course without the SCORM API explains how to open it', async ({page}) => {
  const response = await page.goto('/samples/training-course/index.html?lang=en');
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole('alert')).toContainText('SCORM 1.2 connection');
  if (new URL(page.url()).protocol === 'https:') {
    expect(new URL(page.url()).pathname).toBe('/samples/training-course/');
    const headers = response!.headers();
    expect(headers['x-robots-tag']).toContain('noindex');
    expect(headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    const css = await page.request.get(new URL('course.css', page.url()).href);
    expect(css.ok()).toBe(true);
    expect(css.headers()['content-type']).toContain('text/css');
  }
});

test('language switch and dashboard work by keyboard at a 320px Polish viewport', async ({page}) => {
  await page.setViewportSize({width:320,height:740});
  await page.goto('/en/training');
  const polish = page.getByRole('link', { name: 'Polski' });
  await polish.focus();
  await expect(polish).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/training$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bezpieczny import CSV');
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({width,height:800});
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
