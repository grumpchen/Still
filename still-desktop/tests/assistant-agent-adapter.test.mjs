import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {mockIPC,clearMocks} from '@tauri-apps/api/mocks';
import {runProviderAgent} from '../src/platform/assistant.ts';
import {createStillWorkspaceToolRegistry} from '../src/domain/assistantTools.ts';

test('workspace inspection attaches a screenshot to the next agent request',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const requests=[];let captures=0;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC((command,args)=>{
   assert.equal(command,'assistant_agent_turn');requests.push(args.request);
   if(requests.length===1)return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'inspect-1',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},calls:[{id:'inspect-1',name:'inspect_workspace',input:{}}]};
   return {kind:'final',response:{intent:'chat',reply:'I can see it.',layout:[],actions:[]}};
  },{shouldMockEvents:true});
  const registry=createStillWorkspaceToolRegistry({getSnapshot:()=>({workspace:{id:'study',widgets:[],groups:[]},savedTrayItems:[],workspaces:[],revision:'1'}),validate(){},validateIntent(){},execute:async()=>''});
  await runProviderAgent({provider:'openai',model:'gpt-test',sessionId:'study',messages:[{role:'user',content:'What is on my workspace?'}],toolRegistry:registry,captureImage:async()=>{captures++;return '/9j/AA=='}});
  assert.equal(requests[0].image,undefined);
  assert.equal(requests[1].image,'/9j/AA==');
  assert.equal(captures,1);
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('a screenshot capture failure is reported instead of being presented as a successful inspection',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let requests=0;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC((command)=>{
   assert.equal(command,'assistant_agent_turn');requests++;
   if(requests===1)return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'inspect-1',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},calls:[{id:'inspect-1',name:'inspect_workspace',input:{}}]};
   return {kind:'final',response:{intent:'chat',reply:'The screenshot is unavailable.',layout:[],actions:[]}};
  },{shouldMockEvents:true});
  const registry=createStillWorkspaceToolRegistry({getSnapshot:()=>({workspace:{id:'study',widgets:[],groups:[]},savedTrayItems:[],workspaces:[],revision:'1'}),validate(){},validateIntent(){},execute:async()=>''});
  await assert.rejects(runProviderAgent({provider:'openai',model:'gpt-test',sessionId:'study',messages:[{role:'user',content:'What is on my workspace?'}],toolRegistry:registry,captureImage:async()=>{throw new Error('Screenshot failed. Turn off screenshot sharing and send again.')}}),/Screenshot failed/);
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('stopping a provider turn prevents a late tool call from running',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom;
 const globals={window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}};
 const old=new Map(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 try{
  for(const [key,value] of Object.entries(globals))Object.defineProperty(globalThis,key,{configurable:true,value});
  let started,finish;
  const waiting=new Promise(resolve=>{started=resolve});
  const providerResponse=new Promise(resolve=>{finish=resolve});
  const commands=[];
  mockIPC((command,args)=>{
   commands.push({command,requestId:args.requestId});
   if(command==='assistant_agent_turn'){started();return providerResponse}
  },{shouldMockEvents:true});
  const controller=new AbortController();
  let inspections=0;
  const turn=runProviderAgent({provider:'deepseek',model:'deepseek-flash',sessionId:'study',signal:controller.signal,messages:[{role:'user',content:'Inspect the workspace.'}],inspectWorkspace:()=>{inspections++;return {widgets:[]}}});
  await waiting;
  controller.abort();
  await assert.rejects(turn,{name:'AbortError'});
  finish({kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'late-inspect',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},calls:[{id:'late-inspect',name:'inspect_workspace',input:{}}]});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(inspections,0);
  assert.deepEqual(commands.map(item=>item.command),['assistant_begin_request','assistant_agent_turn','assistant_cancel_request']);
  assert.ok(commands[0].requestId);
  assert.ok(commands.every(item=>item.requestId===commands[0].requestId));
 }finally{
  clearMocks();dom.window.close();
  for(const [key,descriptor] of old){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('agent adapter sends the actual current read result back before parsing a proposal',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const requests=[];let currentWorkspace={id:'study',revision:1,widgets:[]};
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC((command,args)=>{
   assert.equal(command,'assistant_agent_turn');requests.push(args.request);
   if(requests.length===1){currentWorkspace={id:'study',revision:2,widgets:[{id:'notes-1'}]};return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'inspect-1',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},calls:[{id:'inspect-1',name:'inspect_workspace',input:{}}]}}
   return {kind:'final',response:{intent:'workspace_action',reply:'Suggested a change for review.',layout:[],actions:[{type:'restore',ids:['notes-1']}]}};
  },{shouldMockEvents:true});
  const result=await runProviderAgent({provider:'openai',model:'gpt-test',sessionId:'study',messages:[{role:'user',content:'Restore my notes widget.'}],inspectWorkspace:()=>currentWorkspace});
  assert.equal(requests.length,2,'the provider receives a second turn after tool execution');
  assert.equal(requests[1].messages.at(-1).role,'tool');
  assert.equal(requests[1].messages.at(-1).tool_call_id,'inspect-1');
  assert.deepEqual(JSON.parse(requests[1].messages.at(-1).content),{status:'succeeded',mutation:'none',result:{id:'study',revision:2,widgets:[{id:'notes-1'}]}});
  assert.equal(result.status,'final');
  assert.deepEqual(result.response.actions,[{type:'restore',ids:['notes-1']}]);
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('ChatGPT plan uses its own native transport and resumes with opaque reasoning and the real tool result',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const reasoning=[{id:'rs_test',encrypted_content:'opaque'}];
 let turns=0;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC((command,{request})=>{
   assert.equal(command,'chatgpt_plan_agent_turn');
   assert.equal(request.provider,'openai');
   if(++turns===1)return {
    kind:'tool_calls',
    assistantMessage:{role:'assistant',plan_reasoning:reasoning,tool_calls:[{id:'call_1',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},
    calls:[{id:'call_1',name:'inspect_workspace',input:{}}]
   };
   assert.deepEqual(request.messages.at(-2).plan_reasoning,reasoning);
   assert.deepEqual(JSON.parse(request.messages.at(-1).content),{status:'succeeded',mutation:'none',result:{widgets:[]}});
   return {kind:'final',response:{intent:'chat',reply:'The workspace is empty.',layout:[],actions:[]}};
  },{shouldMockEvents:true});
  const result=await runProviderAgent({provider:'chatgpt',model:'gpt-6.1-sol',sessionId:'study',messages:[{role:'user',content:'What widgets are open?'}],inspectWorkspace:()=>({widgets:[]})});
  assert.equal(turns,2);
  assert.equal(result.status,'final');
  assert.equal(result.response.reply,'The workspace is empty.');
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('Notes tool stays gated until approval and resumes with the actual app receipt',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const requests=[];let validations=0,executions=0;
 const snapshot={revision:'revision-1',workspace:{id:'study',name:'Study',widgets:[],groups:[]},savedTrayItems:[],workspaces:[{id:'study',name:'Study'}]};
 const registry=createStillWorkspaceToolRegistry({getSnapshot:()=>snapshot,validate(_snapshot,actions){validations++;assert.deepEqual(actions,[{type:'add_widget',ids:['notes']}])},execute(){executions++;return 'Added a Notes widget (Notes 2).'}});
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC((command,args)=>{
   assert.equal(command,'assistant_agent_turn');const request=args.request;requests.push(request);assert.equal(request.enable_add_widget_tool,true);assert.equal(request.enable_safe_workspace_action_tool,false,'safe actions remain separately disabled by default');
   if(requests.length===1)return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'inspect-1',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},calls:[{id:'inspect-1',name:'inspect_workspace',input:{}}]};
   if(requests.length===2){const inspection=JSON.parse(request.messages.at(-1).content).result;assert.equal(inspection.revision,'revision-1');return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'add-1',type:'function',function:{name:'add_widget',arguments:JSON.stringify({widgetType:'notes',snapshotRevision:inspection.revision})}}]},calls:[{id:'add-1',name:'add_widget',input:{widgetType:'notes',snapshotRevision:inspection.revision}}]}}
   const receipt=JSON.parse(request.messages.at(-1).content);assert.deepEqual(receipt,{status:'succeeded',mutation:'applied',result:{receipt:'Added a Notes widget (Notes 2).'}});return {kind:'final',response:{intent:'chat',reply:'Added a Notes widget (Notes 2).',layout:[],actions:[]}};
  },{shouldMockEvents:true});
  const pending=await runProviderAgent({provider:'openai',model:'gpt-test',sessionId:'study',messages:[{role:'user',content:'Please add a Notes widget.'}],toolRegistry:registry,legacyNotesTool:true});
  assert.equal(pending.status,'awaiting_confirmation');assert.equal(executions,0,'provider proposal does not mutate workspace');assert.equal(validations,1);
  const approval=await pending.approve();assert.deepEqual(approval.execution,{status:'succeeded',mutation:'applied',result:{receipt:'Added a Notes widget (Notes 2).'}});assert.equal(executions,1);
  const resumed=await approval.resume();assert.equal(resumed.status,'final');assert.equal(resumed.response.reply,'Added a Notes widget (Notes 2).');assert.equal(requests.length,3);
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('safe minimize action remains separate opt-in, reviewed, and resumed with the exact receipt',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const widget={id:'notes-1',type:'notes',title:'Notes',instanceNumber:1,minimized:false,tagColor:null,noteDocuments:[]};
 const snapshot={revision:'revision-minimize',workspace:{id:'study',name:'Study',widgets:[widget],groups:[]},savedTrayItems:[],workspaces:[{id:'study',name:'Study'}]};
 const registry=createStillWorkspaceToolRegistry({getSnapshot:()=>snapshot,validate(_snapshot,actions){assert.deepEqual(actions,[{type:'minimize',ids:['notes-1']}])},validateIntent(_snapshot,actions){assert.equal(actions[0].type,'minimize')},execute(){return 'Minimized Notes.'}});
 const requests=[];
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC((command,args)=>{assert.equal(command,'assistant_agent_turn');const request=args.request;requests.push(request);assert.equal(request.enable_add_widget_tool,false);assert.equal(request.enable_safe_workspace_action_tool,true);if(requests.length===1)return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'inspect-1',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},calls:[{id:'inspect-1',name:'inspect_workspace',input:{}}]};if(requests.length===2){const inspected=JSON.parse(request.messages.at(-1).content).result;return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'action-1',type:'function',function:{name:'propose_workspace_action',arguments:JSON.stringify({snapshotRevision:inspected.revision,action:{type:'minimize',ids:['notes-1']}})}}]},calls:[{id:'action-1',name:'propose_workspace_action',input:{snapshotRevision:inspected.revision,action:{type:'minimize',ids:['notes-1']}}}]}}assert.deepEqual(JSON.parse(request.messages.at(-1).content),{status:'succeeded',mutation:'applied',result:{receipt:'Minimized Notes.'}});return {kind:'final',response:{intent:'chat',reply:'Minimized Notes.',layout:[],actions:[]}}},{shouldMockEvents:true});
  const pending=await runProviderAgent({provider:'openai',model:'gpt-test',sessionId:'study',messages:[{role:'user',content:'Minimize Notes.'}],toolRegistry:registry,enableSafeWorkspaceActionTool:true});
  assert.equal(pending.status,'awaiting_confirmation');assert.equal(pending.proposal.kind,'workspace_action');
  const approval=await pending.approve();assert.deepEqual(approval.execution,{status:'succeeded',mutation:'applied',result:{receipt:'Minimized Notes.'}});
  const resumed=await approval.resume();assert.equal(resumed.status,'final');assert.equal(resumed.response.reply,'Minimized Notes.');assert.equal(requests.length,3);
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('safe action approval refuses a stale workspace and rejects the model success claim',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let revision='revision-minimize',executions=0;const widget={id:'notes-1',type:'notes',title:'Notes',instanceNumber:1,minimized:false,tagColor:null,noteDocuments:[]};
 const registry=createStillWorkspaceToolRegistry({getSnapshot:()=>({revision,workspace:{id:'study',name:'Study',widgets:[widget],groups:[]},savedTrayItems:[],workspaces:[{id:'study',name:'Study'}]}),validate(){},validateIntent(){},execute(){executions++;return 'Minimized Notes.'}});
 let requests=0;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC((_command,args)=>{requests++;const request=args.request;if(requests===1)return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'inspect-1',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},calls:[{id:'inspect-1',name:'inspect_workspace',input:{}}]};if(requests===2){const inspected=JSON.parse(request.messages.at(-1).content).result;return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'action-1',type:'function',function:{name:'propose_workspace_action',arguments:JSON.stringify({snapshotRevision:inspected.revision,action:{type:'minimize',ids:['notes-1']}})}}]},calls:[{id:'action-1',name:'propose_workspace_action',input:{snapshotRevision:inspected.revision,action:{type:'minimize',ids:['notes-1']}}}]}}return {kind:'final',response:{intent:'workspace_action',reply:'Minimized Notes.',layout:[],actions:[]}}},{shouldMockEvents:true});
  const pending=await runProviderAgent({provider:'openai',model:'gpt-test',sessionId:'study',messages:[{role:'user',content:'Minimize Notes.'}],toolRegistry:registry,enableSafeWorkspaceActionTool:true});assert.equal(pending.status,'awaiting_confirmation');
  revision='revision-changed';const approval=await pending.approve();assert.equal(approval.execution.status,'failed');assert.equal(approval.execution.mutation,'none');assert.equal(executions,0);
  await assert.rejects(()=>approval.resume(),/could not complete the reviewed workspace action/i);assert.equal(requests,3);
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('agent adapter stops before sending oversized workspace data to the provider',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let providerRequests=0;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC(()=>{providerRequests++;return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'inspect-1',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},calls:[{id:'inspect-1',name:'inspect_workspace',input:{}}]}},{shouldMockEvents:true});
  await assert.rejects(()=>runProviderAgent({provider:'openai',model:'gpt-test',sessionId:'study',messages:[{role:'user',content:'Inspect workspace.'}],inspectWorkspace:()=>({notes:'x'.repeat(31_000)})}),/workspace context is too large/);
  assert.equal(providerRequests,1,'no oversized tool result is sent in a follow-up provider request');
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('agent adapter rejects a final proposal when inspected workspace state is stale',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let providerRequests=0;const currentWorkspace={revision:2};
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC(()=>{providerRequests++;if(providerRequests===1)return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'inspect-1',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},calls:[{id:'inspect-1',name:'inspect_workspace',input:{}}]};currentWorkspace.revision=3;return {kind:'final',response:{intent:'workspace_action',reply:'Suggested.',layout:[],actions:[{type:'restore',ids:['notes-1']}]}}},{shouldMockEvents:true});
  await assert.rejects(()=>runProviderAgent({provider:'openai',model:'gpt-test',sessionId:'study',messages:[{role:'user',content:'Inspect workspace.'}],inspectWorkspace:()=>({revision:2}),validateWorkspace:()=>{if(currentWorkspace.revision!==2)throw new Error('The workspace changed while the agent was responding. Nothing was applied; try again.')}}),/workspace changed/);
  assert.equal(providerRequests,2,'the provider final turn was received, then the stale-state guard rejected its proposal');
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('agent adapter rejects a provider claim after workspace inspection failed',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let providerRequests=0;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC(()=>{providerRequests++;if(providerRequests===1)return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'inspect-1',type:'function',function:{name:'inspect_workspace',arguments:'{}'}}]},calls:[{id:'inspect-1',name:'inspect_workspace',input:{}}]};return {kind:'final',response:{intent:'chat',reply:'The Notes widget is present.',layout:[],actions:[]}}},{shouldMockEvents:true});
  await assert.rejects(()=>runProviderAgent({provider:'openai',model:'gpt-test',sessionId:'study',messages:[{role:'user',content:'Is Notes open?'}],inspectWorkspace:()=>{throw new Error('workspace changed')}}),/could not inspect the workspace/);
  assert.equal(providerRequests,2,'the adapter rejects the provider response instead of accepting its claim');
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('Gemini preserves native content and thought signatures through inspect, review, and resume rounds',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const requests=[];let executions=0;
 const snapshot={revision:'gemini-revision',workspace:{id:'study',name:'Study',widgets:[],groups:[]},savedTrayItems:[],workspaces:[{id:'study',name:'Study'}]};
 const registry=createStillWorkspaceToolRegistry({getSnapshot:()=>snapshot,validate(){},execute(){executions++;return 'Added Notes.'}});
 const inspectContent={role:'model',parts:[{functionCall:{name:'inspect_workspace',args:{},id:'gemini-inspect'}},{text:'checking workspace',thoughtSignature:'opaque-signature-1'}]};
 const addContent={role:'model',parts:[{functionCall:{name:'add_widget',args:{widgetType:'notes',snapshotRevision:'gemini-revision'},id:'gemini-add'}},{text:'proposal ready',thoughtSignature:'opaque-signature-2'}]};
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC((command,args)=>{
   assert.equal(command,'assistant_agent_turn');const request=args.request;requests.push(request);assert.equal(request.provider,'gemini');assert.equal(request.enable_add_widget_tool,true);assert.equal(request.enable_safe_workspace_action_tool,false);
   if(requests.length===1)return {kind:'tool_calls',assistantMessage:{role:'assistant',gemini_content:inspectContent},calls:[{id:'gemini-inspect',name:'inspect_workspace',input:{}}]};
   if(requests.length===2){assert.deepEqual(request.messages.at(-2),{role:'assistant',gemini_content:inspectContent});const inspected=JSON.parse(request.messages.at(-1).content).result;assert.equal(inspected.revision,'gemini-revision');return {kind:'tool_calls',assistantMessage:{role:'assistant',gemini_content:addContent},calls:[{id:'gemini-add',name:'add_widget',input:{widgetType:'notes',snapshotRevision:inspected.revision}}]};}
   assert.deepEqual(request.messages.at(-2),{role:'assistant',gemini_content:addContent});assert.deepEqual(request.messages.at(-1),{role:'tool',tool_call_id:'gemini-add',content:JSON.stringify({status:'succeeded',mutation:'applied',result:{receipt:'Added Notes.'}})});return {kind:'final',response:{intent:'chat',reply:'Added Notes.',layout:[],actions:[]}};
  },{shouldMockEvents:true});
  const pending=await runProviderAgent({provider:'gemini',model:'gemini-test',sessionId:'study',messages:[{role:'user',content:'Add Notes.'}],toolRegistry:registry,legacyNotesTool:true});
  assert.equal(pending.status,'awaiting_confirmation');assert.equal(executions,0);assert.equal(requests[1].messages.at(-2).gemini_content.parts[1].thoughtSignature,'opaque-signature-1');
  const approved=await pending.approve();assert.deepEqual(approved.execution,{status:'succeeded',mutation:'applied',result:{receipt:'Added Notes.'}});assert.equal(executions,1);
  const outcome=await approved.resume();assert.equal(outcome.status,'final');assert.equal(outcome.response.reply,'Added Notes.');assert.equal(requests.length,3);
 }finally{
  clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('explicit assistant memory is separately advertised, approved once, and resumed with the exact storage receipt',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const requests=[],data=new Map();let validationCalls=0;
 const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
 const registry=createStillWorkspaceToolRegistry({enableAssistantMemoryTool:true,getSnapshot:()=>({revision:'r1',workspace:{id:'study',name:'Study',widgets:[],groups:[]},savedTrayItems:[],workspaces:[{id:'study',name:'Study'}]}),validate(){},validateIntent(){},execute(){return 'unused'},memoryStorage:storage,validateMemoryIntent:text=>{validationCalls++;assert.equal(text,'I prefer concise answers.')}});
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC((command,args)=>{assert.equal(command,'assistant_agent_turn');const request=args.request;requests.push(request);assert.equal(request.provider,'gemini');assert.equal(request.enable_assistant_memory_tool,true);if(requests.length===1)return {kind:'tool_calls',assistantMessage:{role:'assistant',gemini_content:{role:'model',parts:[{functionCall:{name:'propose_assistant_memory',args:{text:'I prefer concise answers.'},id:'memory-call'}},{text:'proposal',thoughtSignature:'memory-signature'}]}},calls:[{id:'memory-call',name:'propose_assistant_memory',input:{text:'I prefer concise answers.'}}]};assert.deepEqual(JSON.parse(request.messages.at(-1).content),{status:'succeeded',mutation:'applied',result:{receipt:'Saved this item to local assistant memory.',entry:JSON.parse(data.get('still-assistant-memory-v1'))[0]}});return {kind:'final',response:{intent:'chat',reply:'Saved that preference.',layout:[],actions:[]}}},{shouldMockEvents:true});
  const pending=await runProviderAgent({provider:'gemini',model:'gemini-test',sessionId:'study',messages:[{role:'user',content:'Please remember: I prefer concise answers.'}],toolRegistry:registry,enableAssistantMemoryTool:true});
  assert.equal(pending.status,'awaiting_confirmation');assert.deepEqual(pending.proposal,{kind:'assistant_memory',text:'I prefer concise answers.'});assert.equal(validationCalls,1);assert.equal(data.size,0,'proposal did not write local storage');
  const approved=await pending.approve();assert.equal(approved.execution.status,'succeeded');assert.equal(validationCalls,2);assert.equal(approved.execution.result.entry.text,'I prefer concise answers.');
  const outcome=await approved.resume();assert.equal(outcome.status,'final');assert.equal(requests.length,2);assert.deepEqual(requests[1].messages.at(-2).gemini_content.parts[1].thoughtSignature,'memory-signature');
 }finally{clearMocks();dom.window.close();for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}}
});

