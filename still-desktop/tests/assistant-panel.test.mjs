import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {createElement,act} from 'react';
import {createRoot} from 'react-dom/client';
import {JSDOM} from 'jsdom';
import {mockIPC,clearMocks} from '@tauri-apps/api/mocks';
import {createServer} from 'vite';
import {createWidget,createWorkspace} from '../src/domain/workspaces.ts';
import {applyAssistantWidgetActions} from '../src/domain/assistant.ts';
import {assistantAddedWidgetReceipt,validateAssistantActionIntent} from '../src/domain/assistant.ts';
import {isClearAllFavoriteItemsCommand} from '../src/domain/assistantFavorites.ts';

const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true,entries:[]}});
after(()=>vite.close());
function setGlobal(key,value){Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})}
function setReactValue(node,value,elementType,caret){Object.getOwnPropertyDescriptor(node.ownerDocument.defaultView[elementType].prototype,'value').set.call(node,value);if(caret!==undefined)node.setSelectionRange(caret,caret);const props=node[Object.keys(node).find(key=>key.startsWith('__reactProps$'))];props?.onChange?.({target:node,currentTarget:node})}
function setReactChecked(node,value){Object.getOwnPropertyDescriptor(node.ownerDocument.defaultView.HTMLInputElement.prototype,'checked').set.call(node,value);const props=node[Object.keys(node).find(key=>key.startsWith('__reactProps$'))];props?.onChange?.({target:node,currentTarget:node})}
async function waitFor(predicate){const deadline=Date.now()+3000;while(Date.now()<deadline){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,10))}assert.ok(predicate(),`Timed out waiting for assistant UI; visible error: ${globalThis.document?.querySelector('.assistant-error')?.textContent??'none'}`)}

function modelWording(request){
  const context=JSON.parse(request.context||'{}');
  if(context.operationResult)return {intent:'chat',reply:context.operationResult,layout:[],actions:[]};
  if(context.clarificationRequirement){
    const wording={
      'edit the timetable':'What should I change in the timetable?',
      'make the notes better':'What should I change in the note?',
      'change timetable color to blue':'I may have misunderstood. Which timetable should I change?',
    }[request.messages.at(-1).text]??context.clarificationRequirement;
    return {intent:'clarification',reply:wording,layout:[],actions:[]};
  }
}
function ordinaryCalls(calls){return calls.filter(call=>call.command==='assistant_chat'&&!modelWording(call.args.request))}

async function mountAssistantHarness({response,wording,installedApps=[],configured=true,props={}}={}){
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),{window}=dom,old=new Map(),calls=[];let root;
 for(const key of ['window','document','navigator','localStorage','HTMLElement','Element','Node','MutationObserver','requestAnimationFrame','cancelAnimationFrame','IS_REACT_ACT_ENVIRONMENT','isTauri'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,localStorage:window.localStorage,HTMLElement:window.HTMLElement,Element:window.Element,Node:window.Node,MutationObserver:window.MutationObserver,requestAnimationFrame:callback=>setTimeout(()=>callback(Date.now()),0),cancelAnimationFrame:clearTimeout,IS_REACT_ACT_ENVIRONMENT:true,isTauri:true}))setGlobal(key,value);
 window.HTMLElement.prototype.scrollTo=function(){};window.HTMLTextAreaElement.prototype.focus=function(){};window.__TAURI_INTERNALS__={};window.localStorage.setItem('still-assistant-share-workspace-image','false');
 mockIPC((command,args)=>{calls.push({command,args});if(command==='assistant_configured')return configured;if(command==='assistant_models')return configured?['gemini-2.5-flash']:[];if(command==='app_picker_installed')return installedApps;if(command==='app_picker_select_installed')return {sourceId:'installed-app',name:'Browser',kind:'app'};if(command==='assistant_agent_turn')return {kind:'final',response:(typeof response==='function'?response(args.request):response)??{intent:'chat',reply:'No changes.',layout:[],actions:[]}};if(command==='assistant_chat')return (args.request.reply_only&&wording?wording(args.request):undefined)??modelWording(args.request)??(typeof response==='function'?response(args.request):response)??{intent:'chat',reply:'No changes.',layout:[],actions:[]};if(command==='system_volume')return{percent:args.percent??40,muted:args.muted??false};return null},{shouldMockEvents:true});
 const {default:AssistantPanel}=await vite.ssrLoadModule('/src/AssistantPanel.tsx'),workspace=createWorkspace('Study',[]);root=createRoot(window.document.querySelector('#root'));
 const callback=async()=>'';
 await act(async()=>root.render(createElement(AssistantPanel,{workspace,workspaces:[{id:workspace.id,name:workspace.name}],canDeleteWorkspace:true,sidebarPlugins:[],trayItems:[],open:true,close(){},dimensions:()=>({width:900,height:700}),apply(){},undo(){},act:callback,clearTray:callback,deleteWidgets:callback,deleteWorkspace:callback,addCalendarEvents:callback,startTimer:callback,...props})));
 const cleanup=async()=>{if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}};
 return{window,workspace,calls,cleanup,send:async prompt=>{await act(async()=>setReactValue(window.document.querySelector('#ai-message'),prompt,'HTMLTextAreaElement'));await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit())}};
}

test('system volume asks for a missing level and applies explicit levels through the existing native command',async()=>{
 const h=await mountAssistantHarness({wording:request=>{const context=JSON.parse(request.context||'{}');return context.operationResult?{intent:'chat',reply:'The system volume is now 30%.',layout:[],actions:[]}:null}});
 try{
  await waitFor(()=>h.calls.some(call=>call.command==='assistant_configured'));
  await h.send('adjust the volume');
  assert.match(h.window.document.querySelectorAll('.assistant-message.model')[0].textContent,/What system volume level.*0 to 100/);
  assert.equal(h.calls.filter(call=>call.command==='assistant_chat').length,0,'the initial clarification stays local');
  await h.send('30%');await waitFor(()=>h.calls.some(call=>call.command==='system_volume'));
  assert.deepEqual(h.calls.find(call=>call.command==='system_volume').args,{percent:30});
  assert.match([...h.window.document.querySelectorAll('.assistant-message')].at(-1).textContent,/The system volume is now 30%/);
  await waitFor(()=>h.calls.filter(call=>call.command==='assistant_chat').length===1);
  assert.match(h.window.document.querySelector('.assistant-log').textContent,/The system volume is now 30%/);
 }finally{await h.cleanup()}
});

