import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement,act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {JSDOM} from 'jsdom';

test('favorites edit mode changes membership; ordinary catalog clicks add widgets',async()=>{
 const {createServer}=await import('vite');
 const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true,entries:[]}});
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
 const keys=['window','document','navigator','HTMLElement','Element','Node','requestAnimationFrame','cancelAnimationFrame','IS_REACT_ACT_ENVIRONMENT'],saved=new Map(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 const set=(key,value)=>Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});let root;
 try{
  const w=dom.window;for(const key of ['window','document','navigator','HTMLElement','Element','Node'])set(key,key==='window'?w:w[key]);set('requestAnimationFrame',w.requestAnimationFrame.bind(w));set('cancelAnimationFrame',w.cancelAnimationFrame.bind(w));set('IS_REACT_ACT_ENVIRONMENT',true);
  const {default:Dock}=await vite.ssrLoadModule('/src/WorkspaceDock.tsx');const {LocaleContext}=await vite.ssrLoadModule('/src/localization.tsx');
  const added=[],toggled=[];function Harness(){const [favorites,setFavorites]=useState(['notes']),[editing,setEditing]=useState(false);return createElement(Dock,{trayRef:{current:null},shortcuts:createElement('div',{className:'favorite-type-shortcuts',inert:editing}),status:null,expanded:true,onExpandedChange:()=>{},onOpenInstalledApp:()=>{},onEditShortcuts:()=>{},onRemoveDrop:false,favorites,onToggleFavorite:type=>{toggled.push(type);setFavorites(current=>current.includes(type)?current.filter(item=>item!==type):[...current,type])},onAddWidget:type=>added.push(type),onSaveApp:()=>{},favoriteApps:[],onRemoveApp:()=>{},editingFavorites:editing,onEditingFavoritesChange:setEditing})}root=createRoot(w.document.getElementById('root'));
  await act(async()=>root.render(createElement(LocaleContext.Provider,{value:'en'},createElement(Harness))));
  const click=async el=>act(async()=>el.dispatchEvent(new w.MouseEvent('click',{bubbles:true})));
  await click([...w.document.querySelectorAll('[role=tab]')].find(el=>el.textContent==='Favorites'));
  let notes=[...w.document.querySelectorAll('.favorite-types button')].find(el=>el.textContent.includes('Notes'));await click(notes);assert.deepEqual(added,['notes']);assert.deepEqual(toggled,[]);
  await click([...w.document.querySelectorAll('button')].find(el=>el.textContent==='Edit favorites'));
  notes=[...w.document.querySelectorAll('.favorite-types button')].find(el=>el.textContent.includes('Notes'));assert.equal(notes.getAttribute('aria-pressed'),'true');assert.ok(notes.classList.contains('favorite-type-selected'));assert.equal(notes.querySelector('.favorite-type-state').textContent,'');assert.ok(!notes.textContent.includes('✓'));await click(notes);assert.deepEqual(toggled,['notes']);assert.deepEqual(added,['notes']);assert.equal(notes.getAttribute('aria-pressed'),'false');assert.ok(w.document.querySelector('.favorite-type-shortcuts').hasAttribute('inert'));
  await click(notes);assert.deepEqual(toggled,['notes','notes']);assert.equal(notes.getAttribute('aria-pressed'),'true');assert.ok(notes.classList.contains('favorite-type-selected'));
  await click([...w.document.querySelectorAll('button')].find(el=>el.textContent==='Done'));assert.equal(w.document.querySelectorAll('.favorite-types button').length>0,true);
 }finally{if(root)await act(async()=>root.unmount());dom.window.close();await vite.close();for(const [key,descriptor] of saved)descriptor?Object.defineProperty(globalThis,key,descriptor):delete globalThis[key]}
});
