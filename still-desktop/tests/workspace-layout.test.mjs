import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement,act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {JSDOM} from 'jsdom';
import {mockIPC,clearMocks} from '@tauri-apps/api/mocks';
import {createWidget,minimizeWidgetInstance} from '../src/domain/workspaces.ts';
import {createServer} from 'vite';

const rect=(left,top,width,height)=>({x:left,y:top,left,top,right:left+width,bottom:top+height,width,height,toJSON(){return this}});
const setGlobal=(key,value)=>Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true,entries:[]}});
after(()=>vite.close());

async function setup(widgets,canvasFrameRate='display',onSaveGroup=()=>{}){
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),oldGlobals=new Map(),{window}=dom;
 for(const key of ['window','document','navigator','HTMLElement','Element','Node','CustomEvent','MutationObserver','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','getComputedStyle','isTauri','IS_REACT_ACT_ENVIRONMENT'])oldGlobals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const pendingFrames=new Set();setGlobal('window',window);setGlobal('document',window.document);setGlobal('navigator',window.navigator);setGlobal('HTMLElement',window.HTMLElement);setGlobal('Element',window.Element);setGlobal('Node',window.Node);setGlobal('CustomEvent',window.CustomEvent);setGlobal('MutationObserver',window.MutationObserver);setGlobal('ResizeObserver',class{observe(){}disconnect(){}});setGlobal('requestAnimationFrame',callback=>{const timer=setTimeout(()=>{pendingFrames.delete(timer);callback(Date.now())},0);pendingFrames.add(timer);return timer});setGlobal('cancelAnimationFrame',timer=>{pendingFrames.delete(timer);clearTimeout(timer)});setGlobal('getComputedStyle',window.getComputedStyle.bind(window));setGlobal('isTauri',false);setGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const placementFlushes=[];window.HTMLElement.prototype.getBoundingClientRect=function(){if(this.classList.contains('canvas-viewport'))return rect(0,0,1200,700);if(this.classList.contains('workspace-canvas'))return rect(0,0,1800,700);const card=this.closest('.canvas-card');if(!card)return rect(0,0,0,0);const left=Number.parseFloat(card.style.left)||0,top=Number.parseFloat(card.style.top)||0,width=Number.parseFloat(card.style.width)||420,height=Number.parseFloat(card.style.height)||320;if(this===card){if(card.style.transition==='none'&&!card.style.transform)placementFlushes.push({left,top,width,height,gestureActive:card.classList.contains('gesture-card')});return rect(left,top,width,height)}return rect(left,top,width,height)};
 Object.defineProperties(window.HTMLElement.prototype,{clientWidth:{configurable:true,get(){return this.classList.contains('canvas-viewport')?1200:0}},clientHeight:{configurable:true,get(){return this.classList.contains('canvas-viewport')?700:0}},scrollLeft:{configurable:true,writable:true,value:0},scrollTop:{configurable:true,writable:true,value:0},setPointerCapture:{configurable:true,value(){}},hasPointerCapture:{configurable:true,value(){return true}},releasePointerCapture:{configurable:true,value(){}}});
 documentElement(window.document).elementFromPoint=()=>null;
 mockIPC(()=>null,{shouldMockEvents:true});
 const {default:WorkspaceCanvas}=await vite.ssrLoadModule('/src/WorkspaceCanvas.tsx');
 let currentState,root,updates=0,lastCommitStyle;
 function Host(){const [current,setCurrent]=useState(widgets),[mode,setMode]=useState('picker');currentState={widgets:current,mode};const update=(id,patch)=>{updates++;const card=window.document.getElementById('widget-'+id);lastCommitStyle=card?{left:card.style.left,top:card.style.top,transform:card.style.transform}:undefined;setCurrent(items=>items.map(item=>item.id===id?{...item,...patch}:item))};return createElement(WorkspaceCanvas,{workspaceId:'study',canvasFrameRate,transferWidget(){},setWorkspaceDropTarget(){},openAppsDialog(){},editTray(){},presets:[],savePresets(){},openPreset(){},editPreset(){},removePreset(){},renamePreset(){},widgets:current,groups:[],updateGroup(){},saveToGroup:onSaveGroup,openGroup(){},editGroup(){},removeGroup(){},openGroupWidget(){},update,add(){},remove(){},begin(){},bringToFront(id){setCurrent(items=>[...items.filter(item=>item.id!==id),...items.filter(item=>item.id===id)])},notify(){},obscured:false,openResource(){},openDropped(){},pickApp(){},saveApp(){},appAttachments:{},appAttachmentHandled(){},layoutMode:mode,setLayoutMode:setMode})}
 root=createRoot(window.document.querySelector('#root'));await act(async()=>root.render(createElement(Host)));
 const pointer=(type,x,y)=>{const event=new window.Event(type,{bubbles:true,cancelable:true});Object.defineProperties(event,{button:{value:0},pointerId:{value:1},clientX:{value:x},clientY:{value:y}});return event};
 return{dom,window,get currentState(){return currentState},get updates(){return updates},get lastCommitStyle(){return lastCommitStyle},get placementFlushes(){return placementFlushes},root,pointer,cleanup:async()=>{if(root)await act(async()=>root.unmount());for(const timer of pendingFrames)clearTimeout(timer);pendingFrames.clear();await new Promise(resolve=>setTimeout(resolve,0));clearMocks();dom.window.close();for(const [key,descriptor]of oldGlobals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}}};
}
function documentElement(document){return document}