test('memory storage failure returns an uncertain receipt and is not resumed as success',async()=>{
 const dom=new JSDOM('',{url:'http://localhost'}),{window}=dom,old=new Map();for(const key of ['window','document','navigator','__TAURI_INTERNALS__'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let calls=0;const registry=createStillWorkspaceToolRegistry({enableAssistantMemoryTool:true,getSnapshot:()=>({revision:'r1',workspace:{id:'study',name:'Study',widgets:[],groups:[]},savedTrayItems:[],workspaces:[]}),validate(){},validateIntent(){},execute(){return 'unused'},memoryStorage:{getItem:()=>null,setItem(){throw new Error('storage blocked')}},validateMemoryIntent(){}});
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,__TAURI_INTERNALS__:{}}))Object.defineProperty(globalThis,key,{configurable:true,value});
  mockIPC(()=>{calls++;return {kind:'tool_calls',assistantMessage:{role:'assistant',tool_calls:[{id:'memory-call',type:'function',function:{name:'propose_assistant_memory',arguments:'{"text":"I prefer concise answers."}'}}]},calls:[{id:'memory-call',name:'propose_assistant_memory',input:{text:'I prefer concise answers.'}}]}},{shouldMockEvents:true});
  const pending=await runProviderAgent({provider:'openai',model:'test',sessionId:'study',messages:[{role:'user',content:'Remember I prefer concise answers.'}],toolRegistry:registry,enableAssistantMemoryTool:true});assert.equal(pending.status,'awaiting_confirmation');
  const approved=await pending.approve();assert.deepEqual(approved.execution,{status:'failed',mutation:'unknown',error:'formā could not confirm whether the memory was saved. Check local assistant memory before retrying.'});assert.equal(calls,1,'failed storage execution is not sent back for a provider success claim');
 }finally{clearMocks();dom.window.close();for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}}
});
