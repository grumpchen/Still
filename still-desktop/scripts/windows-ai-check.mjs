// Disposable GitHub-hosted Windows VM only. Never retain browser or provider logs.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from '@playwright/test';

assert.equal(process.platform,'win32');
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted');
const live=Boolean(process.env.DEEPSEEK_API_KEY);
const portProbe=createServer().listen(0,'127.0.0.1');
await once(portProbe,'listening');
const {port}=portProbe.address();
await new Promise(done=>portProbe.close(done));
const target='http://127.0.0.1:'+port;
const app=spawn(resolve(process.argv[2]),[],{
  env:{...process.env,STILL_TEST_CDP_PORT:String(port)},stdio:'ignore'
});
let browser, page;
async function check(name, operation){
  try{await operation();console.log('PASS',name)}
  catch(error){
    // Do not expose WebView contents, provider errors, or request data.
    console.error('FAIL',name,error.name,error.stack?.split('\n').find(s=>s.includes('windows-ai-check.mjs'))?.trim()??'');
    process.exitCode=1;
  }
}
const volume=patch=>page.evaluate(params=>window.__TAURI_INTERNALS__.invoke('system_volume',params),patch);
const readState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('still-workspace-v2')));
const widgetIndex=state=>state.workspaces.flatMap(ws=>ws.widgets.map(w=>({id:w.id,owner:ws.id,type:w.type})));
try{
  await check('WebView2 startup',async()=>{
    for(let attempt=0;attempt<90;attempt++){
      assert.equal(app.exitCode,null);
      if(await fetch(target+'/json/version',{signal:AbortSignal.timeout(1500)}).then(r=>r.ok).catch(()=>false))break;
      await delay(500);
    }
    browser=await chromium.connectOverCDP(target,{timeout:10000});
    for(let attempt=0;attempt<60&&!page;attempt++){
      page=browser.contexts().flatMap(c=>c.pages()).find(p=>/^https?:\/\/tauri\.localhost\/design-preview\.html/.test(p.url()));
      if(!page)await delay(250);
    }
    assert.ok(page);
    page.setDefaultTimeout(15000);
    await page.waitForFunction(()=>localStorage.getItem('still-workspace-v2')!==null);
  });
  if(page){
    await check('native volume rejects out-of-range writes',async()=>{
      await assert.rejects(volume({percent:101}),/Volume must be between 0 and 100/);
    });
    const initial=await volume({}).catch(reason=>{
      if(!String(reason).includes('Windows audio output is unavailable'))throw reason;
      console.log('::warning::No default Windows audio output. Volume write and restore NOT TESTED.');
      return null;
    });
    if(initial)await check('native volume 10, 100 and restore',async()=>{
      try{
        for(const percent of [10,100]){
          await volume({percent});
          const actual=await volume({});
          console.log('Volume readback',actual.percent);
          assert.equal(actual.percent,percent);
        }
      }finally{
        await volume(initial);
        assert.deepEqual(await volume({}),initial);
      }
    });
    await check('activate Study test workspace',async()=>{
      await page.addInitScript(()=>{
        localStorage.setItem('still-first-run-tutorial-v1','done');
        localStorage.setItem('still-assistant-model','deepseek::deepseek-flash');
        const state=JSON.parse(localStorage.getItem('still-workspace-v2'));
        state.activeId=state.workspaces.find(ws=>ws.role==='study').id;
        localStorage.setItem('still-workspace-v2',JSON.stringify(state));
      });
      await page.reload();
      await page.locator('.workspace-surface:not([hidden]) [data-widget-id]').first().waitFor();
    });
    async function verifyAddition(create){
      const before=await readState();
      const old=widgetIndex(before);
      assert.equal(before.workspaces.find(w=>w.id===before.activeId).role,'study');
      await create();
      await page.waitForFunction(ids=>JSON.parse(localStorage.getItem('still-workspace-v2')).workspaces.some(ws=>
        ws.widgets.some(w=>!ids.includes(w.id))),old.map(w=>w.id),{timeout:60000});
      const after=widgetIndex(await readState());
      const added=after.filter(w=>!old.some(o=>o.id===w.id));
      assert.equal(added.length,1);
      assert.equal(added[0].type,'aiCommand');
      assert.equal(added[0].owner,before.activeId);
      assert.deepEqual(after.filter(w=>w.id!==added[0].id),old);
      const widget=page.locator('[data-widget-id="'+added[0].id+'"] .ai-command-widget');
      await widget.waitFor();
      await page.reload();
      await widget.waitFor();
      assert.deepEqual(widgetIndex(await readState()),after);
    }
    if(live)await check('DeepSeek Flash via formā AI, AI Command created and persisted',async()=>{
      await verifyAddition(async()=>{
        await page.locator('button.topbar-ai-button:visible').first().click();
        await page.waitForFunction(()=>document.querySelector('#ai-model')?.value==='deepseek::deepseek-flash',null,{timeout:45000});
        await page.locator('#ai-message').fill('Add one AI Command widget to this workspace.');
        await page.locator('#ai-sidebar .assistant-compose-footer button.primary').click();
        await page.waitForFunction(()=>document.querySelector('.assistant-log[aria-busy="false"] .assistant-message.model')!==null,null,{timeout:90000});
      });
    });
    else console.log('::warning::Runner has no DeepSeek key. Live model NOT TESTED.');
    await check('manual UI control, AI Command created and persisted',()=>verifyAddition(async()=>{
      await page.keyboard.press('Control+k');
      await page.getByRole('button',{name:'Add a widget',exact:true}).click();
      await page.locator('dialog .gallery-item').filter({hasText:/^AI Command/}).click();
    }));
  }
}finally{
  await browser?.close().catch(()=>{});
  app.kill();
}