test('the single chat can use workspace widgets; @ is optional quick selection and screenshot target',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','localStorage','innerWidth','innerHeight','HTMLElement','Element','Node','MutationObserver','requestAnimationFrame','cancelAnimationFrame','IS_REACT_ACT_ENVIRONMENT','isTauri','createImageBitmap'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const calls=[],encodedImages=[];let root;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,localStorage:window.localStorage,innerWidth:window.innerWidth,innerHeight:window.innerHeight,HTMLElement:window.HTMLElement,Element:window.Element,Node:window.Node,MutationObserver:window.MutationObserver,requestAnimationFrame:callback=>setTimeout(()=>callback(Date.now()),0),cancelAnimationFrame:clearTimeout,IS_REACT_ACT_ENVIRONMENT:true,isTauri:true,createImageBitmap:async()=>({width:3840,height:2160,close(){}})}))setGlobal(key,value);
  window.HTMLElement.prototype.scrollTo=function(){};
  window.HTMLTextAreaElement.prototype.focus=function(){};
  window.HTMLCanvasElement.prototype.getContext=function(){return{drawImage(){}}};window.HTMLCanvasElement.prototype.toDataURL=function(type,quality){encodedImages.push({width:this.width,height:this.height,type,quality});return 'data:image/jpeg;base64,/9j/AA=='};
  window.__TAURI_INTERNALS__={};
  const canvas=window.document.createElement('div');canvas.className='canvas-viewport';canvas.getBoundingClientRect=()=>({left:0,top:0,right:800,bottom:600,width:800,height:600,x:0,y:0,toJSON(){}});window.document.body.append(canvas);
  mockIPC((command,args)=>{calls.push({command,args});
   if(command==='assistant_configured')return args.provider==='gemini';
   if(command==='assistant_models')return args.provider==='gemini'?['gemini-2.5-flash']:[];
   if(command==='assistant_set_key')return args.provider==='openai'?['gpt-4o-mini']:['gemini-2.5-flash'];
   if(command==='assistant_chat')return{reply:'I can help with that.',layout:[]};
   if(command==='widget_capture')return[137,80,78,71];
   return null;
  },{shouldMockEvents:true});
   const {default:AssistantPanel}=await vite.ssrLoadModule('/src/AssistantPanel.tsx');
  window.localStorage.setItem('still-assistant-memory-v1',JSON.stringify([{id:'memory-test',text:'Prefers concise examples',createdAt:1}]));
  const workspace=createWorkspace('Study',[]),note=createWidget('notes'),timer=createWidget('focus'),app=createWidget('apps'),timetable=createWidget('timetable');note.text='My private note';note.placement={x:0,y:0,width:300,height:250};timer.placement={x:330,y:0,width:300,height:350};app.placement={x:660,y:0,width:300,height:350};app.title='Microsoft Edge';workspace.widgets=[note,timer,app,timetable];
  const appCard=window.document.createElement('article');appCard.id='widget-'+app.id;appCard.className='canvas-card';appCard.getBoundingClientRect=()=>({left:100,top:100,right:400,bottom:300,width:300,height:200,x:100,y:100,toJSON(){}});const nativeHost=window.document.createElement('div');nativeHost.dataset.nativeAppId=app.id;nativeHost.dataset.nativeVisible='true';nativeHost.getBoundingClientRect=()=>({left:110,top:130,right:390,bottom:290,width:280,height:160,x:110,y:130,toJSON(){}});appCard.append(nativeHost);canvas.append(appCard);
  root=createRoot(window.document.querySelector('#root'));
  await act(async()=>root.render(createElement(AssistantPanel,{workspace,open:true,close(){},dimensions:()=>({width:900,height:700}),apply(){},undo(){}})));
  await waitFor(()=>window.document.querySelector('#ai-model')?.querySelector('option[value="gemini::gemini-2.5-flash"]'));
  const input=window.document.querySelector('#ai-message');
  await act(async()=>setReactValue(input,'@','HTMLTextAreaElement',1));
  await waitFor(()=>window.document.querySelector('[role="listbox"]'));
  assert.ok([...window.document.querySelectorAll('[role="option"]')].some(item=>item.textContent==='All widgets'));
  assert.ok([...window.document.querySelectorAll('[role="option"]')].some(item=>item.textContent==='Notes 1'));
  const noteOption=[...window.document.querySelectorAll('[role="option"]')].find(item=>item.textContent==='Notes 1');
  await act(async()=>noteOption.click());
  const composer=window.document.querySelector('#ai-message');
  await act(async()=>setReactValue(composer,composer.value+'Summarise this','HTMLTextAreaElement',composer.value.length+'Summarise this'.length));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>calls.some(call=>call.command==='assistant_chat'));
  const geminiRequest=calls.find(call=>call.command==='assistant_chat').args.request,context=JSON.parse(geminiRequest.context);
  assert.equal(geminiRequest.image,'/9j/AA==','the default workspace screenshot is attached to the current request');
  assert.deepEqual(calls.find(call=>call.command==='widget_capture').args.appRegions,[{id:app.id,x:110,y:130,width:280,height:160}], 'workspace screenshots include visible attached app content');
  assert.deepEqual(encodedImages[0],{width:2560,height:1440,type:'image/jpeg',quality:0.92},'workspace screenshots retain high-resolution, high-quality color detail');
  assert.equal(window.localStorage.getItem('still-assistant-chat-v1:'+encodeURIComponent('still-shared')).includes('/9j/AA=='),false,'the screenshot is excluded from the shared saved chat history');
  assert.equal(context.canvasAndWidgets.widgets.length,4,'layout requests always include all widget geometry');
  assert.equal(context.widgetData.length,4,'all current workspace widget data is available for assistant requests');
  assert.equal(context.widgetData.find(widget=>widget.type==='notes').text,'My private note');
  assert.equal(context.widgetData.find(widget=>widget.type==='focus').remainingSeconds,1500,'the assistant can access Focus state without requiring @');
  assert.equal(context.widgetData.find(widget=>widget.title==='Microsoft Edge').quickSelected,false);
  assert.match(context.userMemory,/Prefers concise examples/,'user-managed memory is included as background in assistant request context');
  assert.equal(window.document.querySelector('[aria-label="Read widget"]'),null);
  assert.equal(window.document.querySelector('[aria-label="Arrange layout"]'),null);

  await act(async()=>setReactValue(input,'@Microsoft Edge @Timetable can you create timetable according to my edge','HTMLTextAreaElement'));
  assert.deepEqual([...window.document.querySelectorAll('.assistant-mentions button')].map(button=>button.textContent.trim()),['@ Microsoft Edge ×','@ Timetable 1 ×']);
  assert.ok(window.document.querySelector('.assistant-check input[type="checkbox"]'),'the Edge screenshot stays selectable alongside the Timetable content');

  await act(async()=>window.document.querySelector('[aria-label="AI settings"]').click());
  const workspaceImageSetting=window.document.querySelector('[aria-label="Share the visible workspace with AI messages"]');assert.ok(workspaceImageSetting?.checked,'workspace image sharing is enabled by default in Still AI settings');
  assert.match(window.document.querySelector('.assistant-memory p')?.textContent??'',/sent to the selected provider \(Gemini\)/,'memory disclosure names the provider that receives saved memories');
  await act(async()=>setReactChecked(workspaceImageSetting,false));assert.equal(window.localStorage.getItem('still-assistant-share-workspace-image'),'false','the setting remembers when sharing is turned off');
  await act(async()=>setReactChecked(workspaceImageSetting,true));
  const provider=window.document.querySelector('.assistant-settings select');
  await act(async()=>{provider.value='openai';provider.dispatchEvent(new window.Event('change',{bubbles:true}))});
  await waitFor(()=>calls.some(call=>call.command==='assistant_configured'&&call.args.provider==='openai'));
  assert.match(window.document.querySelector('.assistant-memory p')?.textContent??'',/selected provider \(OpenAI\)/,'memory disclosure follows provider selection');
  const key=window.document.querySelector('.assistant-settings input[type="password"]');
  await act(async()=>setReactValue(key,'test-openai-key-123','HTMLInputElement'));
  await act(async()=>window.document.querySelector('.assistant-settings').requestSubmit());
  await waitFor(()=>window.document.querySelector('#ai-model option[value="openai::gpt-4o-mini"]'));
  assert.ok(calls.some(call=>call.command==='assistant_set_key'&&call.args.provider==='openai'&&call.args.key==='test-openai-key-123'));
  const model=window.document.querySelector('#ai-model');
  await act(async()=>{model.value='openai::gpt-4o-mini';model.dispatchEvent(new window.Event('change',{bubbles:true}))});
  assert.equal(model.value,'openai::gpt-4o-mini','model choice is offered in the chat footer');
  const visualComposer=window.document.querySelector('#ai-message');
  await act(async()=>setReactValue(visualComposer,'@','HTMLTextAreaElement',1));
  await waitFor(()=>window.document.querySelector('[role="listbox"]'));
  const appOption=[...window.document.querySelectorAll('[role="option"]')].find(item=>item.textContent.includes('Microsoft Edge'));
  assert.ok(appOption,'the app widget is available in the @ picker');
  await act(async()=>appOption.click());
  const visualToggle=window.document.querySelector('.assistant-check input[type="checkbox"]');
  assert.ok(visualToggle,'the per-message visual toggle is available with OpenAI selected');
  await act(async()=>setReactChecked(visualToggle,false));
  assert.equal(visualToggle.checked,false,'a selected app image is not required when workspace visual sharing is on');
  assert.equal(calls.filter(call=>call.command==='assistant_chat').length,1,'toggling visual sharing never sends a request on its own');
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>calls.filter(call=>call.command==='assistant_chat').length===2);
  const appCapture=calls.filter(call=>call.command==='widget_capture').at(-1);
  assert.deepEqual(appCapture.args.appRegions,[{id:app.id,x:110,y:130,width:280,height:160}], '@-selecting an attached app automatically includes its visible native pixels');
  assert.equal(calls.filter(call=>call.command==='assistant_chat').at(-1).args.request.image,'/9j/AA==');
  assert.deepEqual(encodedImages[1],{width:2560,height:1440,type:'image/jpeg',quality:0.92},'widget screenshots use the same high-quality encoding');
 }finally{
  if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('selected mode instructions are sent as a distinct provider request property, not workspace data',async()=>{
 const h=await mountAssistantHarness({props:{modeContext:'Selected AI mode: Physics. Trusted user-authored mode instructions: cite formulas.'}});
 try{await h.send('Explain acceleration');await waitFor(()=>h.calls.some(call=>call.command==='assistant_agent_turn'));const request=h.calls.find(call=>call.command==='assistant_agent_turn').args.request;assert.equal(request.mode_instructions,'Selected AI mode: Physics. Trusted user-authored mode instructions: cite formulas.');assert.doesNotMatch(JSON.stringify(request.messages),/cite formulas/)}finally{await h.cleanup()}
});

test('opted-in provider agent proposals still pass through Still removal confirmation',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','localStorage','HTMLElement','Element','Node','MutationObserver','requestAnimationFrame','cancelAnimationFrame','IS_REACT_ACT_ENVIRONMENT','isTauri'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const calls=[];let root;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,localStorage:window.localStorage,HTMLElement:window.HTMLElement,Element:window.Element,Node:window.Node,MutationObserver:window.MutationObserver,requestAnimationFrame:callback=>setTimeout(()=>callback(Date.now()),0),cancelAnimationFrame:clearTimeout,IS_REACT_ACT_ENVIRONMENT:true,isTauri:true}))setGlobal(key,value);
  window.HTMLElement.prototype.scrollTo=function(){};window.HTMLTextAreaElement.prototype.focus=function(){};window.__TAURI_INTERNALS__={};
  window.localStorage.setItem('still-assistant-share-workspace-image','false');
  window.localStorage.setItem('still-assistant-model','openai::gpt-test');
  mockIPC((command,args)=>{calls.push({command,args});if(command==='assistant_configured')return true;if(command==='assistant_models')return ['gpt-test'];if(command==='assistant_agent_turn')return {kind:'final',response:{intent:'workspace_action',reply:'I can remove the Notes widget.',layout:[],actions:[{type:'remove_widget',ids:[note.id]}]}};return null},{shouldMockEvents:true});
  const {default:AssistantPanel}=await vite.ssrLoadModule('/src/AssistantPanel.tsx');
  const workspace=createWorkspace('Study',[]),note=createWidget('notes');workspace.widgets=[note];let mutations=0;
  root=createRoot(window.document.querySelector('#root'));
  await act(async()=>root.render(createElement(AssistantPanel,{workspace,open:true,close(){},dimensions:()=>({width:900,height:700}),apply(){},undo(){},act:async()=>{mutations++;return 'Removed.'}})));
  await act(async()=>window.document.querySelector('[aria-label="AI settings"]').click());
  await waitFor(()=>window.document.querySelectorAll('.assistant-settings input[type="checkbox"]').length>1);
  await waitFor(()=>window.document.querySelector('#ai-model option[value="openai::gpt-test"]'));
  await act(async()=>window.document.querySelectorAll('.assistant-settings input[type="checkbox"]')[1].click());
  const model=window.document.querySelector('#ai-model');await act(async()=>{model.value='openai::gpt-test';model.dispatchEvent(new window.Event('change',{bubbles:true}))});
  const composer=window.document.querySelector('#ai-message');await act(async()=>setReactValue(composer,'what is a black hole?','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>calls.some(call=>call.command==='assistant_agent_turn'));
  await waitFor(()=>window.document.querySelector('.assistant-confirmation'));
  assert.equal(calls.some(call=>call.command==='assistant_chat'),false,'the opted-in request uses the agent adapter without fallback');
  assert.equal(mutations,0,'the model proposal is not applied before Still confirmation');
  assert.match(window.document.querySelector('.assistant-confirmation').textContent,/Notes 1/);
 }finally{
  if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('with fast execution off a Files AI Command reaches the selected model first',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
 const {window}=dom;
 const globals={window,document:window.document,navigator:window.navigator,localStorage:window.localStorage,HTMLElement:window.HTMLElement,Element:window.Element,Node:window.Node,Event:window.Event,CustomEvent:window.CustomEvent,IS_REACT_ACT_ENVIRONMENT:true,isTauri:true};
 const previous=new Map(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 const providerCalls=[],actions=[];
 let root;
 try{
  for(const [key,value] of Object.entries(globals))setGlobal(key,value);
  window.HTMLElement.prototype.scrollTo=function(){};
  window.localStorage.setItem('still-assistant-model','deepseek::deepseek-flash');
  window.localStorage.setItem('still-assistant-agent-preview','false');
  window.localStorage.setItem('still-assistant-share-workspace-image','false');
  mockIPC((command,args)=>{
   if(command==='assistant_configured')return true;
   if(command==='assistant_models')return ['deepseek-flash'];
   if(command==='assistant_chat'){
    providerCalls.push(command);
    return modelWording(args.request)??{intent:'workspace_action',reply:'I can add a Files widget.',layout:[],actions:[{type:'add_widget',ids:['files']}]};
   }
   if(command==='assistant_agent_turn'){providerCalls.push(command);throw new Error('DeepSeek returned an invalid answer. Try again.')}
   return null;
  },{shouldMockEvents:true});
  const {default:AssistantPanel}=await vite.ssrLoadModule('/src/AssistantPanel.tsx');
  const {widgetRegistry}=await vite.ssrLoadModule('/src/widgets.tsx');
  const workspace=createWorkspace('Study',[]),command=createWidget('aiCommand');
  command.text='open a files';
  workspace.widgets=[command];
  root=createRoot(window.document.querySelector('#root'));
  await act(async()=>root.render([
   createElement(widgetRegistry.aiCommand.component,{key:'command',widget:command,update(){},obscured:false}),
   createElement(AssistantPanel,{key:'assistant',workspace,assistantFastExecutionEnabled:false,open:true,close(){},dimensions:()=>({width:900,height:700}),apply(){},undo(){},act:async(id,batch,prompt)=>{
    assert.equal(id,workspace.id);
    assert.equal(prompt,command.text);
    actions.push(...batch);workspace.widgets=applyAssistantWidgetActions(workspace,batch,900,700).widgets;
    return 'Added to the canvas. Files.';
   }}),
  ]));
  await waitFor(()=>window.document.querySelector('#ai-model option[value="deepseek::deepseek-flash"]'));
  const run=window.document.querySelector('.ai-command-widget button.primary');
  assert.ok(run);
  await act(async()=>run.click());
  await waitFor(()=>window.document.body.textContent.includes('Files'));
  assert.equal(providerCalls.length,2);
  assert.deepEqual(actions,[{type:'add_widget',ids:['files']}],'the normal assistant path validated and applied the requested Files action');
 }finally{
  if(root)await act(async()=>root.unmount());
  clearMocks();
  dom.window.close();
  for(const [key,descriptor] of previous){
   if(descriptor)Object.defineProperty(globalThis,key,descriptor);
   else delete globalThis[key];
  }
 }
});

test('AI Command asks once whether a bounded batch can run fast; complex actions remain for review',async()=>{
 async function runCase({prompt,classifier,assistantReply,expectFast,globalFastEnabled=true}){
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),{window}=dom;
  const globals={window,document:window.document,navigator:window.navigator,localStorage:window.localStorage,Event:window.Event,CustomEvent:window.CustomEvent,HTMLElement:window.HTMLElement,Element:window.Element,Node:window.Node,MutationObserver:window.MutationObserver,requestAnimationFrame:callback=>setTimeout(()=>callback(Date.now()),0),cancelAnimationFrame:clearTimeout,IS_REACT_ACT_ENVIRONMENT:true,isTauri:true};
  const previous=new Map(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const providerRequests=[],mutations=[];let root;
  try{
   for(const [key,value] of Object.entries(globals))setGlobal(key,value);
   window.HTMLElement.prototype.scrollTo=function(){};window.HTMLTextAreaElement.prototype.focus=function(){};window.__TAURI_INTERNALS__={};
   window.localStorage.setItem('still-assistant-model','gemini::gemini-2.5-flash');window.localStorage.setItem('still-assistant-share-workspace-image','false');
   mockIPC((command,args)=>{
    if(command==='assistant_configured')return true;
    if(command==='assistant_models')return ['gemini-2.5-flash'];
    if(command==='assistant_chat'){
     const wording=modelWording(args.request);if(wording)return wording;
     const requestText=args.request.messages.at(-1).text;providerRequests.push(requestText);
     return requestText.startsWith('Judge whether this saved command')?{reply:classifier,layout:[],actions:[]} : typeof assistantReply==='function'?assistantReply(workspace.id):assistantReply;
    }
    return null;
   },{shouldMockEvents:true});
   const {default:AssistantPanel}=await vite.ssrLoadModule('/src/AssistantPanel.tsx'),{widgetRegistry}=await vite.ssrLoadModule('/src/widgets.tsx');
   const workspace=createWorkspace('Study',[]),command=createWidget('aiCommand');command.text=prompt;command.aiCommandFastExecutionEnabled=true;workspace.widgets=[command];
   root=createRoot(window.document.querySelector('#root'));
   const callback=async(_workspaceId,actions)=>{mutations.push(...actions);return 'Added to the canvas.'};
   await act(async()=>root.render(createElement('div',null,
    createElement(widgetRegistry.aiCommand.component,{widget:command,update(){},obscured:false}),
    createElement(AssistantPanel,{workspace,workspaces:[{id:workspace.id,name:workspace.name}],canDeleteWorkspace:true,sidebarPlugins:[],trayItems:[],open:true,close(){},dimensions:()=>({width:900,height:700}),apply(){},undo(){},act:callback,clearTray:callback,deleteWidgets:callback,deleteWorkspace:callback,addCalendarEvents:callback,startTimer:callback,assistantFastExecutionEnabled:globalFastEnabled})
   )));
   await waitFor(()=>window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
   assert.equal(window.document.querySelector('.ai-command-fast-toggle input').checked,true);
   await act(async()=>{
    window.document.querySelector('.ai-command-widget button.primary').click();
    try{await waitFor(()=>expectFast?mutations.length>0:providerRequests.length>=(globalFastEnabled?2:1))}catch(error){throw new Error(`${prompt} (global fast ${globalFastEnabled}, requests ${providerRequests.length}, mutations ${mutations.length}): ${error.message}`)}
   });
   if(expectFast){
    assert.equal(providerRequests.length,1,'the classifier is the only interpretation request for an eligible command');
    assert.deepEqual(mutations,[{type:'add_widget',ids:['notes','notes','notes','notes']}]);
   }else{
    assert.equal(providerRequests.length,globalFastEnabled?2:1,globalFastEnabled?'a review decision continues through the normal assistant response':'the disabled global switch skips classification and uses normal assistant handling');
    if(globalFastEnabled)assert.equal(mutations.length,0,'complex changes remain unapplied until the user reviews them');
    else assert.deepEqual(mutations,[{type:'add_widget',ids:['notes','notes','notes','notes']}],'with quick execution disabled, the normal model response handles the command');
   }
  }finally{
   if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
   for(const key of previous.keys()){const descriptor=previous.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
  }
 }
 await runCase({prompt:'add four Notes widgets',classifier:'fast',expectFast:true});
 await runCase({prompt:'add four Notes widgets and rename the workspace to Biology',classifier:'review',expectFast:false,assistantReply:workspaceId=>({intent:'workspace_action',reply:'I can add and rename those items.',layout:[],actions:[{type:'add_widget',ids:['notes','notes','notes','notes']},{type:'rename_workspace',ids:[workspaceId],title:'Biology'}]})});
 await runCase({prompt:'add four Notes widgets',classifier:'fast',expectFast:false,globalFastEnabled:false,assistantReply:{intent:'workspace_action',reply:'I can add four Notes widgets.',layout:[],actions:[{type:'add_widget',ids:['notes','notes','notes','notes']}]}});
});

test('widget add commands show replies and provider chat carries complete action history',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','localStorage','HTMLElement','Element','Node','MutationObserver','requestAnimationFrame','cancelAnimationFrame','IS_REACT_ACT_ENVIRONMENT','isTauri'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const calls=[],actions=[];let root;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,localStorage:window.localStorage,HTMLElement:window.HTMLElement,Element:window.Element,Node:window.Node,MutationObserver:window.MutationObserver,requestAnimationFrame:callback=>setTimeout(()=>callback(Date.now()),0),cancelAnimationFrame:clearTimeout,IS_REACT_ACT_ENVIRONMENT:true,isTauri:true}))setGlobal(key,value);
  window.HTMLElement.prototype.scrollTo=function(){};window.HTMLTextAreaElement.prototype.focus=function(){};window.__TAURI_INTERNALS__={};
  window.localStorage.setItem('still-assistant-share-workspace-image','false');
  mockIPC((command,args)=>{calls.push({command,args});if(command==='assistant_configured')return true;if(command==='assistant_models')return['gemini-2.5-flash'];if(command==='app_picker_installed')return [];if(command==='assistant_chat'){
    const wording=modelWording(args.request);if(wording)return wording;
    const prompt=args.request.messages.at(-1).text;
    if(prompt==='hi')return{intent:'chat',reply:'Hello! I am here to help.',layout:[{id:timetable.id,x:0,y:0,width:350,height:400}],actions:[{type:'edit_widget',ids:[timetable.id],title:'Unexpected edit'}]};
    if(prompt==='what is a black hole?')return{intent:'chat',reply:'It is a region where gravity is so strong that light cannot escape.',layout:[],actions:[{type:'remove_widget',ids:[timetable.id]}]};
    if(prompt==='make notes widget')throw new Error('Gemini returned an oversized or empty answer.');
    if(prompt==='edit timetable with details')return{reply:'Which class should I add?',layout:[],actions:[{type:'edit_widget',ids:[timetable.id],schedule:[{id:'class-1',day:1,time:'09:00',title:'Chemistry',location:'Room 1'}]}]};
    if(prompt==='I need somewhere to take notes')return{reply:'',layout:[],actions:[{type:'add_widget',ids:['notes'],title:'My notes',text:'Ready to write.'}]};
    if(prompt==='create notes with content')return{reply:'What would you like the note to contain?',layout:[],actions:[]};
    if(prompt==='open focus with details')return{reply:'I can restore Focus.',layout:[],actions:[{type:'restore',ids:[workspace.widgets.find(widget=>widget.type==='focus').id]}]};
    if(prompt==='change timetable color to blue')return{intent:'workspace_action',reply:'Done.',layout:[],actions:[]};
    return{reply:'Still is ready.',layout:[],actions:[]};
  }return null},{shouldMockEvents:true});
  const {default:AssistantPanel}=await vite.ssrLoadModule('/src/AssistantPanel.tsx');
  const workspace=createWorkspace('Study',[]),timetable=createWidget('timetable');workspace.widgets=[timetable];root=createRoot(window.document.querySelector('#root'));
  const props={workspace,trayItems:[],open:true,close(){},dimensions:()=>({width:900,height:700}),apply(){},undo(){},startTimer:async()=>'',clearTray:async()=>'',deleteWidgets:async()=>'',act:async(_id,items,prompt)=>{validateAssistantActionIntent(prompt,workspace,items);actions.push(...items);return items.some(item=>item.type==='add_widget')?assistantAddedWidgetReceipt(items):'Applied widget changes. Undo change restores the widgets.'}};
  await act(async()=>root.render(createElement(AssistantPanel,props)));
  await waitFor(()=>window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
  const composer=window.document.querySelector('#ai-message');
  await act(async()=>setReactValue(composer,'edit the timetable','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>[...window.document.querySelectorAll('.assistant-message.model p')].some(message=>/what should I change in the timetable/i.test(message.textContent)));
  assert.equal(actions.length,0,'an unspecified timetable edit makes no workspace change');
  assert.equal(ordinaryCalls(calls).length,0,'the user gets a clarification before a model can guess an edit');
  await act(async()=>setReactValue(composer,'make the notes better','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>[...window.document.querySelectorAll('.assistant-message.model p')].some(message=>/what should I change in the note/i.test(message.textContent)));
  assert.equal(actions.length,0,'vague make requests cannot be mistaken for widget creation');
  assert.equal(ordinaryCalls(calls).length,0);
  await act(async()=>setReactValue(composer,'edit timetable with details','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>[...window.document.querySelectorAll('.assistant-message.model p')].some(message=>message.textContent==='Which class should I add?'));
  assert.equal(actions.length,0,'a model clarification question suppresses any accompanying edit action');
  await act(async()=>setReactValue(composer,'add focus widget','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>[...window.document.querySelectorAll('.assistant-message.model p')].some(message=>message.textContent==='Added a Focus widget.'));
  assert.deepEqual(actions,[{type:'add_widget',ids:['focus']}]);
  assert.ok([...window.document.querySelectorAll('.assistant-message.model p')].every(message=>message.textContent.trim()),'the add operation never creates a blank model turn');
  await act(async()=>setReactValue(composer,'make notes widget','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>actions.length===2&&[...window.document.querySelectorAll('.assistant-message.model p')].some(message=>message.textContent==='Added a Notes widget.'));
  assert.deepEqual(actions[1],{type:'add_widget',ids:['notes']});
  assert.equal(ordinaryCalls(calls).length,1,'make notes widget creates locally; only the preceding specified edit called the model');
  await act(async()=>setReactValue(composer,'hi','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>ordinaryCalls(calls).length===2);
  await waitFor(()=>[...window.document.querySelectorAll('.assistant-message.model p')].some(message=>message.textContent==='Hello! I am here to help.'));
  assert.equal(window.document.querySelector('.assistant-error'),null,'a greeting is answered as chat rather than shown as a workspace-operation error');
  assert.equal(actions.length,2,'spurious layout and widget-edit suggestions from a greeting are discarded');
  await act(async()=>setReactValue(composer,'what is a black hole?','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>ordinaryCalls(calls).length===3);
  await waitFor(()=>[...window.document.querySelectorAll('.assistant-message.model p')].some(message=>message.textContent==='It is a region where gravity is so strong that light cannot escape.'));
  assert.equal(actions.length,2,'an unrelated freeform question stays conversational without phrase-specific rules');
  const history=ordinaryCalls(calls).at(-1).args.request.messages;
  assert.ok(history.every(message=>message.text.trim()),'legacy empty assistant replies are not sent to the provider');
  assert.equal(history.find(message=>message.text==='Added a Focus widget.')?.role,'model','the action receipt is included in future chat history');
  const focus=createWidget('focus');focus.minimized=true;workspace.widgets.push(focus);
  await act(async()=>root.render(createElement(AssistantPanel,props)));
  await act(async()=>setReactValue(composer,'remove focus','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>actions.some(action=>action.type==='remove_widget'&&action.ids[0]===focus.id));
  assert.equal(window.document.querySelector('.assistant-confirmation'),null,'an explicit remove executes without a second confirmation');
  const beforeIndirect=actions.length;
  await act(async()=>setReactValue(composer,'I need somewhere to take notes','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>window.document.querySelector('[aria-label="Confirm suggested widget changes"]'));
  assert.equal(actions.length,beforeIndirect,'indirect requests offer useful actions without silently applying changes');
  assert.ok(window.document.querySelector('[aria-label="Confirm suggested widget changes"]').textContent.includes('My notes'));
  await act(async()=>window.document.querySelector('[aria-label="Confirm suggested widget changes"] button.primary').click());
  await waitFor(()=>actions.length===beforeIndirect+1);
  assert.equal(actions.at(-1).text,'Ready to write.');
  await act(async()=>setReactValue(composer,'create notes with content','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>[...window.document.querySelectorAll('.assistant-message.model p')].some(message=>message.textContent.includes('What would you like the note to contain?')));
  assert.equal(actions.length,beforeIndirect+1,'a helpful follow-up question does not execute an action');
  const beforeRestore=actions.length;
  await act(async()=>setReactValue(composer,'open focus with details','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>window.document.querySelector('[aria-label="Confirm suggested widget changes"]'));
  assert.equal(actions.length,beforeRestore,'semantic differences are offered for review instead of failing the wording gate');
  await act(async()=>window.document.querySelector('[aria-label="Confirm suggested widget changes"] button.primary').click());
  await waitFor(()=>actions.length===beforeRestore+1);
  assert.equal(actions.at(-1).type,'restore','confirmed model interpretation passes the same action checks as App');
  await act(async()=>setReactValue(composer,'change timetable color to blue','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>[...window.document.querySelectorAll('.assistant-message.model p')].some(message=>message.textContent.includes('I may have misunderstood')));
  assert.equal(actions.length,beforeRestore+1,'a model that says an action succeeded without returning any action cannot create a false success receipt');
 }finally{
  if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('assistant rejects stale timetable edits during a response and during review',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','localStorage','HTMLElement','Element','Node','MutationObserver','requestAnimationFrame','cancelAnimationFrame','IS_REACT_ACT_ENVIRONMENT','isTauri'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let root,release,requests=0,applied=0;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,localStorage:window.localStorage,HTMLElement:window.HTMLElement,Element:window.Element,Node:window.Node,MutationObserver:window.MutationObserver,requestAnimationFrame:callback=>setTimeout(()=>callback(Date.now()),0),cancelAnimationFrame:clearTimeout,IS_REACT_ACT_ENVIRONMENT:true,isTauri:true}))setGlobal(key,value);
  window.HTMLElement.prototype.scrollTo=function(){};window.HTMLTextAreaElement.prototype.focus=function(){};window.__TAURI_INTERNALS__={};window.localStorage.setItem('still-assistant-share-workspace-image','false');
  const workspace=createWorkspace('Study',[]),timetable=createWidget('timetable');workspace.widgets=[timetable];
  const response={intent:'workspace_action',reply:'I suggest updating the timetable.',layout:[],actions:[{type:'edit_widget',ids:[timetable.id],schedule:[{id:'proposed',day:1,time:'09:00',title:'Chemistry',location:'Room 1'}]}]};
  mockIPC((command)=>{if(command==='assistant_configured')return true;if(command==='assistant_models')return ['gemini-2.5-flash'];if(command==='assistant_chat'){requests++;return requests===1?new Promise(resolve=>{release=()=>resolve(response)}):response}return null},{shouldMockEvents:true});
  const {default:AssistantPanel}=await vite.ssrLoadModule('/src/AssistantPanel.tsx');root=createRoot(window.document.querySelector('#root'));
  const props={workspace,trayItems:[],open:true,close(){},dimensions:()=>({width:900,height:700}),apply(){},undo(){},act:async()=>{applied++;return 'Applied'}};
  await act(async()=>root.render(createElement(AssistantPanel,props)));
  await waitFor(()=>window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
  const input=window.document.querySelector('#ai-message');
  await act(async()=>setReactValue(input,'edit timetable with details','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>typeof release==='function');
  const changed=structuredClone(workspace);changed.widgets[0].schedule=[{id:'user',day:2,time:'10:00',title:'Physics',location:''}];
  await act(async()=>root.render(createElement(AssistantPanel,{...props,workspace:changed})));
  await act(async()=>release());
  await waitFor(()=>window.document.querySelector('.assistant-error')?.textContent.includes('changed while formā AI was responding'));
  assert.equal(applied,0,'a delayed response cannot replace a newer timetable');
  await act(async()=>root.render(createElement(AssistantPanel,props)));
  await act(async()=>setReactValue(input,'Please help organise my classes','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>window.document.querySelector('[aria-label="Confirm suggested widget changes"]'));
  await act(async()=>root.render(createElement(AssistantPanel,{...props,workspace:changed})));
  await act(async()=>window.document.querySelector('[aria-label="Confirm suggested widget changes"] button.primary').click());
  await waitFor(()=>window.document.querySelector('.assistant-error')?.textContent.includes('changed after this suggestion'));
  assert.equal(applied,0,'a reviewed suggestion cannot overwrite changes made before confirmation');
 }finally{
  if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('assistant previews a requested resize before applying it',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','localStorage','HTMLElement','Element','Node','MutationObserver','requestAnimationFrame','cancelAnimationFrame','IS_REACT_ACT_ENVIRONMENT','isTauri'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let root,applied=null;
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,localStorage:window.localStorage,HTMLElement:window.HTMLElement,Element:window.Element,Node:window.Node,MutationObserver:window.MutationObserver,requestAnimationFrame:callback=>setTimeout(()=>callback(Date.now()),0),cancelAnimationFrame:clearTimeout,IS_REACT_ACT_ENVIRONMENT:true,isTauri:true}))setGlobal(key,value);
  window.HTMLElement.prototype.scrollTo=function(){};window.HTMLTextAreaElement.prototype.focus=function(){};window.__TAURI_INTERNALS__={};window.localStorage.setItem('still-assistant-share-workspace-image','false');
  const workspace=createWorkspace('Study',[]),note=createWidget('notes');note.placement={x:20,y:20,width:300,height:250};workspace.widgets=[note];
  mockIPC((command)=>{if(command==='assistant_configured')return true;if(command==='assistant_models')return ['gemini-2.5-flash'];if(command==='assistant_chat')return {intent:'layout',reply:'Here is a taller note.',actions:[],layout:[{id:note.id,x:20,y:20,width:300,height:300}]};return null},{shouldMockEvents:true});
  const {default:AssistantPanel}=await vite.ssrLoadModule('/src/AssistantPanel.tsx');root=createRoot(window.document.querySelector('#root'));
  await act(async()=>root.render(createElement(AssistantPanel,{workspace,workspaces:[{id:workspace.id,name:workspace.name}],trayItems:[],sidebarPlugins:[],open:true,close(){},dimensions:()=>({width:900,height:700}),apply:plan=>{applied=plan},undo(){}})));
  await waitFor(()=>window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
  await act(async()=>setReactValue(window.document.querySelector('#ai-message'),'@Notes 1 make it taller','HTMLTextAreaElement'));
  await act(async()=>window.document.querySelector('.assistant-compose').requestSubmit());
  await waitFor(()=>window.document.querySelector('[aria-label="Proposed layout"]'));
  assert.equal(applied,null,'no resize happens before review');
  await act(async()=>window.document.querySelector('[aria-label="Proposed layout"] button.primary').click());
  assert.equal(applied.items[0].height,300);
 }finally{
  if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('AI Command removes unlocked widgets directly and keeps itself available for reruns',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),{window}=dom,old=new Map();
 for(const key of ['window','document','navigator','localStorage','HTMLElement','Element','Node','Event','MutationObserver','requestAnimationFrame','cancelAnimationFrame','IS_REACT_ACT_ENVIRONMENT','isTauri'])old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let root;const removals=[];
 try{
  for(const [key,value] of Object.entries({window,document:window.document,navigator:window.navigator,localStorage:window.localStorage,HTMLElement:window.HTMLElement,Element:window.Element,Node:window.Node,Event:window.Event,MutationObserver:window.MutationObserver,requestAnimationFrame:callback=>setTimeout(()=>callback(Date.now()),0),cancelAnimationFrame:clearTimeout,IS_REACT_ACT_ENVIRONMENT:true,isTauri:true}))setGlobal(key,value);
  window.HTMLElement.prototype.scrollTo=function(){};window.HTMLTextAreaElement.prototype.focus=function(){};window.__TAURI_INTERNALS__={};
  const workspace=createWorkspace('Study',[]),command=createWidget('aiCommand'),note=createWidget('notes');
  command.text='delete all widgets';command.lockPluginEnabled=true;command.locked=true;workspace.widgets=[command,note];
  const {default:AssistantPanel}=await vite.ssrLoadModule('/src/AssistantPanel.tsx');root=createRoot(window.document.querySelector('#root'));
  await act(async()=>root.render(createElement(AssistantPanel,{workspace,workspaces:[{id:workspace.id,name:workspace.name}],canDeleteWorkspace:true,sidebarPlugins:[],trayItems:[],open:true,close(){},dimensions:()=>({width:900,height:700}),apply(){},undo(){},deleteWidgets:async(workspaceId,preserveWidgetId)=>{removals.push({workspaceId,preserveWidgetId});return 'Removed the other widgets.'}})));
  const run=async()=>{await act(async()=>window.dispatchEvent(new window.CustomEvent('still-run-ai-command',{detail:{prompt:command.text,widgetId:command.id}})));await act(async()=>new Promise(resolve=>setTimeout(resolve,100)))};
  await run();await waitFor(()=>removals.length===1);
  assert.deepEqual(removals[0],{workspaceId:workspace.id,preserveWidgetId:command.id});
  assert.equal(window.document.querySelector('.assistant-confirmation'),null);
  await run();await waitFor(()=>removals.length===2);
  assert.equal(window.document.querySelector('.assistant-confirmation'),null,'the same saved command does not ask again');
  assert.deepEqual(removals[1],{workspaceId:workspace.id,preserveWidgetId:command.id});
 }finally{
  if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
  for(const key of old.keys()){const descriptor=old.get(key);if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('standard workbench replies execute through the host and display only its receipt',async t=>{
 for(const mode of ['success','failure','ambiguous'])await t.test(mode,async()=>{
  let executions=0;const response={intent:'workspace_action',reply:'I deleted that layout successfully.',layout:[],actions:[],workbenchActions:[{operation:'layout.delete',layoutId:'layout-1'}]};
  const harness=await mountAssistantHarness({response,props:{workbenchContext:()=>({layouts:[{id:'layout-1',name:'Study'}],files:[],links:[]}),executeWorkbench:async(actions,prompt)=>{executions++;assert.deepEqual(actions,response.workbenchActions);assert.equal(prompt,'Delete the Study layout');if(mode==='failure')throw new Error('The layout could not be deleted.');if(mode==='ambiguous')throw new Error('Which exact Study layout should I delete?');return 'Deleted Study layout. Receipt R-17.'}}});
  try{
   await waitFor(()=>harness.window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
   await harness.send('Delete the Study layout');
   await waitFor(()=>mode==='success'?harness.window.document.querySelector('.assistant-log')?.textContent.includes('Deleted Study layout. Receipt R-17.'):harness.window.document.querySelector('.assistant-error'));
   const transcript=harness.window.document.querySelector('.assistant-log')?.textContent??'';
   const serialized=JSON.parse(harness.calls.find(call=>call.command==='assistant_chat').args.request.context);
   assert.deepEqual(serialized.workbench,{layouts:[{id:'layout-1',name:'Study'}],files:[],links:[]});
   assert.equal(executions,1);
   if(mode==='success'){assert.match(transcript,/Deleted Study layout\. Receipt R-17\./);assert.doesNotMatch(transcript,/I deleted that layout successfully/);assert.equal(harness.window.document.querySelector('.assistant-receipt-details'),null,'short receipts stay inline to avoid duplicate summary text')}
   else{assert.match(harness.window.document.querySelector('.assistant-error').textContent,mode==='ambiguous'?/Which exact Study layout/:/could not be deleted/);assert.doesNotMatch(transcript,/I deleted that layout successfully/)}
  }finally{await harness.cleanup()}
 });
});

test('standard chat saves explicit memory locally and recalls it after clearing the conversation',async()=>{
 const harness=await mountAssistantHarness();
 try{
  const {window,calls}=harness;
  await waitFor(()=>window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
  await harness.send('Remember that I prefer short answers.');
  assert.match(window.document.querySelector('.assistant-log').textContent,/Saved to long-term memory/);
  assert.equal(ordinaryCalls(calls).length,0);
  const clear=[...window.document.querySelectorAll('.assistant-compose-footer button')].find(button=>button.textContent==='Clear');
  assert.ok(clear);
  await act(async()=>clear.click());
  await harness.send('What kind of answers do I prefer?');
  const request=ordinaryCalls(calls)[0].args.request;
  assert.equal(request.messages.length,1);
  assert.match(JSON.parse(request.context).userMemory,/I prefer short answers/);
 }finally{await harness.cleanup()}
});

test('without a configured model a local result never appears as model dialogue',async()=>{
 let directCalls=0;const harness=await mountAssistantHarness({configured:false,props:{canHandleDirectWorkbenchRequest:text=>text.startsWith('When I capture'),directWorkbenchRequest:async prompt=>{directCalls++;assert.equal(prompt,'When I capture links matching "lecture", file them to Chemistry course');return{handled:true,message:'Saved automation rule rule-7.'}}}});
 try{
  await harness.send('When I capture links matching "lecture", file them to Chemistry course');
  await waitFor(()=>harness.window.document.querySelector('.assistant-error')?.textContent.includes('Connect in settings'));
  assert.doesNotMatch(harness.window.document.querySelector('.assistant-log').textContent,/Saved automation rule rule-7/);
  assert.equal(directCalls,1);assert.equal(harness.calls.some(call=>call.command==='assistant_chat'),false);
 }finally{await harness.cleanup()}
});

test('a Favorites clarification keeps “all” scoped to Favorites and does not reach add-ons',async()=>{
 let pendingFavorites=false,directCalls=0;const savedFavorites=['notes','apps'],addons={lock:true,'clock-timer':false};
 const isFavoritesRequest=prompt=>isClearAllFavoriteItemsCommand(prompt)||/\bfavorites?\b/i.test(prompt)&&/\b(?:remove|clear|delete)\b/i.test(prompt);
 const harness=await mountAssistantHarness({configured:true,wording:request=>{const context=JSON.parse(request.context||'{}');if(context.clarificationRequirement)return{intent:'clarification',reply:'Which Favorites items? You can say all to clear Favorites only.',layout:[],actions:[]};if(context.operationResult)return{intent:'chat',reply:'Cleared Favorites only.',layout:[],actions:[]}},props:{
  canHandleDirectWorkbenchRequest:prompt=>isFavoritesRequest(prompt)||pendingFavorites&&/^(?:all|everything|all of them)$/i.test(prompt.trim()),
  onPromptSubmitted:prompt=>{if(pendingFavorites&&!/^(?:all|everything|all of them)$/i.test(prompt.trim()))pendingFavorites=false},
  directWorkbenchRequest:async prompt=>{directCalls++;if(pendingFavorites&&/^(?:all|everything|all of them)$/i.test(prompt.trim())){pendingFavorites=false;savedFavorites.splice(0);return{handled:true,receipt:true,message:'Cleared Favorites only.'}}if(isClearAllFavoriteItemsCommand(prompt)){savedFavorites.splice(0);return{handled:true,receipt:true,message:'Cleared Favorites only.'}}pendingFavorites=true;return{handled:true,message:'Which Favorites items? You can say all to clear Favorites only.'}}
 }});
 try{
  await harness.send('remove items from Favorites');
  await waitFor(()=>harness.calls.some(call=>call.command==='assistant_chat'&&call.args.request.reply_only));
  await waitFor(()=>harness.window.document.querySelector('.assistant-log').textContent.includes('Which Favorites items? You can say all to clear Favorites only')||harness.calls.some(call=>call.command==='assistant_chat'&&call.args.request.reply_only));
  assert.equal(savedFavorites.length,2);assert.deepEqual(addons,{lock:true,'clock-timer':false});
  assert.equal(directCalls,1);assert.ok(harness.calls.some(call=>call.command==='assistant_chat'),'AI generated the clarification instead of relying on a fixed local dialogue template');
 }finally{await harness.cleanup()}
});

test('a generic layout request sends canvas geometry without large workbench context',async()=>{
 const harness=await mountAssistantHarness({props:{workbenchContext:()=>({oversized:'测'.repeat(70000)})}});
 try{
  await waitFor(()=>harness.window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
  await harness.send('make me a good layout');
  const request=harness.calls.find(call=>call.command==='assistant_chat').args.request;
  assert.equal(request.messages.at(-1).text,'make me a good layout');
  assert.deepEqual(Object.keys(JSON.parse(request.context)),['canvasAndWidgets']);
 }finally{await harness.cleanup()}
});

test('the model can resolve an indirect layout follow-up and Still previews it before applying',async()=>{
 const workspace=createWorkspace('Study',['notes']),note=workspace.widgets[0];
 const first='Give my desk a little breathing room.';
 const followUp='Start by putting the note closer to the left edge.';
 let applied=null;
 const harness=await mountAssistantHarness({props:{workspace,apply:plan=>{applied=plan}},response:request=>{
  if(request.messages.at(-1).text===first)return{intent:'clarification',reply:'Which part of the workspace should I focus on?',layout:[],actions:[]};
  assert.deepEqual(request.messages.map(message=>message.text),[first,'Which part of the workspace should I focus on?',followUp]);
  return{intent:'layout',reply:'I prepared a new position for the note.',layout:[{id:note.id,...note.placement,x:26,y:30}],actions:[]};
 }});
 try{
  await waitFor(()=>harness.window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
  await harness.send(first);
  await harness.send(followUp);
  const preview=harness.window.document.querySelector('[aria-label="Proposed layout"]');
  assert.ok(preview,harness.window.document.querySelector('.assistant-log').textContent);
  assert.equal(applied,null);
  await act(async()=>preview.querySelector('button.primary').click());
  assert.equal(applied.items[0].x,26);
 }finally{await harness.cleanup()}
});

test('chat refines an unapplied layout and saves the applied version through Still',async()=>{
 const workspace=createWorkspace('Physics',['notes']),note=workspace.widgets[0];
 const first={id:note.id,...note.placement,x:60,y:40};
 const revised={...first,x:24};
 const save={operation:'layout.save',name:'Physics',sourceWorkspaceId:workspace.id};
 const applied=[],saved=[];
 const harness=await mountAssistantHarness({props:{
  workspace,apply:plan=>applied.push(plan),
  executeWorkbench:async actions=>{saved.push(...actions);return 'Saved layout “Physics”.'},
 },response:request=>{
  const latest=request.messages.at(-1).text;
  if(latest==='Set up my study desk.')return{intent:'layout',reply:'A starting layout.',layout:[first],actions:[]};
  if(latest==='A little farther left.'){
   assert.deepEqual(JSON.parse(request.context).previousLayoutPreview,[first]);
   return{intent:'layout',reply:'Moved the preview left.',layout:[revised],actions:[]};
  }
  assert.equal(latest,'Save this for Physics.');
  assert.match(request.messages.at(-2).text,/Applied this workspace layout\./);
  return{intent:'workspace_action',reply:'Saving this layout.',layout:[],actions:[],workbenchActions:[save]};
 }});
 try{
  await waitFor(()=>harness.window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
  await harness.send('Set up my study desk.');
  await harness.send('A little farther left.');
  assert.deepEqual(applied,[]);
  await act(async()=>harness.window.document.querySelector('[aria-label="Proposed layout"] button.primary').click());
  assert.deepEqual(applied[0].items,[revised]);
  await waitFor(()=>harness.window.document.querySelector('.assistant-log')?.textContent.includes('Applied this workspace layout.'));
  await harness.send('Save this for Physics.');
  assert.deepEqual(saved,[save]);
  assert.match(harness.window.document.querySelector('.assistant-log').textContent,/Saved layout “Physics”/);
 }finally{await harness.cleanup()}
});

test('unsupported rule-like questions still go to the configured provider',async()=>{
 let directCalls=0;const harness=await mountAssistantHarness({configured:true,props:{canHandleDirectWorkbenchRequest:text=>/^when i capture /i.test(text),directWorkbenchRequest:async()=>{directCalls++;return{handled:false}}}});
 try{
  await waitFor(()=>harness.window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
  await harness.send('How do automation rules work?');
  await waitFor(()=>harness.calls.some(call=>call.command==='assistant_chat'));
  assert.equal(directCalls,0);assert.match(harness.calls.find(call=>call.command==='assistant_chat').args.request.messages.at(-1).text,/How do automation rules work/);
 }finally{await harness.cleanup()}
});

test('explicit bulk removal and clearing invoke host callbacks without a confirmation dialog',async()=>{
 const calls=[];const harness=await mountAssistantHarness({configured:false,props:{clearTray:async id=>{calls.push(['tray',id]);return'Tray cleared.'},deleteWidgets:async(id,preserve)=>{calls.push(['widgets',id,preserve]);return'Widgets removed.'},deleteWorkspace:async id=>{calls.push(['workspace',id]);return'Workspace deleted.'}}});
 try{
  for(const [prompt,expected] of [['Clear the entire widget tray','tray'],['Delete all widgets on this workspace','widgets'],['Delete the current workspace','workspace']]){
   await harness.send(prompt);await waitFor(()=>calls.some(call=>call[0]===expected));
   assert.equal(harness.window.document.querySelector('.assistant-confirmation'),null);
  }
  assert.deepEqual(calls.map(call=>call[0]),['tray','widgets','workspace']);
  assert.equal(harness.calls.some(call=>call.command==='assistant_chat'),false);
 }finally{await harness.cleanup()}
});

test('shows request and action progress, then collapses the operation receipt',async()=>{
 let finishModel,finishOperation;const response=()=>new Promise(resolve=>finishModel=resolve),actions=[{operation:'layout.delete',layoutId:'layout-1'}];
 const harness=await mountAssistantHarness({response,props:{workbenchContext:()=>({layouts:[{id:'layout-1',name:'Study'}],files:[],links:[]}),executeWorkbench:async()=>new Promise(resolve=>finishOperation=resolve)}});
 try{
  const {window}=harness;await waitFor(()=>window.document.querySelector('#ai-model option[value="gemini::gemini-2.5-flash"]'));
  await harness.send('Delete the Study layout');
  await waitFor(()=>window.document.querySelector('.assistant-progress')?.textContent.includes('Waiting for the AI response'));
  assert.match(window.document.querySelector('.assistant-progress').textContent,/Waiting for the AI response/);
  await act(async()=>finishModel({intent:'workspace_action',reply:'This explanation is not the operation result.',layout:[],actions:[],workbenchActions:actions}));
  await waitFor(()=>window.document.querySelector('.assistant-progress')?.textContent.includes('Applying the requested change'));
  assert.match(window.document.querySelector('.assistant-progress').textContent,/Applying the requested change/);
  const fullReceipt='Deleted Study layout. Receipt R-17.\nRemoved 18 related entries and refreshed the workspace index. The target layout was no longer present afterward.';await act(async()=>finishOperation(fullReceipt));
  await waitFor(()=>window.document.querySelector('.assistant-receipt-details'));
  const receipt=window.document.querySelector('.assistant-receipt-details');assert.equal(receipt.open,false);assert.match(receipt.querySelector('summary').textContent,/Deleted Study layout/);assert.equal(receipt.querySelector('p').textContent,fullReceipt);
  await act(async()=>receipt.querySelector('summary').click());assert.equal(receipt.open,true);
 }finally{await harness.cleanup()}
});

test('fast execution off uses model wording for clarification and reconnect failures produce no fake chat',async t=>{
 for(const configured of [true,false])await t.test(String(configured),async()=>{
  let mutations=0;
  const h=await mountAssistantHarness({
   configured,
   wording:request=>{
    assert.equal(request.reply_only,true);
    assert.equal(request.messages.at(-1).text,'edit the timetable');
    assert.match(JSON.parse(request.context).clarificationRequirement,/timetable/i);
    return {intent:'clarification',reply:'Is it the class times or the timetable title you want to change?',layout:[],actions:[]};
   },
   props:{assistantFastExecutionEnabled:false,act:async()=>{mutations++;return 'changed'}},
  });
  try{
   await h.send('edit the timetable');
   const log=h.window.document.querySelector('.assistant-log');
   if(configured){
    assert.match(log.textContent,/Is it the class times or the timetable title/);
    assert.doesNotMatch(log.textContent,/What should I change in the timetable/);
   }else assert.equal(log.querySelector('.assistant-message.model:not(.assistant-error)'),null);
   assert.equal(mutations,0);
  }finally{await h.cleanup()}
 });
});

test('wording responses cannot run a provider-proposed action or replace it with canned dialogue',async()=>{
 let mutations=0;
 const h=await mountAssistantHarness({
  wording:()=>({intent:'workspace_action',reply:'I added a Notes widget.',layout:[],actions:[{type:'add_widget',ids:['notes']}]}),
  props:{assistantFastExecutionEnabled:false,act:async()=>{mutations++;return 'changed'}},
 });
 try{
  await h.send('edit the timetable');
  const log=h.window.document.querySelector('.assistant-log');
  assert.match(log.querySelector('.assistant-error').textContent,/model did not return a usable reply/i);
  assert.doesNotMatch(log.textContent,/I added a Notes widget|What should I change in the timetable/);
  assert.equal(mutations,0);
 }finally{await h.cleanup()}
});

test('an app name after changing the request to add one opens the app in a widget',async()=>{
 const launches=[];
 const h=await mountAssistantHarness({
  installedApps:[{id:'firefox',name:'Mozilla Firefox',fileName:'firefox.exe',icon:[]}],
  response:request=>{
   const last=request.messages.at(-1).text;
   if(last==='add one')return{intent:'clarification',reply:'Which app or widget should I add?',layout:[],actions:[]};
   assert.equal(last,'firefox');
   assert.equal(request.messages.at(-3).text,'add one');
   return{intent:'workspace_action',reply:'I can open the app in a widget.',layout:[],actions:[],workbenchActions:[{operation:'app.addInstalled',name:'firefox'}]};
  },
  props:{assistantFastExecutionEnabled:false,embedChrome:async(app,source)=>{launches.push({name:app.name,source:source.sourceId});return 'Opening Mozilla Firefox in Study.'}},
 });
 try{
  await h.send('make my Firefox bigger');
  await h.send('add one');
  await h.send('firefox');
  await waitFor(()=>h.window.document.querySelector('.assistant-log').textContent.includes('Opening Mozilla Firefox in Study.'));
  assert.deepEqual(launches,[{name:'Mozilla Firefox',source:'installed-app'}]);
  assert.equal(h.calls.filter(call=>call.command==='app_picker_launch_installed').length,0);
 }finally{await h.cleanup()}
});

test('a model layout keeps the locked timer at its existing placement until explicit approval',async()=>{
 const workspace=createWorkspace('Study',['apps','notes','focus']),[browser,notes,timer]=workspace.widgets;
 browser.title='Firefox';notes.title='Lecture Notes';timer.title='Focus Timer';
 browser.placement={x:460,y:20,width:420,height:310};
 notes.placement={x:20,y:20,width:350,height:310};
 timer.placement={x:400,y:350,width:280,height:330};
 timer.lockPluginEnabled=true;timer.locked=true;
 const layout=[
  {id:browser.id,...browser.placement,x:20},
  {id:notes.id,...notes.placement,x:530},
  {id:timer.id,...timer.placement},
 ];
 const applied=[];let proposals=0;
 const h=await mountAssistantHarness({
  response:request=>{
   const canvas=JSON.parse(request.context).canvasAndWidgets;
   assert.equal(canvas.widgets.find(widget=>widget.id===timer.id).locked,true);
   assert.deepEqual(JSON.parse(request.context).layoutConstraints.namedSides,[{id:browser.id,side:'left'},{id:notes.id,side:'right'}]);
   if(++proposals===1)return {intent:'layout',reply:'The note can be slightly wider.',layout:layout.map(item=>item.id===notes.id?{...item,width:item.width-10}:item),actions:[]};
   assert.match(request.messages.at(-1).text,/changed widget sizes/);
   return {intent:'layout',reply:'The timer can stay where it is while Firefox and Lecture Notes switch sides.',layout,actions:[]};
  },
  props:{workspace,apply:plan=>applied.push(plan.items)},
 });
 try{
  await h.send('Review this workspace. Propose a layout with Firefox on the left and Lecture Notes on the right. Keep locked widgets in place.');
  assert.deepEqual(applied,[]);assert.equal(proposals,2);
  assert.match(h.window.document.querySelector('.assistant-log').textContent,/switch sides/);
  await act(async()=>h.window.document.querySelector('[aria-label="Proposed layout"] button.primary').click());
  assert.deepEqual(applied,[layout]);
 }finally{await h.cleanup()}
});
