import {expect,test} from '@playwright/test';
import {createInitialState} from '../../src/domain/workspaces.ts';

test('the top bar timer follows the global Clock switch and preserves the running countdown',async({page})=>{
  const state=createInitialState();
  const design=state.workspaces.find(workspace=>workspace.name==='Design')!;
  const note=design.widgets.find(widget=>widget.type==='notes')!;
  note.clockPluginEnabled=true;
  note.end=Date.now()+120_000;
  await page.addInitScript(initial=>{
    localStorage.setItem('still-workspace-v2',JSON.stringify(initial));
    localStorage.setItem('still-first-run-tutorial-v1','done');
  },state);
  await page.goto('/design-preview.html');
  const timer=page.locator('.topbar').getByRole('button',{name:/^Timer \d+:\d+$/});
  await expect(timer).toBeVisible();
  await timer.click();
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await page.getByRole('button',{name:'Resume',exact:true}).click();
  await page.keyboard.press('Escape');

  await page.getByRole('button',{name:'Open Console',exact:true}).click();
  const consolePanel=page.getByRole('dialog',{name:'Console',exact:true});
  await consolePanel.getByRole('tab',{name:'Plugins',exact:true}).click();
  const clockSwitch=consolePanel.getByRole('checkbox',{name:'Clock Timer enabled',exact:true});
  await clockSwitch.uncheck();
  await expect(timer).toHaveCount(0);
  await clockSwitch.check();
  await expect(timer).toBeVisible();
});
