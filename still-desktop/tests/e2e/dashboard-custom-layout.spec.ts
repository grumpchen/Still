import {expect,test} from '@playwright/test';
import {createInitialState} from '../../src/domain/workspaces.ts';

test('Dashboard starts full page, edits Notes modules transactionally, and resumes last workspace',async({page})=>{
 const state=createInitialState(),study=state.workspaces.find(item=>item.role==='study')!,dashboard=state.workspaces.find(item=>item.role==='dashboard')!;state.activeId=study.id;
 const today=new Date(),date=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`,weekday=(today.getDay()+6)%7;
 dashboard.widgets.find(item=>item.type==='calendar')!.calendarEvents=[{id:'today-event',date,title:'Exam review',time:'10:00',category:'exam'}];dashboard.widgets.find(item=>item.type==='timetable')!.schedule=[{id:'today-class',day:weekday,time:'09:00',title:'Chemistry',location:'Lab',workspaceId:study.id}];
 await page.addInitScript(({saved})=>{if(!sessionStorage.getItem('dashboard-test-seeded')){const seeded=JSON.parse(saved),weekday=(new Date().getDay()+6)%7;seeded.workspaces.find((item:any)=>item.role==='dashboard').widgets.find((item:any)=>item.type==='timetable').schedule[0].day=weekday;localStorage.setItem('still-first-run-tutorial-v1','done');localStorage.setItem('still-workspace-v2',JSON.stringify(seeded));sessionStorage.setItem('dashboard-test-seeded','yes')}}, {saved:JSON.stringify(state)});
 await page.setViewportSize({width:1440,height:1000});await page.goto('/design-preview.html');
 const home=page.locator('.dashboard-home');await expect(home).toBeVisible();await expect(page.locator('.app')).toHaveClass(/sidebar-hidden/);await expect(home.locator('.dashboard-today')).toContainText('Exam review');await expect(home.locator('.dashboard-today')).toContainText('Chemistry');
 await expect(home.locator('.dashboard-hero-actions').getByRole('button',{name:/Resume/})).toHaveCount(0);
 await home.getByRole('button',{name:'Edit Layout'}).click();const originalOrder=await home.locator('.dashboard-grid').evaluate(el=>Array.from(el.children).map(child=>(child as HTMLElement).dataset.moduleId)),calendarHead=home.locator('.dashboard-calendar-module .dashboard-module-head');await home.locator('.dashboard-focus-module .dashboard-drag-handle').dragTo(calendarHead,{targetPosition:{x:4,y:4}});await expect.poll(()=>home.locator('.dashboard-grid').evaluate(el=>Array.from(el.children).map(child=>(child as HTMLElement).dataset.moduleId))).not.toEqual(originalOrder);const calendarHeadBox=await calendarHead.boundingBox();await home.locator('.dashboard-focus-module .dashboard-drag-handle').dragTo(calendarHead,{targetPosition:{x:calendarHeadBox!.width-4,y:4}});await expect.poll(()=>home.locator('.dashboard-grid').evaluate(el=>Array.from(el.children).map(child=>(child as HTMLElement).dataset.moduleId))).toEqual(originalOrder);await expect(page.getByLabel('Add module').locator('option[value=browser]')).toHaveCount(0);await page.getByLabel('Add module').selectOption('notes');await page.getByRole('button',{name:'Add module'}).click();
 const notes=home.locator('.dashboard-notes-module');await expect(notes).toBeVisible();await notes.getByRole('textbox',{name:'Note heading'}).fill('Draft course note');
 await home.locator('.dashboard-hero-actions').getByRole('button',{name:'Cancel'}).click();await expect(home.locator('.dashboard-notes-module')).toHaveCount(0);await expect(home.locator('.dashboard-grid').evaluate(el=>Array.from(el.children).map(child=>(child as HTMLElement).dataset.moduleId))).resolves.toEqual(originalOrder);
 await home.getByRole('button',{name:'Edit Layout'}).click();await home.getByLabel('Add module').selectOption('notes');await home.getByRole('button',{name:'Add module'}).click();await home.getByRole('button',{name:'Done'}).click();
 await expect(home.locator('.dashboard-notes-module')).toBeVisible();await page.reload();await expect(page.locator('.dashboard-notes-module')).toBeVisible();
 await page.getByRole('button',{name:'Show sidebar'}).click();await page.locator('.nav button').filter({hasText:'Study'}).click();await expect(page.locator('.nav button.active .nav-name')).toHaveText('Study');
});

test('Dashboard keeps its Focus timer without a Focus Mode control',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('still-first-run-tutorial-v1','done'));
 await page.goto('/design-preview.html');
 await expect(page.locator('.dashboard-focus-module')).toBeVisible();
 await expect(page.getByRole('button',{name:/focus mode/i})).toHaveCount(0);
});

test('Dashboard drag follows the pointer and Escape cancels without leaving layout editing',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('still-first-run-tutorial-v1','done'));
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('/design-preview.html');
  const home=page.locator('.dashboard-home');
  const grid=home.locator('.dashboard-grid');
  const order=()=>grid.locator(':scope > [data-module-id]').evaluateAll(cards=>cards.map(card=>(card as HTMLElement).dataset.moduleId));
  await home.getByRole('button',{name:'Edit Layout',exact:true}).click();
  const initial=await order();
  const source=grid.locator('.dashboard-focus-module');
  const handle=source.locator('.dashboard-drag-handle');
  const target=grid.locator('.dashboard-calendar-module .dashboard-module-head');
  const grab=(await handle.boundingBox())!,start=(await source.boundingBox())!;
  const x=grab.x+grab.width/2,y=grab.y+grab.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x-48,y+22,{steps:4});
  await expect.poll(async()=>Math.round((await source.boundingBox())!.x)).toBe(Math.round(start.x-48));
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(grid).not.toHaveAttribute('data-dragging','true');
  await expect(home.getByRole('button',{name:'Done',exact:true})).toBeVisible();
  expect(await order()).toEqual(initial);
  expect((await source.boundingBox())!.x).toBeCloseTo(start.x,0);

  const bounds=(await target.boundingBox())!;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(bounds.x+4,bounds.y+4,{steps:8});
  await expect(grid.locator('.dashboard-calendar-module')).toHaveAttribute('data-drop-edge',/left|top/);
  await page.mouse.up();
  expect(await order()).not.toEqual(initial);
  await home.getByRole('button',{name:'Done',exact:true}).click();
  const saved=await order();
  await page.reload();
  await expect.poll(order).toEqual(saved);
});
