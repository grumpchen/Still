import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement,act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {JSDOM} from 'jsdom';
import {createInitialState,createWidget,parseState} from '../src/domain/workspaces.ts';

test('widget bar shows saved tags and allows direct color selection',async()=>{
 const {createServer}=await import('vite');
 const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true,entries:[]}});
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
 const oldGlobals=new Map();
 for(const key of ['window','document','navigator','HTMLElement','Element','Node','MutationObserver','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','getComputedStyle','IS_REACT_ACT_ENVIRONMENT'])oldGlobals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 let root,currentState;
 const setGlobal=(key,value)=>Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 try{
  const {window}=dom;setGlobal('window',window);setGlobal('document',window.document);setGlobal('navigator',window.navigator);setGlobal('HTMLElement',window.HTMLElement);setGlobal('Element',window.Element);setGlobal('Node',window.Node);setGlobal('MutationObserver',window.MutationObserver);setGlobal('ResizeObserver',class{observe(){}disconnect(){}});setGlobal('requestAnimationFrame',window.requestAnimationFrame.bind(window));setGlobal('cancelAnimationFrame',window.cancelAnimationFrame.bind(window));setGlobal('getComputedStyle',window.getComputedStyle.bind(window));setGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  const state=createInitialState(),widget=createWidget('notes'),underlay=createWidget('files');widget.id='tagged-note';widget.title='Quick note';widget.tagColor='blue';widget.taskStatus='done';state.globalPluginEnabled['task-status']=true;underlay.id='underlay-file';underlay.title='Reference';state.workspaces[0].widgets=[widget,underlay];
  const {default:WorkspaceCanvas}=await vite.ssrLoadModule('/src/WorkspaceCanvas.tsx');
  function Host(){const [current,setCurrent]=useState(state);currentState=current;return createElement(WorkspaceCanvas,{workspaceId:current.workspaces[0].id,transferWidget(){},setWorkspaceDropTarget(){},openAppsDialog(){},editTray(){},presets:current.presets,savePresets(){},openPreset(){},editPreset(){},removePreset(){},renamePreset(){},renameGroup(){},globalPluginEnabled:current.globalPluginEnabled,widgets:current.workspaces[0].widgets,groups:[],updateGroup(){},saveToGroup(){},openGroup(){},editGroup(){},removeGroup(){},openGroupWidget(){},update:(id,patch)=>setCurrent(s=>({...s,workspaces:s.workspaces.map(workspace=>({...workspace,widgets:workspace.widgets.map(item=>item.id===id?{...item,...patch}:item)}))})),add(){},remove(){},begin(){},bringToFront(){},notify(){},obscured:false,openResource(){},openDropped(){},pickApp(){},saveApp(){},appAttachments:{},appAttachmentHandled(){}})}
  root=createRoot(window.document.querySelector('#root'));await act(async()=>root.render(createElement(Host)));
  let customize=window.document.querySelector('[aria-label="Add an add-on to Quick note"]');assert.ok(customize,'the widget header exposes its add-on button');assert.equal(customize.textContent,'+');
  let customizeRect={top:100,right:500,bottom:126,left:474,width:26,height:26,x:474,y:100,toJSON(){return this}};customize.getBoundingClientRect=()=>customizeRect;
  await act(async()=>customize.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  const pluginMenu=window.document.querySelector('.widget-plugin-menu');assert.ok(pluginMenu,'the plus button opens the add-on list');assert.equal(window.document.querySelector('.widget-tag-palette'),null,'the plus button does not open tag colors');assert.equal(pluginMenu.closest('.canvas-card'),null,'the menu escapes card clipping and native content');assert.equal(pluginMenu.style.top,'60px','the menu opens above the widget header');assert.equal(pluginMenu.querySelector('[aria-label="Add Color tag plugin"], [aria-label="Add task status"]'),null);assert.equal(pluginMenu.textContent.includes('Startup behavior'),false,'startup policy is not part of the plugin adder');
  await act(async()=>{customizeRect={...customizeRect,top:150,right:520,bottom:176,left:494,y:150};window.document.querySelector('.canvas-card').style.left='32px';await new Promise(resolve=>setTimeout(resolve,0))});
  assert.equal(pluginMenu.style.top,'110px','the add-on list follows the widget when it moves');assert.equal(pluginMenu.style.right,String(window.innerWidth-520)+'px');
  assert.equal(window.document.querySelector('#widget-tagged-note .widget-task-status'),null);
  assert.equal(window.document.querySelector('.widget-active-tag')?.getAttribute('data-tag-color'),'blue');
  let tagButton=window.document.querySelector('button.widget-active-tag');assert.ok(tagButton,'the widget header exposes the color picker directly');
  await act(async()=>tagButton.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  let colorChoice=window.document.querySelector('.widget-tag-palette [aria-label="Red color tag"]');assert.ok(colorChoice,'the header color button opens the palette outside the card');assert.equal(colorChoice.closest('.canvas-card'),null);
  await act(async()=>colorChoice.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  assert.equal(currentState.workspaces[0].widgets[0].tagColor,'red','choosing a color updates the widget');
  tagButton=window.document.querySelector('button.widget-active-tag');await act(async()=>tagButton.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  colorChoice=window.document.querySelector('.widget-tag-palette [aria-label="Blue color tag"]');assert.ok(colorChoice);await act(async()=>colorChoice.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  assert.equal(currentState.workspaces[0].widgets[0].tagColor,'blue','the selected color can be changed back');
  await act(async()=>window.document.body.dispatchEvent(new window.MouseEvent('pointerdown',{bubbles:true})));
  customize=window.document.querySelector('[aria-label="Add an add-on to Quick note"]');
  await act(async()=>customize.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  const addPin=window.document.querySelector('[aria-label="Add Pin to Front plugin"]');assert.ok(addPin,'Pin to Front is offered as a widget add-on');
  await act(async()=>addPin.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  assert.equal(currentState.workspaces[0].widgets[0].pinPluginEnabled,true);assert.equal(currentState.workspaces[0].widgets[0].pinned,true);
  assert.equal(parseState(JSON.stringify(currentState)).workspaces[0].widgets[0].pinned,true,'the pin preference survives workspace serialization');
  const pinToggle=window.document.querySelector('.widget-pin-toggle');assert.ok(pinToggle);assert.equal(pinToggle.getAttribute('aria-pressed'),'true');
  assert.ok(Number(window.document.querySelector('[data-widget-id="tagged-note"]').style.zIndex)>Number(window.document.querySelector('[data-widget-id="underlay-file"]').style.zIndex),'the pinned card stays above an overlapping card');
  await act(async()=>pinToggle.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  assert.equal(currentState.workspaces[0].widgets[0].pinned,false);assert.ok(Number(window.document.querySelector('[data-widget-id="tagged-note"]').style.zIndex)<Number(window.document.querySelector('[data-widget-id="underlay-file"]').style.zIndex),'unpinning restores ordinary canvas stacking');
  const pinnedAgain=window.document.querySelector('.widget-pin-toggle');await act(async()=>pinnedAgain.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  customize=window.document.querySelector('[aria-label="Add an add-on to Quick note"]');await act(async()=>customize.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  const removePin=window.document.querySelector('[aria-label="Remove Pin to Front plugin"]');assert.ok(removePin);await act(async()=>removePin.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  assert.equal(currentState.workspaces[0].widgets[0].pinPluginEnabled,false);assert.equal(currentState.workspaces[0].widgets[0].pinned,false);assert.equal(window.document.querySelector('.widget-pin-toggle'),null);
  const minimize=window.document.querySelector('[aria-label="Minimize Quick note"]');assert.ok(minimize,'widget minimize remains available');
  await act(async()=>minimize.dispatchEvent(new window.MouseEvent('click',{bubbles:true})));
  const minimizedTag=window.document.querySelector('.widget-minimized-tag[data-tag-color="blue"]');assert.ok(minimizedTag,'the color remains visible on the minimized widget');
  assert.match(minimizedTag.closest('.widget-minimized-button').getAttribute('aria-label'),/Blue.*tag/i,'the minimized widget announces its color tag');
 }finally{
  if(root)await act(async()=>root.unmount());dom.window.close();await vite.close();
  for(const [key,descriptor]of oldGlobals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});
