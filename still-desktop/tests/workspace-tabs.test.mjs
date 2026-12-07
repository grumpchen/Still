import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nextWorkspaceTabName,moveWorkspaceTabToIndex} from '../src/domain/workspaces.ts';

const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const styles=readFileSync(new URL('../src/canvas.css',import.meta.url),'utf8');

test('new workspace tabs choose an unused automatic name',()=>{
  assert.equal(nextWorkspaceTabName([],'Workspace'),'Workspace');
  assert.equal(nextWorkspaceTabName([{name:'Study'}],'Workspace'),'Workspace');
  assert.equal(nextWorkspaceTabName([{name:'Workspace'}],'Workspace'),'Workspace 2');
  assert.equal(nextWorkspaceTabName([{name:'workspace'},{name:'Workspace 2'}],'Workspace'),'Workspace 3');
  assert.equal(nextWorkspaceTabName([{name:'工作区'}],'工作区'),'工作区 2');
});

test('moving a tab to a strip position reorders it and keeps the dashboard in place',()=>{
  const dashboard={id:'dashboard',role:'dashboard'},a={id:'a',role:'custom'},b={id:'b',role:'custom'},c={id:'c',role:'custom'};
  const list=[dashboard,a,b,c];
  assert.deepEqual(moveWorkspaceTabToIndex(list,'a',2).map(item=>item.id),['dashboard','b','c','a']);
  assert.deepEqual(moveWorkspaceTabToIndex(list,'c',0).map(item=>item.id),['dashboard','c','a','b']);
  assert.deepEqual(moveWorkspaceTabToIndex(list,'a',0).map(item=>item.id),['dashboard','a','b','c']);
  assert.deepEqual(moveWorkspaceTabToIndex(list,'b',1).map(item=>item.id),['dashboard','a','b','c']);
  assert.deepEqual(moveWorkspaceTabToIndex(list,'a',99).map(item=>item.id),['dashboard','b','c','a']);
  assert.deepEqual(moveWorkspaceTabToIndex(list,'missing',0).map(item=>item.id),['dashboard','a','b','c']);
  // A dashboard stored in the middle keeps its slot while the visible tabs move around it.
  const scattered=[a,{id:'dashboard',role:'dashboard'},b];
  assert.deepEqual(moveWorkspaceTabToIndex(scattered,'b',0).map(item=>item.id),['b','dashboard','a']);
});

test('the tab strip creates and closes workspaces without the delete dialog',()=>{
  assert.match(app,/className="workspace-tabs" role="tablist"/);
  assert.match(app,/className="workspace-tab-track" ref=\{workspaceTabTrack\}/);
  assert.match(app,/navigationWorkspaces\.map\(w=>/);
  assert.match(app,/function createWorkspaceTab\(\)/);
  assert.match(app,/function closeWorkspaceTab\(id:string\)/);
  assert.match(app,/function reopenClosedWorkspaceTab\(\)/);
  assert.match(app,/className="new-workspace" onClick=\{createWorkspaceTab\}/);
  assert.match(app,/className="workspace-tab-close"[\s\S]{0,400}closeWorkspaceTab\(w\.id\)/);
  assert.doesNotMatch(app,/className="workspace-tab-close"[\s\S]{0,400}requestWorkspaceRemoval/);
  assert.match(app,/closedWorkspaceTabs\.current\.push/);
});

test('pointer drag reorders the visible strip and the sidebar reads the same order',()=>{
  assert.match(app,/function beginWorkspaceTabDrag\(event:ReactPointerEvent<HTMLDivElement>,id:string\)/);
  assert.match(app,/onPointerDown=\{event=>beginWorkspaceTabDrag\(event,w\.id\)\}/);
  assert.doesNotMatch(app,/draggingWorkspaceTab/);
  assert.doesNotMatch(app,/onDragStart=\{event=>/);
  assert.match(app,/className='workspace-tab-ghost'|classList\.add\('workspace-tab-ghost'\)/);
  assert.match(app,/querySelector<HTMLElement>\('\.canvas-app'\)\?\?document\.body\)\.appendChild\(ghost\)/);
  assert.match(app,/document\.body\.classList\.add\('workspace-tab-dragging'\)/);
  assert.match(app,/moveWorkspaceTabToIndex\(current\.workspaces,sourceId,index\)/);
  assert.match(app,/requestAnimationFrame\(autoScroll\)/);
  // The vertical sidebar renders the same navigation order as the tab strip.
  assert.match(app,/<nav className="nav"[\s\S]{0,600}navigationWorkspaces\.map/);
});

test('browser tab keyboard shortcuts are wired directly',()=>{
  assert.match(app,/event\.key\.toLocaleLowerCase\(\)==='t'/);
  assert.match(app,/event\.shiftKey\?reopenClosedWorkspaceTab\(\):createWorkspaceTab\(\)/);
  assert.match(app,/event\.key\.toLocaleLowerCase\(\)==='w'/);
  assert.match(app,/closeWorkspaceTab\(captureState\.current\.activeId\)/);
});

test('workspace tab styling squishes tabs and shows drag, hover, active, close and add states',()=>{
  assert.match(styles,/\.canvas-app \.workspace-tabs\{/);
  assert.match(styles,/\.canvas-app \.workspace-tab-track\{[^}]*overflow-x:auto/);
  assert.match(styles,/\.canvas-app \.workspace-tab\{[^}]*width:204px[^}]*min-width:72px/);
  assert.match(styles,/\.canvas-app \.workspace-tab\{/);
  assert.match(styles,/\.canvas-app \.workspace-tab\.active\{/);
  assert.match(styles,/\.canvas-app \.workspace-tab\.dragging\{/);
  assert.match(styles,/\.canvas-app \.workspace-tab\.workspace-tab-ghost\{/);
  assert.match(styles,/\.canvas-app \.workspace-tab-close\{/);
  assert.match(styles,/\.canvas-app \.workspace-tab-add\{[^}]*flex:none/);
});

test('the topbar grows instead of covering the pinned add button',()=>{
  assert.match(styles,/\.canvas-app \.topbar\{[^}]*height:auto[^}]*min-height:44px/);
  // The add button sits outside the scrolling track so it stays at the right edge.
  assert.match(app,/<\/div>\s*<button type="button" className="workspace-tab-add"/);
});

test('new and reopened tabs scroll fully into view',()=>{
  assert.match(app,/pendingWorkspaceTabReveal\.current=created\.id/);
  assert.match(app,/pendingWorkspaceTabReveal\.current=restored\.id/);
  assert.match(app,/track\.scrollLeft=track\.scrollWidth/);
});

test('liquid glass canvases use a surface treatment instead of raw dark wallpaper',()=>{
  assert.match(styles,/\.liquid-glass \.canvas-viewport\{[^}]*linear-gradient\(150deg,rgb\(76 96 84 \/ \.42\),rgb\(24 39 30 \/ \.62\)\)/);
  assert.doesNotMatch(styles,/\.liquid-glass \.canvas-viewport\{[^}]*background:transparent/);
});
