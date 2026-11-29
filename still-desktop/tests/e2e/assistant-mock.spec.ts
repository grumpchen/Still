import {expect,test} from '@playwright/test';
import {mockAssistant} from './helpers/mock-assistant';

import {createInitialState} from '../../src/domain/workspaces.ts';
test('assistant UI submits a prompt to the mocked provider and renders its response',async({page})=>{
 await mockAssistant(page,'Mock response: mitochondria produce cellular energy.');
 await page.addInitScript(()=>{localStorage.setItem('still-first-run-tutorial-v1','done');localStorage.setItem('still-assistant-share-workspace-image','false')});
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/design-preview.html');
 await page.getByRole('button',{name:'Ask AI',exact:true}).click();
 const panel=page.locator('#ai-sidebar'),input=panel.locator('#ai-message');
 await expect(panel).toBeVisible();
 await input.fill('Explain mitochondria');
 await input.press('Enter');
 await expect(panel.locator('.assistant-message.user').last()).toContainText('Explain mitochondria');
 await expect(panel.locator('.assistant-message:not(.user)').last()).toContainText('Mock response: mitochondria produce cellular energy.');
 await expect(input).toBeEmpty();
 await expect(panel.locator('.assistant-error')).toHaveCount(0);
});

test('assistant refines a layout across turns, applies it, and saves the real workspace',async({page})=>{
 const state=createInitialState(),workspace=state.workspaces.find(item=>item.name==='Design')!;
 const note=workspace.widgets.find(widget=>widget.type==='notes')!;
 workspace.widgets=[note];
 await mockAssistant(page);
 await page.addInitScript(state=>{
  localStorage.setItem('still-workspace-v2',JSON.stringify(state));
  localStorage.setItem('still-first-run-tutorial-v1','done');
  localStorage.setItem('still-assistant-share-workspace-image','false');
 },state);
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('/design-preview.html');
 await page.getByRole('button',{name:'Show sidebar'}).click();
 await page.locator('.nav button').filter({hasText:'Design'}).click();
 await page.evaluate(({note,workspaceId})=>{
  const ipc=(window as any).__TAURI_INTERNALS__,original=ipc.invoke;
  const first={id:note.id,...note.placement,x:100,y:62},revised={...first,x:40};
  ipc.invoke=async (command:string,args:any)=>{
   if(command!=='assistant_chat')return original(command,args);
   const {messages,context}=args.request;
   const prompt=messages.at(-1).text;
   if(prompt==='Set up my study desk.'&&JSON.parse(context).workbench?.focusedWidget?.id===note.id)return {intent:'layout',reply:'A starting layout.',layout:[first],actions:[]};
   if(prompt==='A little farther left.'&&JSON.parse(context).previousLayoutPreview?.[0]?.x===100){
    return {intent:'layout',reply:'Moved the preview left.',layout:[revised],actions:[]};
   }
   if(prompt==='Save this for Design.'&&messages.at(-2).text==='Applied this workspace layout.'){
    return {intent:'workspace_action',reply:'Saving the layout.',layout:[],actions:[],workbenchActions:[{operation:'layout.save',name:'Design review',sourceWorkspaceId:workspaceId}]};
   }
   throw new Error('Unexpected conversation context.');
  };
 },{note,workspaceId:workspace.id});
 await page.locator(`[data-widget-id="${note.id}"]`).getByRole('textbox',{name:'Note heading'}).focus();
 await page.evaluate(()=>window.dispatchEvent(new Event('still-open-assistant')));
 const panel=page.locator('#ai-sidebar'),input=panel.getByLabel('Message Still AI');
 const send=async(prompt:string)=>{await input.fill(prompt);await input.press('Enter')};
 await send('Set up my study desk.');
 const preview=panel.getByLabel('Proposed layout');
 await expect(preview).toBeVisible();
 await send('A little farther left.');
 await expect(input).toBeEmpty();
 await preview.locator('button.primary').click();
 await expect(panel).toContainText('Applied this workspace layout.');
 await send('Save this for Design.');
 await expect(panel).toContainText(/Saved .*Design review/);
 await expect.poll(()=>page.evaluate(()=>{
  const state=JSON.parse(localStorage.getItem('still-workspace-v2')!);
  return state.globalLayouts.find((layout:any)=>layout.name==='Design review')?.widgets[0]?.placement?.x;
 })).toBe(40);
});

test('Still AI repeats a general request with fresh workspace context and can stop',async({page})=>{
 const state=createInitialState(),workspace=state.workspaces.find(item=>item.name==='Design')!;
 const note=workspace.widgets.find(widget=>widget.type==='notes')!;
 workspace.widgets=[note];
 await mockAssistant(page);
 await page.addInitScript(state=>{
  localStorage.setItem('still-workspace-v2',JSON.stringify(state));
  localStorage.setItem('still-first-run-tutorial-v1','done');
  localStorage.setItem('still-assistant-share-workspace-image','false');
 },state);
 await page.goto('/design-preview.html');
 await page.evaluate(()=>{
  const browser=window as any;
  const ipc=browser.__TAURI_INTERNALS__,original=ipc.invoke;
  browser.repeatRequests=[];
  ipc.invoke=async(command:string,args:any)=>{
   if(command!=='assistant_chat')return original(command,args);
   const {messages,context}=args.request;
   browser.repeatRequests.push({prompt:messages.at(-1).text,context});
   const number=browser.repeatRequests.length;
   if(number===1)await new Promise<void>(resolve=>{browser.finishFirstCheck=resolve});
   return {intent:'chat',reply:`Work check ${number}`,layout:[],actions:[]};
  };
 });
 const requests=()=>page.evaluate(()=>(window as any).repeatRequests as Array<{prompt:string;context:string}>);
 await page.getByRole('button',{name:'Show sidebar'}).click();
 await page.locator('.nav button').filter({hasText:'Design'}).click();
 await page.evaluate(()=>window.dispatchEvent(new Event('still-open-assistant')));
 const panel=page.locator('#ai-sidebar');
 const input=panel.getByLabel('Message Still AI');
 await input.fill('Check my work every five seconds');
 await input.press('Enter');
 await expect(panel.locator('.assistant-repeat')).toContainText('Every 5 seconds');
 await expect.poll(requests).toHaveLength(1);

 // The next scheduled tick must leave the in-flight request alone.
 await page.waitForTimeout(5200);
 expect(await requests()).toHaveLength(1);
 await page.evaluate(()=>(window as any).finishFirstCheck());
 await expect(panel).toContainText('Work check 1');
 const title=page.locator(`[data-widget-id="${note.id}"]`).getByRole('textbox',{name:'Note heading'});
 await title.fill('Revised coursework');
 await title.blur();
 await expect(panel).toContainText('Work check 2',{timeout:7500});
 const [first,second]=await requests();
 expect([first.prompt,second.prompt]).toEqual(['Check my work','Check my work']);
 expect(first.context).not.toContain('Revised coursework');
 expect(second.context).toContain('Revised coursework');
 await panel.getByRole('button',{name:'Stop repeating',exact:true}).click();
 await expect(panel.locator('.assistant-repeat')).toHaveCount(0);
 await page.waitForTimeout(5200);
 expect(await requests()).toHaveLength(2);
});
