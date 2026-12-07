import {expect, test} from '@playwright/test';
import {createInitialState} from '../../src/domain/workspaces.ts';

test('workspace tabs create, close, reopen and drag-reorder with the sidebar in sync', async ({page}) => {
  test.setTimeout(120_000);
  const state = createInitialState();
  await page.addInitScript(({state}) => {
    localStorage.setItem('still-workspace-v2', JSON.stringify(state));
    localStorage.setItem('still-first-run-tutorial-v1', 'done');
  }, {state});
  await page.goto('/design-preview.html', {waitUntil: 'domcontentloaded'});

  const tabs = page.locator('.workspace-tabs');
  await expect(tabs).toBeVisible();

  // Dashboard is not a tab; Library and the custom workspaces are.
  await expect(tabs.locator('.workspace-tab')).toHaveCount(5);
  await expect(tabs.locator('.workspace-tab-label')).toHaveText(['Library', 'Study', 'Design', 'Daily', 'Minimal']);
  // The built-in Library tab cannot be closed.
  await expect(tabs.locator('.workspace-tab').first().locator('.workspace-tab-close')).toHaveCount(0);

  // The add button opens an empty, automatically named workspace immediately.
  await tabs.locator('.workspace-tab-add').click();
  await expect(tabs.locator('.workspace-tab')).toHaveCount(6);
  await expect(tabs.locator('.workspace-tab.active .workspace-tab-label')).toHaveText('Workspace');
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  // Closing the active tab is immediate and shows no confirmation dialog.
  await tabs.locator('.workspace-tab.active .workspace-tab-close').click();
  await expect(tabs.locator('.workspace-tab')).toHaveCount(5);
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  // Ctrl+Shift+T restores the closed workspace at its old position.
  await page.keyboard.press('Control+Shift+t');
  await expect(tabs.locator('.workspace-tab')).toHaveCount(6);
  await expect(tabs.locator('.workspace-tab-label').last()).toHaveText('Workspace');

  // Drag the Study tab to the right past Daily: Chrome-style pointer dragging.
  const study = tabs.locator('.workspace-tab').filter({hasText: 'Study'});
  const daily = tabs.locator('.workspace-tab').filter({hasText: 'Daily'});
  const from = await study.boundingBox();
  const to = await daily.boundingBox();
  if (!from || !to) throw new Error('Tab positions were not available');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2 + 12, to.y + to.height / 2, {steps: 12});
  // The lifted ghost tab is a styled clone mounted inside the app, not a bare node on body.
  const ghost = page.locator('.workspace-tab-ghost');
  await expect(ghost).toHaveCount(1);
  const ghostStyle = await ghost.evaluate(el => {
    const style = getComputedStyle(el);
    return {position: style.position, shadow: style.boxShadow, insideApp: Boolean(el.closest('.canvas-app'))};
  });
  expect(ghostStyle.position).toBe('fixed');
  expect(ghostStyle.shadow).not.toBe('none');
  expect(ghostStyle.insideApp).toBe(true);
  await page.mouse.up();
  await expect(page.locator('.workspace-tab-ghost')).toHaveCount(0);
  await expect(tabs.locator('.workspace-tab-label')).toHaveText(['Library', 'Design', 'Daily', 'Study', 'Minimal', 'Workspace']);
  // The vertical sidebar follows the same order.
  await expect(page.locator('.nav .nav-name')).toHaveText(['Library', 'Design', 'Daily', 'Study', 'Minimal', 'Workspace']);

  // The tab shrinks instead of overflowing while there is room in the strip.
  const widths = await tabs.locator('.workspace-tab').evaluateAll(items => items.map(item => item.getBoundingClientRect().width));
  expect(widths.every(width => width <= 224 && width >= 72)).toBe(true);
});

test('overflowing tabs squish, keep the add button pinned and reveal the new tab', async ({page}) => {
  test.setTimeout(120_000);
  const state = createInitialState();
  await page.addInitScript(({state}) => {
    localStorage.setItem('still-workspace-v2', JSON.stringify(state));
    localStorage.setItem('still-first-run-tutorial-v1', 'done');
  }, {state});
  await page.goto('/design-preview.html', {waitUntil: 'domcontentloaded'});

  const tabs = page.locator('.workspace-tabs');
  const add = tabs.locator('.workspace-tab-add');
  for (let index = 0; index < 14; index += 1) {
    await add.click();
  }
  await expect(tabs.locator('.workspace-tab')).toHaveCount(19);
  await page.waitForTimeout(500);

  const track = tabs.locator('.workspace-tab-track');
  const strip = await track.evaluate(element => ({
    scrollLeft: element.scrollLeft,
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
  expect(strip.scrollLeft).toBeGreaterThan(0);
  expect(strip.scrollWidth).toBeGreaterThan(strip.clientWidth + 1);

  // All tabs shrink to the same minimum instead of leaving one wide tab behind.
  const widths = await tabs.locator('.workspace-tab').evaluateAll(items => items.map(item => item.getBoundingClientRect().width));
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(71.5);
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);

  // The newly opened tab is fully visible at the right edge of the track.
  const revealed = await page.evaluate(() => {
    const active = document.querySelector<HTMLElement>('.workspace-tab.active');
    const element = document.querySelector<HTMLElement>('.workspace-tab-track');
    if (!active || !element) return false;
    const tab = active.getBoundingClientRect();
    const view = element.getBoundingClientRect();
    return tab.left >= view.left - 0.5 && tab.right <= view.right + 0.5;
  });
  expect(revealed).toBe(true);

  // The topbar must not cover the add button: its center hit-tests to the add button.
  const hit = await add.evaluate(element => {
    const box = element.getBoundingClientRect();
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return Boolean(top?.closest('.workspace-tab-add'));
  });
  expect(hit).toBe(true);

  // Once overflowed, the add button stays fixed while more tabs are created.
  const before = await add.boundingBox();
  await add.click();
  await page.waitForTimeout(500);
  const after = await add.boundingBox();
  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  expect(after!.x).toBeCloseTo(before!.x, 0);
  expect(after!.y).toBeCloseTo(before!.y, 0);

  // The canvas is not the raw dark wallpaper: it paints a glass surface gradient.
  const canvasBackground = await page.locator('.workspace-surface:not([hidden]) .canvas-viewport').evaluate(element => getComputedStyle(element).backgroundImage);
  expect(canvasBackground).not.toBe('none');
  expect(canvasBackground).toContain('gradient');
});
