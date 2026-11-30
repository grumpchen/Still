import {expect,test} from '@playwright/test';
import {mockAssistant} from './helpers/mock-assistant';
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

test('the compact volume slider writes through keyboard input and retains one-click mute',async({page})=>{
  await mockAssistant(page);
  await page.addInitScript(()=>{
    localStorage.setItem('still-first-run-tutorial-v1','done');
    const install=()=>{
      const ipc=(window as any).__TAURI_INTERNALS__;
      if(!ipc){queueMicrotask(install);return}
      const original=ipc.invoke;
      let volume={percent:40,muted:false};
      ipc.invoke=(command:string,args:any)=>{
        if(command!=='system_volume')return original(command,args);
        volume={...volume,...args};
        return Promise.resolve(volume);
      };
    };
    setTimeout(install,0);
  });
  await page.setViewportSize({width:680,height:760});
  await page.goto('/design-preview.html');
  const volume=page.getByRole('slider',{name:'System volume',exact:true});
  await expect(volume).toHaveValue('40');
  await volume.focus();
  await page.keyboard.press('ArrowRight');
  await expect(volume).toHaveAttribute('aria-valuetext','41%');
  await page.getByRole('button',{name:'Mute',exact:true}).click();
  await expect(page.getByRole('button',{name:'Unmute',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(volume).toHaveValue('41');
});

test('the glass sidebar toggle stays outside the open sidebar',async({page})=>{
  const initial=createInitialState();
  initial.appearance='liquid-glass';
  initial.sidebarAutoCollapse=false;
  await page.setViewportSize({width:760,height:860});
  await page.addInitScript(state=>{
    localStorage.setItem('still-workspace-v2',JSON.stringify(state));
    localStorage.setItem('still-first-run-tutorial-v1','done');
  },initial);
  await page.goto('/design-preview.html');
  const sidebar=page.locator('#workspace-sidebar');
  const toggle=page.locator('.workspace-sidebar-toggle');
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded','true');
  await expect.poll(async()=>{
    const [button,rail]=await Promise.all([toggle.boundingBox(),sidebar.boundingBox()]);
    return !!button&&!!rail&&button.x>=rail.x+rail.width;
  }).toBe(true);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(sidebar).toBeHidden();
  await page.getByRole('button',{name:'Open Console',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Console',exact:true})).toBeVisible();
});

test('hovering the edge hands off to the sidebar and leaving closes it',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('still-first-run-tutorial-v1','done'));
  await page.goto('/design-preview.html');
  const app=page.locator('.canvas-app');
  const sidebar=page.locator('#workspace-sidebar');
  await page.mouse.move(1,120);
  await expect(app).toHaveClass(/sidebar-peek-open/);
  await expect(sidebar.getByRole('button',{name:'Library workspace',exact:true})).toBeVisible();
  await page.mouse.move(75,125,{steps:8});
  await expect.poll(()=>sidebar.evaluate(element=>element.getBoundingClientRect().x)).toBeGreaterThanOrEqual(7);
  await page.mouse.move(370,260);
  await expect(app).not.toHaveClass(/sidebar-peek-open/);
});
