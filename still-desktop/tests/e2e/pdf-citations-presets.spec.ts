import { expect, test } from '@playwright/test';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInitialState } from '../../src/domain/workspaces.ts';

test('PDF excerpts keep a clickable page citation and highlight presets are reusable', async ({ page }) => {
  test.setTimeout(60_000);
  const state = createInitialState();
  const workspace = state.workspaces.find(item => item.name === 'Design')!;
  state.activeId = workspace.id;
  const notes = workspace.widgets.find(item => item.type === 'notes')!;
  const note = notes.noteDocuments[0];
  note.title = 'Research notes';
  note.text = 'Existing agreement notes';
  notes.title = note.title;
  notes.text = note.text;
  const filesWidget = workspace.widgets.find(item => item.type === 'files')!;
  filesWidget.placement = { x: 430, y: 20, width: 680, height: 560 };
  const fileId = filesWidget.id;
  const notesId = notes.id;
  const folder = mkdtempSync(join(tmpdir(), 'still-pdf-citation-e2e-'));
  const fileName = 'citation-test.pdf';
  copyFileSync(join(process.cwd(), 'tests/fixtures/save-selection-citation.pdf'), join(folder, fileName));

  try {
    await page.addInitScript(({ state }) => {
      localStorage.setItem('still-workspace-v2', JSON.stringify(state));
      localStorage.setItem('still-first-run-tutorial-v1', 'done');
    }, { state });
    await page.goto('/design-preview.html');
    await page.getByRole('button',{name:'Show sidebar'}).click();await page.locator('.nav button').filter({hasText:'Design'}).click();
    const blobFetchBlocked = await page.evaluate(async () => {
      const policy = document.createElement('meta');
      policy.httpEquiv = 'Content-Security-Policy';
      policy.content = "connect-src 'none'";
      document.head.append(policy);
      const url = URL.createObjectURL(new Blob(['CSP check']));
      try {
        await fetch(url);
        return false;
      } catch {
        return true;
      } finally {
        URL.revokeObjectURL(url);
      }
    });
    expect(blobFetchBlocked).toBe(true);
    const files = page.locator(`[data-widget-id="${fileId}"]`);
    const notesCard = page.locator(`[data-widget-id="${notesId}"]`);
    await files.getByRole('button', { name: /choose folder/i }).click();
    await files.locator('input[type="file"]').setInputFiles(folder);
    await files.getByRole('button', { name: `Preview file ${fileName}` }).click();

    const detectNumbers=files.getByRole('button',{name:'Detect numbers'});
    await detectNumbers.click();
    const day=files.getByRole('button',{name:'30',exact:true});
    const year=files.getByRole('button',{name:'2025',exact:true});
    await day.click();
    await year.click({modifiers:['Control']});
    await expect(day).toHaveAttribute('aria-pressed','true');
    await expect(year).toHaveAttribute('aria-pressed','true');
    await expect(files.locator('.pdf-number-tools')).toContainText('30 · 2025');
    await detectNumbers.click();
    await expect(day).toHaveCount(0);

    await files.getByText('AI', { exact: true }).click();
    const preset = files.getByRole('combobox', { name: 'Highlight preset' });
    const instruction = files.locator(`#pdf-highlight-${fileId}`);
    await preset.selectOption('deadlines');
    await expect(instruction).toHaveValue(/deadlines, due dates/);
    await instruction.fill('Find governing law and venue clauses.');
    await files.getByRole('textbox', { name: 'Preset name' }).fill('Legal clauses');
    await files.getByRole('button', { name: 'Save as preset' }).click();
    await expect(preset.locator('option', { hasText: 'Legal clauses' })).toHaveCount(1);
    await preset.selectOption({ label: 'Deadlines and dates' });
    await preset.selectOption({ label: 'Legal clauses' });
    await expect(instruction).toHaveValue('Find governing law and venue clauses.');

    const secondPage = files.locator('.pdf-render-page[aria-label="PDF page 2"]');
    await secondPage.scrollIntoViewIfNeeded();
    await expect(secondPage.locator('.textLayer')).toContainText('recipient must retain records', { timeout: 12_000 });
    await secondPage.evaluate(element => {
      const walker = document.createTreeWalker(element.querySelector('.textLayer')!, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node.textContent ?? '';
        const index = text.indexOf('recipient must retain records');
        if (index < 0) continue;
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + 'recipient must retain records'.length);
        const selection = window.getSelection()!;
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
      throw new Error('PDF text could not be selected');
    });
    await files.locator('.document-preview').evaluate(element => {
      element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 2 }));
      element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 220, clientY: 260 }));
    });

    const menu = page.getByRole('menu', { name: 'Save selection to note…' });
    await expect(menu).toContainText(`${fileName} · p. 2`);
    await menu.getByRole('menuitem', { name: /Research notes/ }).click();
    await expect(notesCard.locator('.note[contenteditable=true] p').nth(0)).toHaveText('Existing agreement notes');
    await expect(notesCard.locator('.note[contenteditable=true] p').nth(1)).toHaveText('recipient must retain records');
    const citation = notesCard.getByRole('button', { name: `${fileName} · p. 2` });
    await expect(citation).toBeVisible();
    await citation.evaluate(element => {
      const scroller = element.closest<HTMLElement>('.widget-content');
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    });
    await citation.click({ force: true });
    await expect(files.locator('.pdf-render-page[aria-label="PDF page 2"]')).toBeVisible();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