test('bursts of pointer movement coalesce into one canvas update and pointer-up flushes the final position',async()=>{
 const notes=createWidget('notes');notes.id='notes';const app=await setup([notes],'display');
 try{
  const header=app.window.document.querySelector('#widget-notes .widget-move');
  await act(async()=>header.dispatchEvent(app.pointer('pointerdown',20,20)));
  await act(async()=>{for(const x of [30,40,50,60])header.dispatchEvent(app.pointer('pointermove',x,20));await new Promise(resolve=>setTimeout(resolve,10))});
  assert.equal(app.updates,0,'pointer movement updates the visual preview without rewriting workspace state');
  assert.equal(app.currentState.widgets[0].placement.x,0,'the saved placement stays unchanged during the gesture');
  assert.equal(app.window.document.querySelector('#widget-notes').style.transform,'translate3d(40px,0px,0)','the card follows the pointer using a compositor transform');
  await act(async()=>header.dispatchEvent(app.pointer('pointerup',70,20)));
  assert.equal(app.updates,1,'the final placement is committed once when the gesture ends');
  assert.equal(app.window.document.querySelector('#widget-notes').style.transform,'','the compositor transform is cleared when the final layout is committed');
  assert.equal(app.lastCommitStyle.left,'50px','the visual position is already at the destination before React commits it');
  assert.equal(app.lastCommitStyle.transform,'','the visual transform is cleared only after the destination geometry is applied');
  const finalPlacement=app.currentState.widgets[0].placement;
  assert.deepEqual(app.placementFlushes.at(-1),{left:50,top:0,width:finalPlacement.width,height:finalPlacement.height,gestureActive:true},'the destination geometry is laid out while drag transitions are still disabled');
  assert.equal(app.window.document.querySelector('#widget-notes').style.left,'50px','the saved card position matches the final pointer location');
  assert.equal(app.currentState.widgets[0].placement.x,50,'pointer-up applies the exact final position even if a frame was pending');
 }finally{await app.cleanup()}
});

test('drag release applies destination geometry before clearing the visual transform',()=>{
 const canvas=readFileSync(new URL('../src/WorkspaceCanvas.tsx',import.meta.url),'utf8');
 assert.match(canvas,/function writeCardPlacement\(id:string,p:Placement\)\{const card=document\.getElementById\('widget-'\+id\);if\(!card\)return;card\.style\.transition='none';card\.style\.left=[\s\S]*?card\.style\.height=[\s\S]*?card\.style\.transform='';card\.style\.transformOrigin='';void card\.getBoundingClientRect\(\);card\.style\.removeProperty\('transition'\)\}/);
});

test('lost pointer capture commits the Notes drag instead of restoring its original position',async()=>{
 const notes=createWidget('notes');notes.id='notes';const app=await setup([notes],'display');
 try{
  const header=app.window.document.querySelector('#widget-notes .widget-move');
  await act(async()=>header.dispatchEvent(app.pointer('pointerdown',20,20)));
  await act(async()=>{header.dispatchEvent(app.pointer('pointermove',40,20));await new Promise(resolve=>setTimeout(resolve,10))});
  await act(async()=>header.dispatchEvent(app.pointer('lostpointercapture',50,20)));
  assert.equal(app.updates,1,'losing pointer capture finishes the active drag once');
  assert.equal(app.currentState.widgets[0].placement.x,30,'the last pointer position is kept instead of rolling back');
  assert.equal(app.window.document.querySelector('#widget-notes').style.left,'30px');
 }finally{await app.cleanup()}
});

