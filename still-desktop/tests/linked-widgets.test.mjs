import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialState,createWorkspace,parseState,duplicateWorkspace} from '../src/domain/workspaces.ts';
import {appCoveredBySidebar} from '../src/domain/appPanel.ts';

test('linked widgets retain reciprocal relationships and sides after restart and workspace copy',()=>{
 const workspace=createWorkspace('Study',['notes','desmos']);const [first,second]=workspace.widgets;
 first.linkedWidgetId=second.id;first.linkedWidgetSide='right';second.linkedWidgetId=first.id;second.linkedWidgetSide='left';
 const state=parseState(JSON.stringify({...createInitialState(),workspaces:[workspace],activeId:workspace.id}));const pair=state.workspaces.find(w=>w.id===workspace.id).widgets;
 assert.equal(pair[0].linkedWidgetId,pair[1].id);assert.equal(pair[0].linkedWidgetSide,'right');assert.equal(pair[1].linkedWidgetId,pair[0].id);
 const copy=duplicateWorkspace(state.workspaces.find(w=>w.id===workspace.id),'Copy').widgets;assert.equal(copy[0].linkedWidgetId,copy[1].id);assert.equal(copy[1].linkedWidgetId,copy[0].id);assert.notEqual(copy[0].id,pair[0].id);
});
test('orphaned widget links are cleared on restore',()=>{
 const workspace=createWorkspace('Study',['notes']);workspace.widgets[0].linkedWidgetId='missing';workspace.widgets[0].linkedWidgetSide='top';
 const state=parseState(JSON.stringify({...createInitialState(),workspaces:[workspace],activeId:workspace.id}));assert.equal(state.workspaces.find(w=>w.id===workspace.id).widgets[0].linkedWidgetId,null);assert.equal(state.workspaces.find(w=>w.id===workspace.id).widgets[0].linkedWidgetSide,null);
});
test('native apps hide only while the open sidebar overlaps their window',()=>{
 const sidebar={left:0,top:0,right:260,bottom:900},overlap={left:200,top:100,right:800,bottom:700},clear={left:300,top:100,right:800,bottom:700};
 assert.equal(appCoveredBySidebar(overlap,sidebar),true);assert.equal(appCoveredBySidebar(clear,sidebar),false);assert.equal(appCoveredBySidebar(overlap,null),false);
});

test('AI minimize and restore keep linked widgets together',async()=>{
 const {applyAssistantWidgetActions}=await import('../src/domain/assistant.ts');const workspace=createWorkspace('Study',['notes','desmos']);const [a,b]=workspace.widgets;
 a.placement={...a.placement,x:100,y:100};b.placement={...b.placement,x:a.placement.x+a.placement.width,y:100};a.linkedWidgetId=b.id;a.linkedWidgetSide='right';b.linkedWidgetId=a.id;b.linkedWidgetSide='left';
 const minimized=applyAssistantWidgetActions(workspace,[{type:'minimize',ids:[a.id]}],2000,1000);const [one,two]=minimized.widgets;assert.equal(one.minimized,true);assert.equal(two.minimized,true);assert.equal(two.placement.x,one.placement.x+one.placement.width);
 const restored=applyAssistantWidgetActions(minimized,[{type:'restore',ids:[a.id]}],2000,1000);assert.equal(restored.widgets[0].minimized,false);assert.equal(restored.widgets[1].minimized,false);assert.equal(restored.widgets[1].placement.x,restored.widgets[0].placement.x+restored.widgets[0].placement.width);
});
test('all four sides place the second widget against the first',async()=>{
 const {adjacentWidget}=await import('../src/domain/widgetLinks.ts');const a={x:100,y:100,width:200,height:100},b={x:0,y:0,width:50,height:30};
 assert.deepEqual(adjacentWidget(a,b,'left'),{...b,x:50,y:100});assert.deepEqual(adjacentWidget(a,b,'right'),{...b,x:300,y:100});assert.deepEqual(adjacentWidget(a,b,'top'),{...b,x:100,y:70});assert.deepEqual(adjacentWidget(a,b,'bottom'),{...b,x:100,y:200});
});
