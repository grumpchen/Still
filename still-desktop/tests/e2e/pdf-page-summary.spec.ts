import {expect,test} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createInitialState} from '../../src/domain/workspaces.ts';
import {mockAssistant} from './helpers/mock-assistant';

test('the PDF page summary follows scrolling, skips unchanged pages and stops on request',async({page})=>{
  const state=createInitialState();
  const design=state.workspaces.find(workspace=>workspace.name==='Design')!;
  const filesWidget=design.widgets.find(widget=>widget.type==='files')!;
  filesWidget.placement={x:20,y:20,width:720,height:650};
  design.widgets=[filesWidget];
  await mockAssistant(page);
  await page.addInitScript(state=>{
    localStorage.setItem('still-workspace-v2',JSON.stringify(state));
    localStorage.setItem('still-first-run-tutorial-v1','done');
  },state);
  await page.goto('/design-preview.html');
  const requests:Array<{page:number;pageText:string}>=[];
  await page.exposeFunction('recordPdfSummary', (context:{page:number;pageText:string})=>{requests.push(context)});
  const base64=readFileSync('tests/fixtures/save-selection-citation.pdf').toString('base64');
  await page.evaluate(base64=>{
    const ipc=(window as any).__TAURI_INTERNALS__;
    const invoke=ipc.invoke;
    ipc.invoke=async (command:string,args:any)=>{
      if(command==='files_choose'||command==='files_list'){
        return {rootName:'Course',location:'',truncated:false,entries:[{name:'Course.pdf',path:'Course.pdf',directory:false,size:300,blocked:false}]};
      }
      if(command==='files_preview')return {mimeType:'application/pdf',base64};
      if(command==='assistant_chat'){
        const context=JSON.parse(args.request.context);
        await (window as any).recordPdfSummary(context);
        return {intent:'chat',reply:`Summary of page ${context.page}`,layout:[],actions:[]};
      }
      return invoke(command,args);
    };
  },base64);
  await page.getByRole('button',{name:'Show sidebar'}).click();
  await page.locator('.nav button').filter({hasText:'Design'}).click();
  const files=page.locator(`[data-widget-id="${filesWidget.id}"]`);
  await files.getByRole('button',{name:'Preview file Course.pdf'}).click();
  await expect(files.locator('[data-pdf-page="1"] canvas')).toBeVisible();
  await page.evaluate(()=>window.dispatchEvent(new Event('still-open-assistant')));
  const chat=page.getByRole('complementary',{name:'AI assistant'});
  await chat.getByLabel('Message Still AI').fill("summarize the page i m on every 5 second");
  await chat.getByRole('button',{name:'Send',exact:true}).click();
  await expect(chat).toContainText('Automatic PDF summaries started.');
  const summary=files.getByRole('region',{name:'Automatic PDF summaries'});
  await expect(summary.getByRole('status')).toContainText('Summary of page 1');
  await expect.poll(()=>requests.map(request=>request.page)).toEqual([1]);
  expect(requests[0].pageText).not.toContain('recipient must retain records');

  const preview=files.locator('.pdf-keyword-view');
  await preview.evaluate(element=>{
    const target=element.querySelector<HTMLElement>('[data-pdf-page="2"]')!;
    element.scrollTop=target.getBoundingClientRect().top-element.getBoundingClientRect().top+element.scrollTop;
  });
  await expect(summary.getByRole('status')).toContainText('Summary of page 2',{timeout:8_000});
  expect(requests.map(request=>request.page)).toEqual([1,2]);
  expect(requests[1].pageText).toContain('recipient must retain records');
  await page.waitForTimeout(5200);
  expect(requests.map(request=>request.page)).toEqual([1,2]);

  await summary.getByRole('button',{name:'Stop',exact:true}).click();
  await expect(summary).toHaveCount(0);
});