test('resizing a Notes widget keeps its top-left corner anchored',async()=>{
 const notes=createWidget('notes');notes.id='notes';const original={...notes.placement},app=await setup([notes],'display');
 try{
  const handle=app.window.document.querySelector('#widget-notes .widget-resize'),card=app.window.document.querySelector('#widget-notes');
  await act(async()=>handle.dispatchEvent(app.pointer('pointerdown',original.x+original.width,original.y+original.height)));
  await act(async()=>{handle.dispatchEvent(app.pointer('pointermove',original.x+original.width+40,original.y+original.height+50));await new Promise(resolve=>setTimeout(resolve,10))});
  assert.equal(card.style.left,original.x+'px','resizing must not change the widget left edge');
  assert.equal(card.style.top,original.y+'px','resizing must not change the widget top edge');
  assert.equal(card.style.width,original.width+40+'px','the live preview applies the requested width without moving its left edge');
  assert.equal(card.style.height,original.height+50+'px','the live preview applies the requested height without moving its top edge');
  await act(async()=>handle.dispatchEvent(app.pointer('pointerup',original.x+original.width+40,original.y+original.height+50)));
  assert.equal(app.currentState.widgets[0].placement.x,original.x);
  assert.equal(app.currentState.widgets[0].placement.y,original.y);
  assert.equal(card.style.transform,'','the committed card uses its new geometry without a preview transform');
 }finally{await app.cleanup()}
});

test('duplicate widget labels keep their instance numbers after canvas counts are precomputed',async()=>{
 const first=createWidget('notes');first.id='notes-1';first.instanceNumber=1;
 const second=createWidget('notes');second.id='notes-2';second.instanceNumber=2;
 const app=await setup([first,second]);
 try{
  assert.equal(app.window.document.querySelector('#widget-notes-1 .widget-move')?.getAttribute('aria-label'),'Move Notes 1');
  assert.equal(app.window.document.querySelector('#widget-notes-2 .widget-move')?.getAttribute('aria-label'),'Move Notes 2');
 }finally{await app.cleanup()}
});

test('bringing a Notes card to front preserves its absolute canvas placement',async()=>{
 const first=createWidget('notes');first.id='notes-1';first.placement={...first.placement,x:40,y:60};
 const second=createWidget('notes');second.id='notes-2';second.placement={...second.placement,x:520,y:90};
 const app=await setup([first,second]);
 try{
  const outer=app.window.document.createElement('div');outer.className='liquid-glass';
  const root=app.window.document.querySelector('#root');root.className='app glass-widget-headers';root.parentNode.replaceChild(outer,root);outer.append(root);
  const stylesheet=app.window.document.createElement('style');stylesheet.textContent=readFileSync(new URL('../src/canvas.css',import.meta.url),'utf8');app.window.document.head.append(stylesheet);
  const firstCard=app.window.document.querySelector('#widget-notes-1'),secondCard=app.window.document.querySelector('#widget-notes-2');
  const before={first:{left:firstCard.style.left,top:firstCard.style.top},second:{left:secondCard.style.left,top:secondCard.style.top}};
  assert.equal(app.window.getComputedStyle(firstCard).position,'absolute','the glass surface must keep the shared canvas positioning rule');
  const header=firstCard.querySelector('.widget-move');
  await act(async()=>header.dispatchEvent(app.pointer('pointerdown',600,100)));
  await act(async()=>header.dispatchEvent(app.pointer('pointerup',600,100)));
  assert.deepEqual(app.currentState.widgets.map(widget=>widget.id),['notes-2','notes-1'],'the interacted card is brought to the front');
  assert.equal(app.window.getComputedStyle(firstCard).position,'absolute');
  assert.deepEqual({first:{left:firstCard.style.left,top:firstCard.style.top},second:{left:secondCard.style.left,top:secondCard.style.top}},before,'reordering changes stacking only and preserves both canvas coordinates');
 }finally{await app.cleanup()}
});

