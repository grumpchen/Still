import {expect, test} from '@playwright/test';
import {createInitialState} from '../../src/domain/workspaces.ts';

test('right-clicking the canvas opens a panel with every tool', async ({page}) => {
  const state = createInitialState();
  const study = state.workspaces.find(workspace => workspace.role === 'study')!;
  study.widgets = [];
  await page.addInitScript(({state}) => {
    localStorage.setItem('still-workspace-v2', JSON.stringify(state));
    localStorage.setItem('still-first-run-tutorial-v1', 'done');
  }, {state});
  await page.goto('/design-preview.html');

  // The app opens on the Library workspace by default; switch to Study to reach the canvas.
  // The sidebar may be auto-collapsed, so click the nav button directly instead of hovering it open.
  await page.evaluate(() => {
    const study = Array.from(document.querySelectorAll<HTMLButtonElement>('.nav button'))
      .find(button => button.querySelector('.nav-name')?.textContent?.trim() === 'Study');
    study?.click();
  });

  const canvas = page.locator('.canvas-viewport');
  await expect(canvas).toBeVisible();
  await canvas.click({button: 'right', position: {x: 420, y: 280}});

  const menu = page.getByRole('menu', {name: 'Add tool'});
  await expect(menu).toBeVisible();
  for (const name of ['Group', 'Calculator', 'fx-570 Calculator', 'Notes', 'Flashcards', 'Focus', 'Files', 'Apps', 'Timetable', 'Calendar', 'Assistant', 'AI Command', 'DeepTutor']) {
    await expect(menu.getByRole('menuitem', {name, exact: true})).toBeVisible();
  }
  await expect(menu.locator('button[role="menuitem"]')).toHaveCount(13);

  await menu.getByRole('menuitem', {name: 'fx-570 Calculator', exact: true}).click();
  await expect(menu).toHaveCount(0);
  const calculator = page.locator('.canvas-card.widget-fx570');
  await expect(calculator).toHaveCount(1);
  await expect(calculator.locator('.fx570-result')).toHaveText('0');

  await calculator.getByRole('button', {name: '7', exact: true}).click();
  await calculator.getByRole('button', {name: 'Multiply', exact: true}).click();
  await calculator.getByRole('button', {name: '8', exact: true}).click();
  await calculator.getByRole('button', {name: 'Equals', exact: true}).click();
  await expect(calculator.locator('.fx570-result')).toHaveText('56');

  await calculator.locator('.fx570-display').click();
  await page.keyboard.type('12+3');
  await page.keyboard.press('Enter');
  await expect(calculator.locator('.fx570-result')).toHaveText('15');
});
