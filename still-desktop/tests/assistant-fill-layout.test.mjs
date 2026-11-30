import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantFillWorkspaceRequested,assistantLayoutRequested,fillWorkspaceLayout,validateLayout} from '../src/domain/assistant.ts';
import {widgetCatalog} from '../src/domain/widgetCatalog.ts';
import {createWidget,createWorkspace} from '../src/domain/workspaces.ts';

test('full-space requests are recognized as layout actions without catching questions',()=>{
 for(const prompt of ['Make them take all the space','It is not taking all the space','Use the entire workspace area']){
  assert.equal(assistantFillWorkspaceRequested(prompt),true,prompt);
  assert.equal(assistantLayoutRequested(prompt),true,prompt);
 }
 assert.equal(assistantFillWorkspaceRequested('How can I make them use all the space?'),false);
});

test('fill layout tiles every widget across the available canvas and respects minimum sizes',()=>{
 const workspace=createWorkspace('Study',['notes','focus','files','calendar','ai']);
 const items=fillWorkspaceLayout(workspace,1600,900);
 validateLayout(workspace,items,1600,900);
 assert.deepEqual(new Set(items.map(item=>item.id)),new Set(workspace.widgets.map(widget=>widget.id)));
 assert.ok(items.every(item=>item.x>=20&&item.y>=20&&item.x+item.width<=1580&&item.y+item.height<=880));
 for(const item of items){
  const widget=workspace.widgets.find(candidate=>candidate.id===item.id);
  assert.ok(item.width>=widgetCatalog[widget.type].minWidth);
  assert.ok(item.height>=widgetCatalog[widget.type].minHeight);
 }
});

test('fill layout refuses locked widgets and includes the blocking widget name',()=>{
 const workspace=createWorkspace('Study',['notes','focus']);
 workspace.widgets[0].lockPluginEnabled=true;workspace.widgets[0].locked=true;
 assert.throws(()=>fillWorkspaceLayout(workspace,1600,900),/Unlock Notes 1 before filling the workspace/);
});

test('fill layout reports when minimized widgets would prevent filling the whole canvas',()=>{
 const workspace=createWorkspace('Study',['notes','files','focus']);
 const minimized=createWidget('desmos');minimized.minimized=true;minimized.placement={x:20,y:20,width:180,height:40};
 workspace.widgets.push(minimized);
 assert.throws(()=>fillWorkspaceLayout(workspace,1600,900),/Restore minimized widgets before filling the whole workspace/);
});
