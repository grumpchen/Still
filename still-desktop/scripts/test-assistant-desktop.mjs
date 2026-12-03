import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [inputFile, outputDir = 'test-results/assistant-desktop'] = process.argv.slice(2);
if (!inputFile) throw new Error('Usage: pnpm test:assistant:desktop <cases.json> [output-directory]');
const cases = JSON.parse(await readFile(inputFile, 'utf8'));
const textList = value => value === undefined || Array.isArray(value) &&
  value.every(text => typeof text === 'string' && text.trim() && text.length <= 8000);
if (!Array.isArray(cases) || !cases.length || cases.some(item =>
  !item || typeof item.prompt !== 'string' || !item.prompt.trim() || item.prompt.length > 8000 ||
  !textList(item.approvals) || !textList(item.answers)
)) throw new Error('Provide cases with a prompt, optional clarification answers, and optional exact confirmation texts.');

const output = resolve(outputDir);
await mkdir(output, { recursive: true });
const browser = await chromium.connectOverCDP('http://127.0.0.1:9438');
const results = [];
const normalize = value => value.replace(/\s+/g, ' ').trim();

try {
  const pages = browser.contexts().flatMap(context => context.pages()).filter(page =>
    page.url() === 'http://127.0.0.1:4318/design-preview.html');
  if (pages.length !== 1) throw new Error('Open exactly one formā desktop development window using --assistant-test.');
  const [page] = pages;
  const panel = page.locator('#ai-sidebar');
  if (await panel.getAttribute('aria-hidden') === 'true') {
    await page.locator('button.topbar-ai-button').click();
  }
  const log = panel.locator('.assistant-log');
  const composer = panel.locator('.assistant-compose');
  const input = composer.locator('#ai-message');
  const send = composer.locator('button[type=submit], .assistant-compose-footer .primary').first();
  const reviews = panel.locator('.assistant-proposal');
  const errors = panel.locator('.assistant-error:visible');
  const messageCount = () => log.locator('.assistant-message.user, .assistant-message.model').count();

  for (const [index, item] of cases.entries()) {
    const result = { prompt: item.prompt, status: 'error', approvals: 0, answers: 0 };
    const deadline = Date.now() + 180_000;
    try {
      if (await reviews.count()) throw new Error('Resolve the previous confirmation before sending a new case.');
      if (await log.getAttribute('aria-busy') === 'true') throw new Error('The assistant is already working.');
      const before = await messageCount();
      const replies = log.locator('.assistant-message.model');
      const beforeReplies = await replies.count();
      await input.fill(item.prompt);
      await send.click({ timeout: 5000 });
      await page.waitForFunction(initialCount => {
        const log = document.querySelector('#ai-sidebar .assistant-log');
        return log?.getAttribute('aria-busy') === 'true' ||
          (log?.querySelectorAll('.assistant-message').length ?? 0) !== initialCount ||
          !!document.querySelector('#ai-sidebar .assistant-proposal');
      }, before, { timeout: 15_000 });

      while (Date.now() < deadline) {
        await page.waitForFunction(() =>
          document.querySelector('#ai-sidebar .assistant-log')?.getAttribute('aria-busy') === 'false',
        undefined, { timeout: Math.max(1, deadline - Date.now()) });

        if (await errors.count()) throw new Error(await errors.last().innerText());
        if (await reviews.count()) {
          const review = reviews.first();
          const visibleText = normalize(await (await review.locator('ul').count() === 1 ? review.locator('ul') : review).innerText());
          const approvedText = item.approvals?.[result.approvals];
          if (!approvedText || normalize(approvedText) !== visibleText) {
            result.status = 'needs-confirmation';
            result.confirmation = visibleText;
            break;
          }
          const approve = review.locator('button.primary');
          if (await approve.count() !== 1) throw new Error('Could not identify the confirmation button.');
          await approve.click({ timeout: 5000 });
          result.approvals++;
          await page.waitForFunction(() =>
            document.querySelector('#ai-sidebar .assistant-log')?.getAttribute('aria-busy') === 'true',
          undefined, { timeout: 5000 }).catch(() => {});
          continue;
        }
        const needsAnswer = await log.getAttribute('data-awaiting-answer') === 'true';
        const answer = item.answers?.[result.answers];
        if (needsAnswer && answer) {
          await input.fill(answer);
          await send.click({ timeout: 5000 });
          result.answers++;
          continue;
        }
        result.status = needsAnswer ? 'needs-answer' : 'finished';
        if (await replies.count() > beforeReplies) result.reply = await replies.last().innerText();
        break;
      }
      if (Date.now() >= deadline) throw new Error('Timed out waiting for the assistant.');
    } catch (error) {
      result.status = 'error';
      result.error = error instanceof Error ? error.message : String(error);
    }
    result.screenshot = join(output, `case-${String(index + 1).padStart(3, '0')}.png`);
    await page.screenshot({ path: result.screenshot, timeout: 10_000 });
    results.push(result);
    await writeFile(join(output, 'results.json'), JSON.stringify(results, null, 2) + '\n');
    console.log(`Case ${index + 1}: ${result.status} · ${result.screenshot}`);
    if (result.status !== 'finished') { process.exitCode = 1; break; }
  }
} finally {
  await browser.close();
}