test('canvas placement reconciliation pauses while a widget is moving',()=>{
 const canvas=readFileSync(new URL('../src/WorkspaceCanvas.tsx',import.meta.url),'utf8');
 assert.match(canvas,/useEffect\(\(\)=>\{if\(active\|\|!workspaceActive\|\|viewportWidth<=0\|\|viewportHeight<=0\)return;for\(const w of latestWidgets\.current\)/);
 assert.match(canvas,/\},\[active,workspaceActive,viewportWidth,viewportHeight,extent,height\]\)/);
});

test('a dragged widget snaps to a highlighted zone and Snap Assist places another in an open zone',async()=>{
 const notes=createWidget('notes');notes.id='notes';const apps=createWidget('apps');apps.id='apps';
 const app=await setup([notes,apps]);
 try{
  await act(async()=>app.window.document.querySelector('[aria-label="Side by side"]').click());
  assert.equal(app.window.document.querySelectorAll('[data-snap-zone]').length,2);
  const header=app.window.document.querySelector('#widget-notes .widget-move');
  await act(async()=>header.dispatchEvent(app.pointer('pointerdown',20,20)));
  await act(async()=>{header.dispatchEvent(app.pointer('pointermove',900,320));await new Promise(resolve=>setTimeout(resolve,10))});
  assert.equal(app.window.document.querySelector('[data-snap-zone="1"]').classList.contains('snap-layout-zone-hover'),true);
  await act(async()=>header.dispatchEvent(app.pointer('pointerup',900,320)));
  assert.equal(app.currentState.widgets.find(widget=>widget.id==='notes').placement.x,606);
  assert.equal(app.currentState.widgets.find(widget=>widget.id==='apps').minimized,false,'unselected widgets remain open for Snap Assist');
  const appsOffer=app.window.document.querySelector('.snap-assist-widgets button');
  assert.equal(appsOffer.textContent,'Apps');
  await act(async()=>appsOffer.click());
  const snappedApps=app.currentState.widgets.find(widget=>widget.id==='apps');
  assert.deepEqual([snappedApps.placement.x,snappedApps.placement.width],[6,588]);
  assert.equal(snappedApps.minimized,false);
  assert.equal(app.currentState.mode,null,'finishing the last zone exits layout mode');
  assert.equal(app.window.document.querySelector('.canvas-viewport').classList.contains('layout-scroll-locked'),false,'canvas scrolling is restored when the layout is complete');
  assert.equal(app.window.document.querySelector('[data-snap-zone]'),null,'completed layout highlights are dismissed');
 }finally{await app.cleanup()}
});

test('dragging into an occupied zone leaves the blocker in empty space until the user chooses it in Snap Assist',async()=>{
 const notes=createWidget('notes');notes.id='notes';notes.placement={x:20,y:20,width:400,height:300};
 const apps=createWidget('apps');apps.id='apps';apps.placement={x:80,y:80,width:400,height:300};
 const app=await setup([notes,apps]);
 try{
  await act(async()=>app.window.document.querySelector('[aria-label="Side by side"]').click());
  const header=app.window.document.querySelector('#widget-notes .widget-move');
  await act(async()=>header.dispatchEvent(app.pointer('pointerdown',20,20)));
  await act(async()=>{header.dispatchEvent(app.pointer('pointermove',120,180));await new Promise(resolve=>setTimeout(resolve,10))});
  await act(async()=>header.dispatchEvent(app.pointer('pointerup',120,180)));
  assert.deepEqual([app.currentState.widgets.find(widget=>widget.id==='notes').placement.x,app.currentState.widgets.find(widget=>widget.id==='notes').placement.width],[6,588]);
  const movedApps=app.currentState.widgets.find(widget=>widget.id==='apps');
  assert.equal(movedApps.placement.width,400,'displaced widgets keep their original size until selected');
  assert.notDeepEqual([movedApps.placement.x,movedApps.placement.y,movedApps.placement.width,movedApps.placement.height],[606,6,588,688],'the displaced widget is not auto-arranged into the next layout zone');
  const snappedNotes=app.currentState.widgets.find(widget=>widget.id==='notes');
  assert.equal(movedApps.placement.x<snappedNotes.placement.x+snappedNotes.placement.width&&movedApps.placement.x+movedApps.placement.width>snappedNotes.placement.x&&movedApps.placement.y<snappedNotes.placement.y+snappedNotes.placement.height&&movedApps.placement.y+movedApps.placement.height>snappedNotes.placement.y,false,'the blocker moves into empty visible space');
  assert.equal(app.window.document.querySelector('.snap-assist-widgets button')?.textContent,'Apps','the blocker stays available for the user to choose next');
  assert.equal(app.currentState.mode,'halves','layout stays active while there is still an unfilled zone');
  await act(async()=>app.window.document.querySelector('.snap-assist-widgets button').click());
  assert.deepEqual([app.currentState.widgets.find(widget=>widget.id==='apps').placement.x,app.currentState.widgets.find(widget=>widget.id==='apps').placement.width],[606,588]);
  assert.equal(app.currentState.mode,null,'choosing the final widget exits layout mode');
  assert.equal(app.window.document.querySelector('.canvas-viewport').classList.contains('layout-scroll-locked'),false,'scrolling resumes after the layout is complete');
 }finally{await app.cleanup()}
});

