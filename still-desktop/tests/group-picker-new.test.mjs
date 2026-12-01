import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialState,createWorkspace,groupWidgetEntry,parseState,createWidgetFromGroupEntry} from '../src/domain/workspaces.ts';
import {savedAppInUse,supportsNewAppWindow} from '../src/domain/trayActions.ts';

test('group application shortcuts retain their launch identity after saving',()=>{
 const workspace=createWorkspace('Study',['group']);const entry=groupWidgetEntry({type:'apps',name:'Firefox',appSourceId:'firefox-123'});workspace.groups[0].widgets.push(entry);
 const state=parseState(JSON.stringify({...createInitialState(),workspaces:[workspace],activeId:workspace.id}));
 const saved=state.workspaces.find(w=>w.id===workspace.id).groups[0].widgets[0];assert.equal(saved.appSourceId,'firefox-123');assert.equal(createWidgetFromGroupEntry(saved,[]).appKey,'firefox-123');
});
test('known multi-window browsers can be distinguished from single-window apps',()=>{
 assert.equal(supportsNewAppWindow('Google Chrome'),true);assert.equal(supportsNewAppWindow('Mozilla Firefox'),true);assert.equal(supportsNewAppWindow('ChatGPT'),false);
 const state=createInitialState();const widget={...state.workspaces[0].widgets[0],type:'apps',appPanelOpen:true,appKey:'old-id',appName:'ChatGPT'};state.workspaces[0].widgets.push(widget);
 assert.equal(savedAppInUse(state,{id:'x',type:'apps',name:'ChatGPT',appName:'ChatGPT',appSourceId:'new-id'}),true);
});
