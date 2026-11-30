import {expect,test,type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {mockAssistant} from './helpers/mock-assistant';

import {createInitialState} from '../../src/domain/workspaces.ts';

async function openDesignWorkspace(page:Page){
 await page.getByRole('button',{name:'Open Console',exact:true}).click();
 const consolePanel=page.getByRole('dialog',{name:'Console',exact:true});
 await consolePanel.getByRole('tab',{name:'Workspaces',exact:true}).click();
 const design=consolePanel.locator('.still-console-workspace-row').filter({has:page.getByText('Design',{exact:true})});
 await design.getByRole('button',{name:'Switch',exact:true}).click();
 await consolePanel.getByRole('button',{name:'Close dialog',exact:true}).click();
}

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
 await openDesignWorkspace(page);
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

test('Still AI tiles widgets to fill the canvas and previews it without a provider request',async({page})=>{
 const state=createInitialState(),workspace=state.workspaces.find(item=>item.name==='Design')!;
 workspace.widgets=workspace.widgets.filter(widget=>['notes','files','focus'].includes(widget.type)).slice(0,3);
 for(const widget of workspace.widgets){widget.lockPluginEnabled=false;widget.locked=false;widget.minimized=false}
 await mockAssistant(page);
 await page.addInitScript(state=>{
  localStorage.setItem('still-workspace-v2',JSON.stringify(state));
  localStorage.setItem('still-first-run-tutorial-v1','done');
  localStorage.setItem('still-assistant-share-workspace-image','false');
 },state);
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('/design-preview.html');
 await openDesignWorkspace(page);
 await page.evaluate(()=>{
  const ipc=(window as any).__TAURI_INTERNALS__,original=ipc.invoke;
  (window as any).assistantProviderCalls=0;
  ipc.invoke=(command:string,args:any)=>{
   if(command==='assistant_chat')(window as any).assistantProviderCalls++;
   return original(command,args);
  };
 });
 await page.evaluate(()=>window.dispatchEvent(new Event('still-open-assistant')));
 const assistant=page.locator('#ai-sidebar'),input=assistant.getByLabel('Message Still AI');
 await input.fill('Make them take all the space');
 await input.press('Enter');
 const preview=assistant.getByLabel('Proposed layout');
 await expect(preview).toBeVisible();
 const rects=await preview.locator('svg rect').evaluateAll(nodes=>nodes.slice(1).map(node=>({
  x:Number(node.getAttribute('x')),y:Number(node.getAttribute('y')),
  width:Number(node.getAttribute('width')),height:Number(node.getAttribute('height')),
 })));
 const [canvasWidth,canvasHeight]=((await preview.locator('svg').getAttribute('viewBox'))??'0 0 0 0').split(' ').map(Number).slice(2);
 expect(rects).toHaveLength(workspace.widgets.length);
 expect(Math.min(...rects.map(item=>item.x))).toBe(20);
 expect(Math.min(...rects.map(item=>item.y))).toBe(20);
 expect(Math.max(...rects.map(item=>item.x+item.width))).toBeGreaterThanOrEqual(canvasWidth-21);
 expect(Math.max(...rects.map(item=>item.y+item.height))).toBe(canvasHeight-20);
 await preview.getByRole('button',{name:'Apply layout',exact:true}).click();
 await expect(assistant).toContainText('Applied this workspace layout.');
 expect(await page.evaluate(()=>(window as any).assistantProviderCalls)).toBe(0);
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
 await openDesignWorkspace(page);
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

test('a selected click or open event can start a Still AI instruction with the sidebar closed',async({page})=>{
 const state=createInitialState(),workspace=state.workspaces.find(item=>item.name==='Design')!;
 const note=workspace.widgets.find(widget=>widget.type==='notes')!;
 note.title='My assignment';
 note.noteDocuments[0].title='My assignment';
 const files=workspace.widgets.find(widget=>widget.type==='files')!;
 note.placement={x:20,y:20,width:340,height:540};
 files.placement={x:385,y:20,width:520,height:540};
 workspace.widgets=[note,files];
 await page.setViewportSize({width:1440,height:1000});
 await mockAssistant(page);
 await page.addInitScript(state=>{
  localStorage.setItem('still-workspace-v2',JSON.stringify(state));
  localStorage.setItem('still-first-run-tutorial-v1','done');
  localStorage.setItem('still-assistant-share-workspace-image','false');
 },state);
 await page.goto('/design-preview.html');
 const base64=readFileSync('tests/fixtures/save-selection-citation.pdf').toString('base64');
 await page.evaluate(base64=>{
  const browser=window as any;
  const ipc=browser.__TAURI_INTERNALS__,original=ipc.invoke;
  browser.eventPrompts=[];
  ipc.invoke=async(command:string,args:any)=>{
   if(command==='files_list')return {rootName:'Course',location:'',truncated:false,
     entries:[{name:'Course.pdf',path:'Course.pdf',directory:false,size:300,blocked:false}]};
   if(command==='files_preview')return {mimeType:'application/pdf',base64};
   if(command!=='assistant_chat')return original(command,args);
   const prompt=args.request.messages.at(-1).text;
   browser.eventPrompts.push(prompt);
   return {intent:'chat',reply:`Handled ${prompt}`,layout:[],actions:[]};
  };
 },base64);
 const requests=()=>page.evaluate(()=>(window as any).eventPrompts as string[]);
 await openDesignWorkspace(page);
 const openAi=()=>page.evaluate(()=>window.dispatchEvent(new Event('still-open-assistant')));
 await openAi();
 const panel=page.locator('#ai-sidebar');
 const submit=async(instruction:string)=>{
  const input=panel.getByLabel('Message Still AI');
  await input.fill(instruction);
  await input.press('Enter');
 };
 const card=page.locator(`[data-widget-id="${note.id}"]`);
 await submit('When I click Note heading, check my work');
 await expect(panel.locator('.assistant-repeat')).toContainText('When you click Note heading');
 expect(await requests()).toEqual([]);
 await panel.getByRole('button',{name:'Close AI sidebar'}).click();
 await card.getByRole('textbox',{name:'Note heading'}).click();
 await expect.poll(requests).toEqual(['check my work']);
 await openAi();
 await expect(panel).toContainText('Handled check my work');
 await panel.getByRole('button',{name:'Stop watching',exact:true}).click();

 await submit('When I open My assignment, explain what to improve');
 await expect(panel.locator('.assistant-repeat')).toContainText('When you open My assignment');
 await card.getByRole('button',{name:'Minimize My assignment'}).click();
 expect(await requests()).toEqual(['check my work']);
 await card.getByRole('button',{name:'Restore My assignment'}).dblclick();
 await expect(panel).toContainText('Handled explain what to improve');
 expect(await requests()).toEqual(['check my work','explain what to improve']);
 await panel.getByRole('button',{name:'Stop watching',exact:true}).click();
 await submit('When Course.pdf is opened, identify the current file');
 await expect(panel.locator('.assistant-repeat')).toContainText('When you open Course.pdf');
 await page.getByRole('button',{name:'Preview file Course.pdf',exact:true}).click();
 await expect(panel).toContainText('Handled identify the current file');
 expect(await requests()).toEqual(['check my work','explain what to improve','identify the current file']);
});