test('a minimized widget remains draggable while layout mode is active',async()=>{
 const notes=createWidget('notes');notes.id='notes';const minimized=minimizeWidgetInstance(notes,1200,700);minimized.placement={x:20,y:20,width:136,height:42};minimized.restorePlacement={...notes.placement,x:20,y:20};
 const app=await setup([minimized]);
 try{
  await act(async()=>app.window.document.querySelector('[aria-label="Side by side"]').click());
  const button=app.window.document.querySelector('#widget-notes .widget-minimized-button');
  await act(async()=>button.dispatchEvent(app.pointer('pointerdown',20,20)));
  await act(async()=>{button.dispatchEvent(app.pointer('pointermove',140,100));await new Promise(resolve=>setTimeout(resolve,10))});
  await act(async()=>button.dispatchEvent(app.pointer('pointerup',140,100)));
  assert.deepEqual([app.currentState.widgets[0].placement.x,app.currentState.widgets[0].placement.y],[140,100]);
  assert.deepEqual([app.currentState.widgets[0].restorePlacement.x,app.currentState.widgets[0].restorePlacement.y],[140,100]);
  assert.equal(app.currentState.mode,'halves','moving a minimized card does not consume a layout zone or end layout mode');
 }finally{await app.cleanup()}
});

test('layout moves a minimized blocker and keeps its restore position in sync',async()=>{
 const notes=createWidget('notes');notes.id='notes';const minimized=minimizeWidgetInstance(notes,1200,700);minimized.placement={x:20,y:20,width:136,height:42};
 const apps=createWidget('apps');apps.id='apps';apps.placement={x:20,y:20,width:400,height:300};
 const app=await setup([minimized,apps]);
 try{
  await act(async()=>app.window.document.querySelector('[aria-label="Side by side"]').click());
  const header=app.window.document.querySelector('#widget-apps .widget-move');
  await act(async()=>header.dispatchEvent(app.pointer('pointerdown',20,20)));
  await act(async()=>{header.dispatchEvent(app.pointer('pointermove',300,300));await new Promise(resolve=>setTimeout(resolve,10))});
  await act(async()=>header.dispatchEvent(app.pointer('pointerup',300,300)));
  const moved=app.currentState.widgets.find(widget=>widget.id==='notes'),snapped=app.currentState.widgets.find(widget=>widget.id==='apps');
  assert.equal(moved.minimized,true);
  assert.equal(moved.placement.width,136);
  assert.deepEqual([moved.restorePlacement.x,moved.restorePlacement.y],[moved.placement.x,moved.placement.y],'restoring the widget keeps it at the visible moved location');
  assert.equal(moved.placement.x<snapped.placement.x+snapped.placement.width&&moved.placement.x+moved.placement.width>snapped.placement.x&&moved.placement.y<snapped.placement.y+snapped.placement.height&&moved.placement.y+moved.placement.height>snapped.placement.y,false,'the compact blocker is placed outside the chosen zone');
  assert.equal(app.window.document.querySelector('#widget-notes .widget-minimized-button')!==null,true,'the minimized widget remains available to drag');
 }finally{await app.cleanup()}
});

