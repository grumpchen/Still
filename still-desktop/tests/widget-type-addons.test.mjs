import test from 'node:test';
import assert from 'node:assert/strict';
import {applyDefaultsToNewWidgets,setTypeAddon,widgetTypeAddonCatalog} from '../src/domain/widgetTypeAddons.ts';
import {createInitialState,createWidget,createWorkspace,parseState} from '../src/domain/workspaces.ts';

const lockAddon=widgetTypeAddonCatalog.find(addon=>addon.id==='lock');

test('All widgets Lock adds and removes the add-on without changing widget lock state',()=>{
 assert.ok(lockAddon);
 const state=createInitialState();
 const first=createWorkspace('First',['notes','files']);
 const second=createWorkspace('Second',['notes']);
 const previouslyUnlocked=first.widgets[0];
 previouslyUnlocked.lockPluginEnabled=true;
 previouslyUnlocked.locked=false;
 const alreadyLocked=second.widgets[0];
 alreadyLocked.lockPluginEnabled=true;
 alreadyLocked.locked=true;
 state.workspaces.push(first,second);

 const locked=setTypeAddon(state,'all',lockAddon,true);
 for(const original of [first,second]){
  const workspace=locked.workspaces.find(item=>item.id===original.id);
    assert.ok(workspace.widgets.every(widget=>widget.lockPluginEnabled));
    assert.ok(workspace.widgets.every(widget=>widget.locked===original.widgets.find(item=>item.id===widget.id).locked));
 }
 assert.ok(locked.widgetTypeAddonDefaults.notes.includes('lock'));
 assert.ok(locked.widgetTypeAddonDefaults.files.includes('lock'));

 const workspace=locked.workspaces.find(item=>item.id===first.id);
 const unlockedWidget={...workspace.widgets[0],locked:false};
 const withOneUnlocked={...locked,workspaces:locked.workspaces.map(item=>item.id===first.id
  ?{...item,widgets:item.widgets.map(widget=>widget.id===unlockedWidget.id?unlockedWidget:widget)}:item)};
 const relocked=setTypeAddon(withOneUnlocked,'all',lockAddon,true);
 assert.equal(relocked.workspaces.find(item=>item.id===first.id).widgets[0].locked,false);

 const fresh=createWidget('notes');
 const withFresh=applyDefaultsToNewWidgets(relocked,{...relocked,workspaces:relocked.workspaces.map(item=>item.id===second.id
  ?{...item,widgets:[...item.widgets,fresh]}:item)});
 const saved=parseState(JSON.stringify(withFresh));
 const created=saved.workspaces.find(item=>item.id===second.id).widgets.at(-1);
 assert.equal(created.lockPluginEnabled,true);
 assert.equal(created.locked,false);

 const unlocked=setTypeAddon(saved,'all',lockAddon,false);
 assert.ok([first,second].every(original=>unlocked.workspaces.find(item=>item.id===original.id)
  .widgets.every(widget=>{const previous=original.widgets.find(item=>item.id===widget.id);return !widget.lockPluginEnabled&&(previous?widget.locked===previous.locked:!widget.locked)})));
});
