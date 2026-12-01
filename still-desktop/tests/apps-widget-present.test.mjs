import {after,test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement,act} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {JSDOM} from 'jsdom';
import {mockIPC,clearMocks} from '@tauri-apps/api/mocks';
import {createServer} from 'vite';

const vite=await createServer({server:{middlewareMode:true},appType:'custom'});
after(()=>vite.close());
const rect=(left,top,width,height)=>({x:left,y:top,left,top,right:left+width,bottom:top+height,width,height,toJSON(){return this}});
const waitFor=async(predicate)=>{const end=Date.now()+3000;while(Date.now()<end){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,10))}assert.ok(predicate(),'Timed out waiting for AppsWidget presentation')};
const setGlobal=(key,value)=>Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
const app=(id,{open=true,update=()=>{}}={})=>createElement(AppsWidget,{widget:{id,type:'apps',title:id,appName:'Test app',appKey:'test-app',appPanelOpen:open,placement:{x:0,y:0,width:620,height:500}},update,notify(){},obscured:false,workspaceActive:true});
let AppsWidget;

test('rendered AppsWidgets hide only lower native content under a higher card and recover without reattaching',async()=>{
 const dom=new JSDOM('<div class="canvas-view-shell"><div class="canvas-viewport" data-test="viewport"><div class="workspace-canvas"><div class="canvas-card" data-test="app-a" style="z-index:1"><div class="widget-content"><div id="root-a"></div><div class="widget-resize"></div></div></div><div class="canvas-card" data-test="app-b" style="z-index:2"><div class="widget-content"><div id="root-b"></div><div class="widget-resize"></div></div></div></div></div></div>',{url:'http://localhost',pretendToBeVisual:true});
 const oldGlobals=new Map();
 for(const key of ['window','document','navigator','HTMLElement','Element','Node','MutationObserver','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','getComputedStyle','isTauri','IS_REACT_ACT_ENVIRONMENT'])oldGlobals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const calls=[];let rootA,rootB,appARect=rect(100,100,620,500),appBRect=rect(300,220,620,500);
 try{
  const {window}=dom;setGlobal('window',window);setGlobal('document',window.document);setGlobal('navigator',window.navigator);setGlobal('HTMLElement',window.HTMLElement);setGlobal('Element',window.Element);setGlobal('Node',window.Node);setGlobal('MutationObserver',window.MutationObserver);setGlobal('ResizeObserver',class{observe(){}disconnect(){}});setGlobal('requestAnimationFrame',callback=>setTimeout(()=>callback(Date.now()),0));setGlobal('cancelAnimationFrame',clearTimeout);setGlobal('getComputedStyle',window.getComputedStyle.bind(window));setGlobal('isTauri',true);setGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  window.HTMLElement.prototype.getBoundingClientRect=function(){
   if(this.dataset.test==='viewport')return rect(100,0,900,700);
   if(this.hasAttribute('data-app-panel-occlusion'))return rect(420,300,180,110);
   const card=this.closest('.canvas-card'),id=card?.dataset.test;
   if(this.dataset.test==='app-a')return appARect;
   if(this.dataset.test==='app-b')return appBRect;
   if(this.classList.contains('widget-resize'))return id==='app-b'?rect(appBRect.right-32,appBRect.bottom-32,32,32):rect(appARect.right-32,appARect.bottom-32,32,32);
   if(this.classList.contains('widget-content')||this.classList.contains('app-panel-host'))return id==='app-b'?rect(appBRect.left,appBRect.top+50,appBRect.width,appBRect.height-50):rect(appARect.left,appARect.top+50,appARect.width,appARect.height-50);
   return rect(0,0,0,0);
  };
  ({default:AppsWidget}=await vite.ssrLoadModule('/src/AppsWidget.tsx'));
  mockIPC((command,args)=>{
   calls.push({command,args});
   if(command==='app_panel_open')return{hwnd:args.id==='app-a'?451:452,pid:args.id==='app-a'?902:903,minWidth:0,minHeight:0,requiredWidth:null,requiredHeight:null,measured:false,probing:false,shown:true};
   if(command==='app_panel_present')return{hwnd:args.id==='app-a'?451:452,pid:args.id==='app-a'?902:903,minWidth:0,minHeight:0,requiredWidth:null,requiredHeight:null,measured:false,probing:false,shown:args.visible};
   return null;
  },{shouldMockEvents:true});
  rootA=createRoot(window.document.querySelector('#root-a'));rootB=createRoot(window.document.querySelector('#root-b'));
  await act(async()=>{rootA.render(app('app-a'));rootB.render(app('app-b'))});
  const presentations=id=>calls.filter(call=>call.command==='app_panel_present'&&call.args.id===id);
  await waitFor(()=>presentations('app-a').length>0&&presentations('app-b').length>0);
  await waitFor(()=>presentations('app-a').at(-1).args.revision>0&&presentations('app-b').at(-1).args.revision>0);
  assert.deepEqual([presentations('app-a').at(-1).args.visible,presentations('app-b').at(-1).args.visible],[false,true],'only the lower app HWND is hidden');
  const moveHigher=async(next)=>{const previous=presentations('app-a').length;appBRect=next;const higher=window.document.querySelector('[data-test="app-b"]');higher.style.left=String(next.left)+'px';higher.style.top=String(next.top)+'px';higher.style.setProperty('--test-revision',String(previous));await waitFor(()=>presentations('app-a').length>previous);return presentations('app-a').at(-1).args.visible};
  assert.equal(await moveHigher(rect(100,100,160,40)),true,'overlap with the lower card header does not hide native content');
  assert.equal(await moveHigher(rect(300,220,620,500)),false,'overlap with lower native content hides that HWND');
  assert.equal(await moveHigher(rect(740,100,620,500)),true,'moving the higher card clear shows the same attached HWND');
  const moveLower=async(next)=>{const previous=presentations('app-a').length;appARect=next;const lower=window.document.querySelector('[data-test="app-a"]');lower.style.left=String(next.left)+'px';lower.style.setProperty('--test-revision',String(previous));await waitFor(()=>presentations('app-a').length>previous);return presentations('app-a').at(-1).args.visible};
  assert.equal(await moveLower(rect(80,100,620,500)),false,'native app pixels hide when the content crosses the sidebar edge');
  assert.equal(await moveLower(rect(100,100,620,500)),true,'native app pixels reappear when the content clears the sidebar edge');
  assert.equal(await moveLower(rect(500,100,620,500)),false,'native app pixels hide when the content crosses the opposite viewport edge');
  assert.equal(await moveLower(rect(100,100,620,500)),true,'native app pixels reappear when both horizontal edges are clear');
  appBRect=rect(300,220,620,500);const higher=window.document.querySelector('[data-test="app-b"]'),beforeMove=presentations('app-b').length;higher.style.left='300px';higher.style.top='220px';higher.style.setProperty('--test-revision','layout');
  await waitFor(()=>presentations('app-b').length>beforeMove);
  const layoutPanel=window.document.createElement('section');layoutPanel.setAttribute('data-app-panel-occlusion','');window.document.querySelector('.canvas-view-shell').append(layoutPanel);
  await waitFor(()=>presentations('app-b').at(-1).args.occlusions?.length===1);
  assert.equal(presentations('app-b').at(-1).args.visible,true,'the app stays visible beside the layout panel while Windows leaves a native cutout for it');
  assert.deepEqual(presentations('app-b').at(-1).args.occlusions,[{x:420,y:300,width:180,height:110}]);
  const beforeRemove=presentations('app-b').length;layoutPanel.remove();await waitFor(()=>presentations('app-b').length>beforeRemove);
  assert.deepEqual(presentations('app-b').at(-1).args.occlusions,[],'removing a layout panel removes its native cutout');
  assert.equal(presentations('app-b').at(-1).args.visible,true,'removing the layout panel restores the complete app region');
  const menu=window.document.createElement('div');menu.setAttribute('data-app-panel-occlusion','');menu.setAttribute('data-app-panel-hide','');window.document.querySelector('.canvas-view-shell').append(menu);await waitFor(()=>presentations('app-b').at(-1).args.visible===false);
  const beforeMenuRemoval=presentations('app-b').length;menu.remove();await waitFor(()=>presentations('app-b').length>beforeMenuRemoval&&presentations('app-b').at(-1).args.visible===true);
  const dock=window.document.createElement('section');window.document.querySelector('.canvas-view-shell').append(dock);dock.setAttribute('data-app-panel-occlusion','');dock.setAttribute('data-app-panel-hide','');await waitFor(()=>presentations('app-b').at(-1).args.visible===false);
  const beforeDockClose=presentations('app-b').length;dock.removeAttribute('data-app-panel-occlusion');dock.removeAttribute('data-app-panel-hide');await waitFor(()=>presentations('app-b').length>beforeDockClose&&presentations('app-b').at(-1).args.visible===true);dock.remove();
  assert.deepEqual(calls.filter(call=>call.command==='app_panel_open').map(call=>call.args.id).sort(),['app-a','app-b'],'visibility changes do not attach another window');
  assert.equal(calls.filter(call=>call.command==='app_panel_release').length,0,'visibility changes do not release either attached window');
 }finally{
  if(rootB)await act(async()=>rootB.unmount());if(rootA)await act(async()=>rootA.unmount());
  clearMocks();dom.window.close();
  for(const [key,descriptor] of oldGlobals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('a saved Apps widget shows a reopen action and launches its app inside the widget when clicked',async()=>{
 const dom=new JSDOM('<div class="workspace-canvas"><div class="canvas-viewport"><div class="canvas-card" style="z-index:1"><div class="widget-content"><div id="root"></div><div class="widget-resize"></div></div></div></div></div>',{url:'http://localhost',pretendToBeVisual:true});
 const oldGlobals=new Map();
 for(const key of ['window','document','navigator','HTMLElement','Element','Node','MutationObserver','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','getComputedStyle','isTauri','IS_REACT_ACT_ENVIRONMENT'])oldGlobals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const calls=[],updates=[];let root;
 try{
  const {window}=dom;setGlobal('window',window);setGlobal('document',window.document);setGlobal('navigator',window.navigator);setGlobal('HTMLElement',window.HTMLElement);setGlobal('Element',window.Element);setGlobal('Node',window.Node);setGlobal('MutationObserver',window.MutationObserver);setGlobal('ResizeObserver',class{observe(){}disconnect(){}});setGlobal('requestAnimationFrame',callback=>setTimeout(()=>callback(Date.now()),0));setGlobal('cancelAnimationFrame',clearTimeout);setGlobal('getComputedStyle',window.getComputedStyle.bind(window));setGlobal('isTauri',true);setGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  window.HTMLElement.prototype.getBoundingClientRect=function(){return rect(100,100,this.classList.contains('widget-content')?620:620,this.classList.contains('widget-content')?450:500)};
  ({default:AppsWidget}=await vite.ssrLoadModule('/src/AppsWidget.tsx'));
  mockIPC((command,args)=>{calls.push({command,args});if(command==='app_panel_open')return{hwnd:451,pid:902,minWidth:0,minHeight:0,requiredWidth:null,requiredHeight:null,measured:false,probing:false,shown:true};if(command==='app_panel_present')return{hwnd:451,pid:902,minWidth:0,minHeight:0,requiredWidth:null,requiredHeight:null,measured:false,probing:false,shown:args.visible};return null},{shouldMockEvents:true});
  root=createRoot(window.document.querySelector('#root'));await act(async()=>root.render(app('app-reopen',{open:false,update:patch=>updates.push(patch)})));
  const reopen=window.document.querySelector('button.primary[aria-label*="Test app"]');assert.ok(reopen,'the closed saved app has an explicit accessible reopen button');assert.match(reopen.textContent,/Reopen app in widget/i);
  await act(async()=>{reopen.dispatchEvent(new window.MouseEvent('click',{bubbles:true}));await waitFor(()=>calls.some(call=>call.command==='app_panel_open'))});
  assert.ok(updates.some(patch=>patch.appPanelOpen===true),'clicking reopen sets the widget open state');
  assert.equal(calls.filter(call=>call.command==='app_panel_open').length,1,'the existing app source opens through this widget');
 }finally{
  if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
  for(const [key,descriptor]of oldGlobals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('Chrome profile-picker success clears the saved open state and identifies the desktop window',async()=>{
 const dom=new JSDOM('<div class="workspace-canvas"><div class="canvas-viewport"><div class="canvas-card" style="z-index:1"><div class="widget-content"><div id="root"></div><div class="widget-resize"></div></div></div></div></div>',{url:'http://localhost',pretendToBeVisual:true});
 const oldGlobals=new Map();
 for(const key of ['window','document','navigator','HTMLElement','Element','Node','MutationObserver','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','getComputedStyle','isTauri','IS_REACT_ACT_ENVIRONMENT'])oldGlobals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const calls=[],updates=[],notifications=[];let root;
 try{
  const {window}=dom;setGlobal('window',window);setGlobal('document',window.document);setGlobal('navigator',window.navigator);setGlobal('HTMLElement',window.HTMLElement);setGlobal('Element',window.Element);setGlobal('Node',window.Node);setGlobal('MutationObserver',window.MutationObserver);setGlobal('ResizeObserver',class{observe(){}disconnect(){}});setGlobal('requestAnimationFrame',callback=>setTimeout(()=>callback(Date.now()),0));setGlobal('cancelAnimationFrame',clearTimeout);setGlobal('getComputedStyle',window.getComputedStyle.bind(window));setGlobal('isTauri',true);setGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  window.HTMLElement.prototype.getBoundingClientRect=function(){return rect(100,100,620,500)};
  ({default:AppsWidget}=await vite.ssrLoadModule('/src/AppsWidget.tsx'));
  mockIPC((command,args)=>{calls.push({command,args});if(command==='app_panel_open')return{hwnd:0,pid:0,minWidth:0,minHeight:0,requiredWidth:null,requiredHeight:null,measured:false,probing:false,shown:false,openedExternally:true};return null},{shouldMockEvents:true});
  root=createRoot(window.document.querySelector('#root'));await act(async()=>{root.render(createElement(AppsWidget,{widget:{id:'chrome-profile',type:'apps',title:'Chrome',appName:'Google Chrome',appKey:'chrome',appPanelOpen:true,placement:{x:0,y:0,width:620,height:500}},update:patch=>updates.push(patch),notify:message=>notifications.push(message),obscured:false,workspaceActive:true}))});
  await waitFor(()=>window.document.body.textContent.includes('Chrome is open in a separate Windows window, outside Still.'));
  assert.deepEqual(updates,[{appPanelOpen:false}],'external Chrome does not leave a stale panel-open intent that would relaunch the picker');
  assert.deepEqual(notifications,['Chrome opened in its own Windows window.']);
  assert.equal(calls.filter(call=>call.command==='app_panel_present').length,0,'the external Chrome window is not positioned or managed as a Still panel');
 }finally{
  if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
  for(const [key,descriptor]of oldGlobals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('an already-open Apps widget does not show a relaunch action while its native attachment is being recovered',async()=>{
 const dom=new JSDOM('<div class="workspace-canvas"><div class="canvas-viewport"><div class="canvas-card" style="z-index:1"><div class="widget-content"><div id="root"></div><div class="widget-resize"></div></div></div></div></div>',{url:'http://localhost',pretendToBeVisual:true});
 const oldGlobals=new Map();
 for(const key of ['window','document','navigator','HTMLElement','Element','Node','MutationObserver','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','getComputedStyle','isTauri','IS_REACT_ACT_ENVIRONMENT'])oldGlobals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let root;const calls=[];
 try{
  const {window}=dom;setGlobal('window',window);setGlobal('document',window.document);setGlobal('navigator',window.navigator);setGlobal('HTMLElement',window.HTMLElement);setGlobal('Element',window.Element);setGlobal('Node',window.Node);setGlobal('MutationObserver',window.MutationObserver);setGlobal('ResizeObserver',class{observe(){}disconnect(){}});setGlobal('requestAnimationFrame',callback=>setTimeout(()=>callback(Date.now()),0));setGlobal('cancelAnimationFrame',clearTimeout);setGlobal('getComputedStyle',window.getComputedStyle.bind(window));setGlobal('isTauri',true);setGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  window.HTMLElement.prototype.getBoundingClientRect=function(){return rect(100,100,620,500)};
  mockIPC((command,args)=>{calls.push({command,args});if(command==='app_panel_open')return{hwnd:451,pid:902,minWidth:0,minHeight:0,requiredWidth:null,requiredHeight:null,measured:false,probing:false,shown:true};if(command==='app_panel_present')return{hwnd:451,pid:902,minWidth:0,minHeight:0,requiredWidth:null,requiredHeight:null,measured:false,probing:false,shown:args.visible};return null},{shouldMockEvents:true});
  root=createRoot(window.document.querySelector('#root'));await act(async()=>{flushSync(()=>root.render(app('app-recovering',{open:true})));assert.equal(window.document.querySelector('[aria-label="Reopen Test app in widget"]'),null,'the saved open state suppresses a false relaunch action during native recovery');await waitFor(()=>calls.some(call=>call.command==='app_panel_present'))});
 }finally{
  if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
  for(const [key,descriptor]of oldGlobals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('a failed app relaunch clears stale open state and leaves a red retry button',async()=>{
 const dom=new JSDOM('<div class="workspace-canvas"><div class="canvas-viewport"><div class="canvas-card" style="z-index:1"><div class="widget-content"><div id="root"></div><div class="widget-resize"></div></div></div></div></div>',{url:'http://localhost',pretendToBeVisual:true});
 const oldGlobals=new Map();
 for(const key of ['window','document','navigator','HTMLElement','Element','Node','MutationObserver','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','getComputedStyle','isTauri','IS_REACT_ACT_ENVIRONMENT'])oldGlobals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const calls=[],updates=[];let root,open=false;
 try{
  const {window}=dom;setGlobal('window',window);setGlobal('document',window.document);setGlobal('navigator',window.navigator);setGlobal('HTMLElement',window.HTMLElement);setGlobal('Element',window.Element);setGlobal('Node',window.Node);setGlobal('MutationObserver',window.MutationObserver);setGlobal('ResizeObserver',class{observe(){}disconnect(){}});setGlobal('requestAnimationFrame',callback=>setTimeout(()=>callback(Date.now()),0));setGlobal('cancelAnimationFrame',clearTimeout);setGlobal('getComputedStyle',window.getComputedStyle.bind(window));setGlobal('isTauri',true);setGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  window.HTMLElement.prototype.getBoundingClientRect=function(){return rect(100,100,620,500)};
  ({default:AppsWidget}=await vite.ssrLoadModule('/src/AppsWidget.tsx'));
  mockIPC((command,args)=>{calls.push({command,args});if(command==='app_panel_open')throw new Error('launch failed');return null},{shouldMockEvents:true});
  const update=patch=>{updates.push(patch);if(patch.appPanelOpen!==undefined)open=patch.appPanelOpen;if(root)root.render(app('app-failed',{open,update}))};
  root=createRoot(window.document.querySelector('#root'));await act(async()=>{root.render(app('app-failed',{open,update}));await new Promise(resolve=>setTimeout(resolve,0))});
  const reopen=window.document.querySelector('button.primary[aria-label*="Test app"]');assert.ok(reopen);await act(async()=>{reopen.dispatchEvent(new window.MouseEvent('click',{bubbles:true}));await waitFor(()=>calls.some(call=>call.command==='app_panel_open'))});
  await act(async()=>waitFor(()=>updates.some(patch=>patch.appPanelOpen===false)&&window.document.querySelector('.app-panel-relaunch-failed')));
  assert.ok(calls.some(call=>call.command==='app_panel_open'));
  const retry=window.document.querySelector('button.app-panel-relaunch-failed[aria-invalid="true"]');assert.ok(retry,'the failed retry remains clearly marked and available');
 }finally{
  if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();
  for(const [key,descriptor]of oldGlobals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});

test('unstable native size probes retry at a bounded rate and stop after settling',async()=>{
 const dom=new JSDOM('<div class="workspace-canvas"><div class="canvas-viewport"><div class="canvas-card" style="z-index:1"><div class="widget-content"><div id="root"></div></div></div></div></div>',{url:'http://localhost',pretendToBeVisual:true});
 const keys=['window','document','navigator','HTMLElement','Element','Node','MutationObserver','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','getComputedStyle','isTauri','IS_REACT_ACT_ENVIRONMENT'],oldGlobals=new Map(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));let root;const calls=[];let probing=true;
 try{
  const {window}=dom;for(const key of ['window','document','navigator','HTMLElement','Element','Node','MutationObserver'])setGlobal(key,key==='window'?window:window[key]);setGlobal('ResizeObserver',class{observe(){}disconnect(){}});setGlobal('requestAnimationFrame',callback=>setTimeout(()=>callback(Date.now()),0));setGlobal('cancelAnimationFrame',clearTimeout);setGlobal('getComputedStyle',window.getComputedStyle.bind(window));setGlobal('isTauri',true);setGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  window.HTMLElement.prototype.getBoundingClientRect=function(){return rect(100,100,620,500)};
  ({default:AppsWidget}=await vite.ssrLoadModule('/src/AppsWidget.tsx'));
  mockIPC((command,args)=>{if(command==='app_panel_present')calls.push(Date.now());if(command==='app_panel_open'||command==='app_panel_present')return{hwnd:451,pid:902,minWidth:0,minHeight:0,requiredWidth:null,requiredHeight:null,measured:false,probing:command==='app_panel_present'&&probing,shown:args.visible??true};return null},{shouldMockEvents:true});
  root=createRoot(window.document.querySelector('#root'));await act(async()=>root.render(app('probing')));await waitFor(()=>calls.length>=1);
  await new Promise(resolve=>setTimeout(resolve,80));assert.ok(calls.length<=2,'initial layout events may coalesce but probing must not trigger a frame-rate retry loop');
  const initial=calls.length;await waitFor(()=>calls.length>initial);assert.ok(calls.at(-1)-calls[0]>=100,'a probe retry is delayed');
  probing=false;const beforeSettle=calls.length;await waitFor(()=>calls.length>beforeSettle);const settled=calls.length;await new Promise(resolve=>setTimeout(resolve,180));assert.equal(calls.length,settled,'retries stop when sizing settles');
 }finally{if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();for(const [key,descriptor] of oldGlobals)descriptor?Object.defineProperty(globalThis,key,descriptor):delete globalThis[key]}
});