test('choosing a layout temporarily disables canvas scrolling until layout mode closes',async()=>{
 const notes=createWidget('notes');notes.id='notes';const app=await setup([notes]);
 try{
  const viewport=app.window.document.querySelector('.canvas-viewport');
  assert.equal(viewport.classList.contains('layout-scroll-locked'),false);
  assert.equal(app.window.document.querySelector('.canvas-overview'),null,'the layout picker keeps the map out of the control area');
  await act(async()=>app.window.document.querySelector('[aria-label="Side by side"]').click());
  assert.equal(viewport.classList.contains('layout-scroll-locked'),true);
  assert.equal(app.window.document.querySelector('.canvas-overview'),null,'the workspace map is hidden so it cannot cover Snap Assist');
  await act(async()=>app.window.document.querySelector('[aria-label="Exit layout mode"]').click());
  assert.equal(viewport.classList.contains('layout-scroll-locked'),false);
  assert.notEqual(app.window.document.querySelector('.canvas-overview'),null,'the workspace map returns after layout mode closes');
 }finally{await app.cleanup()}
});

test('link add-on snaps by dragging and moves, minimizes and restores both widgets',async()=>{
 const first=createWidget('notes'),second=createWidget('desmos');first.id='linked-notes';second.id='linked-calculator';first.title='Notes A';second.title='Calculator B';first.placement={...first.placement,x:50,y:50};second.placement={...second.placement,x:650,y:50};
 const app=await setup([first,second]);
 try{
  const click=async node=>{assert.ok(node);await act(async()=>node.dispatchEvent(new app.window.MouseEvent('click',{bubbles:true})))};
  await click(app.window.document.querySelector('#widget-linked-notes .widget-customize-control'));
  await click([...app.window.document.querySelectorAll('.widget-plugin-menu button')].find(node=>node.textContent.includes('Link widgets')));
  const dragged=app.window.document.querySelector('#widget-linked-notes .widget-move');
  const delta=second.placement.x-(first.placement.x+first.placement.width);
  await act(async()=>dragged.dispatchEvent(app.pointer('pointerdown',100,100)));
  await act(async()=>dragged.dispatchEvent(app.pointer('pointerup',100+delta-8,100)));
  assert.equal(app.window.document.querySelector('.link-widget-dialog'),null);
  let a=app.currentState.widgets.find(w=>w.id===first.id),b=app.currentState.widgets.find(w=>w.id===second.id);
  assert.equal(a.linkedWidgetId,b.id);assert.equal(b.linkedWidgetId,a.id);assert.equal(b.placement.x,a.placement.x+a.placement.width);
  assert.ok(app.window.document.querySelector('#widget-linked-notes .widget-link-toggle[aria-label="Unlink widgets"]'));assert.ok(app.window.document.querySelector('#widget-linked-calculator .widget-link-toggle[aria-label="Unlink widgets"]'));
  const header=app.window.document.querySelector('#widget-linked-notes .widget-move');
  await act(async()=>header.dispatchEvent(app.pointer('pointerdown',100,100)));
  await act(async()=>header.dispatchEvent(app.pointer('pointerup',130,120)));
  a=app.currentState.widgets.find(w=>w.id===first.id);b=app.currentState.widgets.find(w=>w.id===second.id);assert.equal(a.placement.x,second.placement.x-first.placement.width+30);assert.equal(b.placement.x,a.placement.x+a.placement.width);
  await click(app.window.document.querySelector('#widget-linked-notes [aria-label="Minimize Notes A"]'));
  a=app.currentState.widgets.find(w=>w.id===first.id);b=app.currentState.widgets.find(w=>w.id===second.id);assert.equal(a.minimized,true);assert.equal(b.minimized,true);assert.equal(b.placement.x,a.placement.x+a.placement.width);
  assert.ok(app.window.document.querySelector('#widget-linked-notes .widget-minimized-link[aria-label="Unlink widgets"]'));
  const compact=app.window.document.querySelector('#widget-linked-notes .widget-minimized-button');await act(async()=>compact.dispatchEvent(new app.window.MouseEvent('dblclick',{bubbles:true})));
  a=app.currentState.widgets.find(w=>w.id===first.id);b=app.currentState.widgets.find(w=>w.id===second.id);assert.equal(a.minimized,false);assert.equal(b.minimized,false);assert.equal(b.placement.x,a.placement.x+a.placement.width);
 }finally{await app.cleanup()}
});

