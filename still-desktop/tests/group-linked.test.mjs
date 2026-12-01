import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement,act} from 'react';
import {createRoot} from 'react-dom/client';
import {JSDOM} from 'jsdom';
import {createServer} from 'vite';
import {createWorkspace,collectWidgetIntoGroup} from '../src/domain/workspaces.ts';

test('a collected pair renders in one row with a link marker and restores through either member',async()=>{
 const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true,entries:[]}}),dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),keys=['window','document','navigator','HTMLElement','Element','Node','IS_REACT_ACT_ENVIRONMENT'],old=new Map(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));let root;
 try{const w=dom.window;for(const key of ['window','document','navigator','HTMLElement','Element','Node'])Object.defineProperty(globalThis,key,{configurable:true,writable:true,value:key==='window'?w:w[key]});Object.defineProperty(globalThis,'IS_REACT_ACT_ENVIRONMENT',{configurable:true,writable:true,value:true});
  const workspace=createWorkspace('Study',['notes','desmos','group']),[a,b,g]=workspace.widgets;a.linkedWidgetId=b.id;b.linkedWidgetId=a.id;const group=collectWidgetIntoGroup(workspace,a.id,g.groupId).groups[0],opened=[];const {default:Editor}=await vite.ssrLoadModule('/src/GroupEditor.tsx');root=createRoot(w.document.getElementById('root'));await act(async()=>root.render(createElement(Editor,{group,update(){},openWidget:entry=>opened.push(entry.id)})));
  const row=w.document.querySelector('.group-widget-linked-row');assert.ok(row);assert.equal(row.querySelectorAll('.group-item-widget').length,2);assert.ok(row.querySelector('[aria-label="Linked widgets"]'));const buttons=row.querySelectorAll('.group-open');await act(async()=>buttons[1].dispatchEvent(new w.MouseEvent('click',{bubbles:true})));assert.deepEqual(opened,[b.id]);
 }finally{if(root)await act(async()=>root.unmount());dom.window.close();await vite.close();for(const [key,descriptor] of old)descriptor?Object.defineProperty(globalThis,key,descriptor):delete globalThis[key]}
});
