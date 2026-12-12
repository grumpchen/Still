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
  try{await operation();console.log('::notice::PASS '+name)}
  catch(error){
    // Do not expose WebView contents, provider errors, or request data.
    console.error('::error::FAIL '+name+' '+error.name+' at '+(error.stack?.match(/windows-ai-check.mjs:\d+/)?.[0]??'unknown'));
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
        if(window!==window.top)return;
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
    await check('manual UI control, AI Command created and persisted',()=>verifyAddition(async()=>{
      await page.keyboard.press('Control+k');
      await page.getByRole('button',{name:'Add a widget',exact:true}).click();
      await page.locator('dialog .gallery-item').filter({hasText:/^AI Command/}).click();
    }));
    // Count validated IPC results, not the wording of the reply. In the absence
    // of an Actions credential only the provider exchange is simulated.
    await page.addInitScript(simulated=>{
      if(window!==window.top)return;
      const original=window.fetch;
      const trace=window.__assistantTrace={turns:0,applied:false,writes:[]};
      const reply=value=>Response.json(value,{headers:{'Tauri-Response':'ok'}});
      function tool(id,name,input){
        const fn={name,arguments:JSON.stringify(input)};
        return reply({kind:'tool_calls',assistantMessage:{role:'assistant',
          tool_calls:[{id,type:'function',function:fn}]},calls:[{id,name,input}]});
      }
      window.fetch=async function(url,options){
        const ipc=typeof url==='string'&&/^https?:\/\/ipc\.localhost\//.test(url);
        const command=ipc?new URL(url).pathname.slice(1):null;
        if(command==='system_volume'&&options.body){
          const value=JSON.parse(options.body)?.percent;
          if(Number.isInteger(value))trace.writes.push(value);
        }
        if(!['assistant_configured','assistant_models','assistant_agent_turn'].includes(command)){
          return original.call(this,url,options);
        }
        const {provider,request}=JSON.parse(options.body);
        if(simulated&&provider==='deepseek'){
          if(command==='assistant_configured')return reply(true);
          if(command==='assistant_models')return reply(['deepseek-flash']);
        }
        if(command!=='assistant_agent_turn'||request?.provider!=='deepseek'||request.model!=='deepseek-flash'){
          return original.call(this,url,options);
        }
        if(!simulated){
          const response=await original.call(this,url,options);
          if(response.headers.get('Tauri-Response')==='ok')trace.turns++;
          return response;
        }
        trace.turns++;
        // Reproduce a previously observed unsupported success claim. The
        // independent endpoint read and native writes remain authoritative.
        if(trace.volumeCase)return reply({kind:'final',response:{intent:'chat',reply:'System volume set to 100%.',actions:[],layout:[]}});
        if(trace.turns===1)return tool('inspect','inspect_workspace',{});
        const last=JSON.parse(request.messages.at(-1).content);
        if(trace.turns===2)return tool('add','propose_workspace_action',{
          snapshotRevision:last.result.revision,action:{type:'add_widget',ids:['aiCommand']}
        });
        trace.applied=last.status==='succeeded'&&last.mutation==='applied';
        return reply({kind:'final',response:{intent:'chat',reply:'End of test.',actions:[],layout:[]}});
      };
    },!live);
    if(!live)console.log('::warning::No Actions key. Using simulated provider only. DeepSeek NOT TESTED.');
    await check((live?'Live DeepSeek Flash':'Simulated model')+' via formā AI, AI Command created and persisted',async()=>{
      await page.reload();
      await page.locator('button.topbar-ai-button:visible').first().press('Enter');
      await page.waitForFunction(()=>document.querySelector('#ai-model')?.value==='deepseek::deepseek-flash',null,{timeout:45000});
      await verifyAddition(async()=>{
        const before=await page.locator('.assistant-message.model').count();
        await page.locator('#ai-message').fill('Add one AI Command widget to this workspace.');
        await page.locator('#ai-sidebar .assistant-compose-footer button.primary').click();
        await page.waitForFunction(n=>document.querySelectorAll('.assistant-log[aria-busy="false"] .assistant-message.model').length>n,before,{timeout:90000});
        const trace=await page.evaluate(()=>window.__assistantTrace);
        console.log('::notice::Provider turns '+trace.turns+' simulated='+!live+' fixture receipt='+trace.applied);
        assert.ok(trace.turns>0);
        if(!live)assert.equal(trace.applied,true);
        assert.equal(await page.locator('.assistant-error:visible').count(),0);
      });
    });
    await check(initial?'AI volume clarification → 10 → 100 and restore':'AI volume clarification and unavailable endpoint error',async()=>{
      await page.reload();
      await page.locator('button.topbar-ai-button:visible').first().press('Enter');
      await page.waitForFunction(()=>document.querySelector('#ai-model')?.value==='deepseek::deepseek-flash');
      await page.evaluate(()=>{window.__assistantTrace.volumeCase=true});
      const send=async value=>{
        const n=await page.locator('.assistant-message.model').count();
        await page.locator('#ai-message').fill(value);
        await page.locator('#ai-sidebar .assistant-compose-footer button.primary').click();
        await page.waitForFunction(before=>document.querySelectorAll('.assistant-log[aria-busy="false"] .assistant-message.model').length>before,n,{timeout:45000});
      };
      try{
        await send('adjust the volume');
        assert.deepEqual(await page.evaluate(()=>window.__assistantTrace.writes),[]);
        assert.match(await page.locator('.assistant-message.model').last().innerText(),/volume.*100/i);
        await send('10');
        assert.deepEqual(await page.evaluate(()=>window.__assistantTrace.writes),[10]);
        if(!initial){
          await page.locator('.assistant-error:visible').first().waitFor();
          await assert.rejects(volume({}),/Windows audio output is unavailable/);
          return;
        }
        assert.equal((await volume({})).percent,10);
        await send('100');
        const writes=await page.evaluate(()=>window.__assistantTrace.writes);
        const actual=(await volume({})).percent;
        console.log('::notice::AI volume calls '+JSON.stringify(writes)+' readback '+actual);
        assert.deepEqual(writes,[10,100]);
        assert.equal(actual,100);
      }finally{
        if(initial){await volume(initial);assert.deepEqual(await volume({}),initial)}
      }
    });
  }
}finally{
  await browser?.close().catch(()=>{});
  app.kill();
}