test('link mode can snap by dragging the other widget and can be cancelled',async()=>{
 const first=createWidget('notes'),second=createWidget('desmos');first.id='anchor';second.id='moving';first.title='Anchor';second.title='Moving';first.placement={...first.placement,x:450,y:100};second.placement={...second.placement,x:20,y:100};const app=await setup([first,second]);
 try{
  const click=async node=>{assert.ok(node);await act(async()=>node.dispatchEvent(new app.window.MouseEvent('click',{bubbles:true})))};
  await click(app.window.document.querySelector('#widget-anchor .widget-customize-control'));await click([...app.window.document.querySelectorAll('.widget-plugin-menu button')].find(node=>node.textContent.includes('Link widgets')));
  const header=app.window.document.querySelector('#widget-moving .widget-move');const delta=first.placement.x-(second.placement.x+second.placement.width);
  await act(async()=>header.dispatchEvent(app.pointer('pointerdown',30,130)));await act(async()=>header.dispatchEvent(app.pointer('pointerup',30+delta-8,130)));
  const a=app.currentState.widgets.find(w=>w.id==='anchor'),b=app.currentState.widgets.find(w=>w.id==='moving');assert.equal(a.linkedWidgetId,b.id);assert.equal(b.placement.x+b.placement.width,a.placement.x);
  await click(app.window.document.querySelector('#widget-anchor .widget-link-toggle'));assert.equal(app.currentState.widgets.find(w=>w.id==='anchor').linkedWidgetId,null);assert.equal(app.currentState.widgets.find(w=>w.id==='moving').linkedWidgetId,null);assert.equal(app.window.document.querySelectorAll('.widget-link-toggle').length,0);
 }finally{await app.cleanup()}
});

test('the header link button cancels pending linking and unlinks minimized widgets',async()=>{
 const first=createWidget('notes'),second=createWidget('desmos');first.id='header-a';second.id='header-b';first.title='Header A';first.placement={...first.placement,x:50,y:50};second.placement={...second.placement,x:650,y:50};const app=await setup([first,second]);
 try{
  const click=async node=>{assert.ok(node);await act(async()=>node.dispatchEvent(new app.window.MouseEvent('click',{bubbles:true})))};
  const arm=async()=>{await click(app.window.document.querySelector('#widget-header-a .widget-customize-control'));await click([...app.window.document.querySelectorAll('.widget-plugin-menu button')].find(node=>node.textContent.includes('Link widgets')))};
  await arm();await click(app.window.document.querySelector('#widget-header-a .widget-link-toggle[aria-label="Cancel linking"]'));assert.equal(app.window.document.querySelector('#widget-header-a .widget-link-toggle'),null);
  await arm();const header=app.window.document.querySelector('#widget-header-a .widget-move'),delta=second.placement.x-(first.placement.x+first.placement.width);await act(async()=>header.dispatchEvent(app.pointer('pointerdown',100,100)));await act(async()=>header.dispatchEvent(app.pointer('pointerup',100+delta-8,100)));
  await click(app.window.document.querySelector('#widget-header-a [aria-label="Minimize Header A"]'));await click(app.window.document.querySelector('#widget-header-a .widget-minimized-link'));
  assert.equal(app.currentState.widgets.find(w=>w.id==='header-a').linkedWidgetId,null);assert.equal(app.currentState.widgets.find(w=>w.id==='header-b').linkedWidgetId,null);assert.equal(app.window.document.querySelectorAll('.widget-minimized-link').length,0);
 }finally{await app.cleanup()}
});

test('dragging a linked pair onto a Group requests collection as a pair',async()=>{
 const first=createWidget('notes'),second=createWidget('desmos'),group=createWidget('group');first.id='collect-a';second.id='collect-b';group.id='target-group';group.groupId='target-group-id';first.linkedWidgetId=second.id;first.linkedWidgetSide='right';second.linkedWidgetId=first.id;second.linkedWidgetSide='left';first.placement={...first.placement,x:20,y:20};second.placement={...second.placement,x:first.placement.x+first.placement.width,y:20};group.placement={...group.placement,x:800,y:300};const calls=[],app=await setup([first,second,group],'display',(...args)=>calls.push(args));
 try{const header=app.window.document.querySelector('#widget-collect-a .widget-move');await act(async()=>header.dispatchEvent(app.pointer('pointerdown',40,40)));await act(async()=>header.dispatchEvent(app.pointer('pointerup',850,340)));assert.equal(calls.length,1);assert.equal(calls[0][0].id,first.id);assert.equal(calls[0][1],group.groupId);assert.equal(calls[0][0].placement.x,20)}finally{await app.cleanup()}
});
