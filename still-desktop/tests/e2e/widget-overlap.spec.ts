import {expect,test} from '@playwright/test';
import {createInitialState,createWorkspace} from '../../src/domain/workspaces.ts';
import {placementsOverlap} from '../../src/domain/widgetOverlap.ts';

test('top bar overlap mode separates cards and blocks colliding moves and resizes',async({page})=>{
 const state=createInitialState();
 state.sidebarAutoCollapse=false;
 const space=createWorkspace('Collision check',['notes','notes']);
 space.widgets[0].placement={x:50,y:70,width:300,height:220};
 space.widgets[1].placement={x:180,y:70,width:300,height:220};
 state.workspaces.push(space);
 await page.addInitScript(state=>{
  localStorage.setItem('still-first-run-tutorial-v1','done');
  if(!localStorage.getItem('still-workspace-v2'))localStorage.setItem('still-workspace-v2',JSON.stringify(state));
 },state);
 await page.setViewportSize({width:1280,height:920});
 await page.goto('/design-preview.html');
 const mode=page.getByRole('button',{name:'No overlap',exact:true});
 async function openWorkspace(){
  await page.getByRole('button',{name:'Show sidebar',exact:true}).click();
  await page.getByRole('button',{name:'Collision check workspace',exact:true}).click();
  await page.getByRole('button',{name:'Hide sidebar',exact:true}).click();
 }
 await openWorkspace();
 const first=page.locator('#widget-'+space.widgets[0].id);
 const second=page.locator('#widget-'+space.widgets[1].id);
 const saved=()=>page.evaluate(id=>{
  const state=JSON.parse(localStorage.getItem('still-workspace-v2')!);
  return state.workspaces.find((workspace:{id:string})=>workspace.id===id).widgets.map((widget:any)=>widget.placement);
 },space.id);
 const overlaps=async()=>{const [a,b]=await saved();return !!a&&!!b&&placementsOverlap(a,b)};
 await expect.poll(overlaps).toBe(true);
 await mode.click();
 await expect(mode).toHaveAttribute('aria-pressed','true');
 await expect.poll(overlaps).toBe(false);

 async function dragSecondOverFirst(){
  const from=(await second.locator('.card-head').boundingBox())!;
  const to=(await first.locator('.card-head').boundingBox())!;
  await page.mouse.move(from.x+85,from.y+12);
  await page.mouse.down();
  await page.mouse.move(to.x+85,to.y+12,{steps:12});
  await page.mouse.up();
 }
 await dragSecondOverFirst();
 await expect(first).toBeVisible();
 await expect(second).toBeVisible();
 await expect.poll(overlaps).toBe(false);

 const resize=(await first.locator('.widget-resize').boundingBox())!;
 await page.mouse.move(resize.x+resize.width/2,resize.y+resize.height/2);
 await page.mouse.down();
 await page.mouse.move(resize.x+140,resize.y,{steps:10});
 await page.mouse.up();
 await expect.poll(overlaps).toBe(false);

 await page.reload();
 await expect(mode).toHaveAttribute('aria-pressed','true');
 await openWorkspace();
 await mode.click();
 await expect(mode).toHaveAttribute('aria-pressed','false');
 await dragSecondOverFirst();
 await expect.poll(overlaps).toBe(true);
});
