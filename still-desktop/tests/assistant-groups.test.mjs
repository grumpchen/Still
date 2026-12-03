import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspace,collectWidgetIntoGroup,restoreCollectedWidget} from '../src/domain/workspaces.ts';
import {resolveAssistantGroupRequest} from '../src/domain/assistantGroups.ts';

test('explicit Group collection and restoration resolve exact targets and preserve the widget instance',()=>{
 const workspace=createWorkspace('Study',['notes','group']),widget=workspace.widgets.find(item=>item.type==='notes'),group=workspace.groups[0];
 widget.title='Lecture Notes';widget.noteDocuments[0].title='Lecture Notes';group.name='Study';widget.taskStatus='done';
 const collect=resolveAssistantGroupRequest('Add Lecture Notes to my Study Group.',[workspace]);
 assert.deepEqual(collect,{kind:'collect',workspaceId:workspace.id,widgetId:widget.id,groupId:group.id,widgetName:'Lecture Notes',groupName:'Study'});
 const saved=collectWidgetIntoGroup(workspace,widget.id,group.id,widget.placement);
 assert.equal(saved.widgets.some(item=>item.id===widget.id),false);
 assert.equal(saved.groups[0].widgets[0].instance.taskStatus,'done');
 const restore=resolveAssistantGroupRequest('Restore Lecture Notes from my Study Group.',[saved]);
 assert.deepEqual(restore,{kind:'restore',workspaceId:workspace.id,entryId:widget.id,widgetName:'Lecture Notes',groupName:'Study'});
 const reopened=restoreCollectedWidget(saved,restore.entryId,1400,1000);
 assert.equal(reopened.widgets.find(item=>item.id===widget.id).taskStatus,'done');
 assert.equal(reopened.groups[0].widgets.length,0);
});

test('Group requests ask for a target when the widget is duplicated, missing, or in another workspace',()=>{
 const first=createWorkspace('Study',['notes','notes','group']),[a,b]=first.widgets,group=first.groups[0];a.title='Lecture Notes';b.title='Lecture Notes';group.name='Study';
 const duplicate=resolveAssistantGroupRequest('Move Lecture Notes into Study Group.',[first]);
 assert.equal(duplicate.kind,'clarification');
 const missing=resolveAssistantGroupRequest('Move Safari into Study Group.',[first]);
 assert.equal(missing.kind,'clarification');
 const second=createWorkspace('Biology',['notes','group']);second.widgets[0].title='Lecture Notes';second.groups[0].name='Study';
 const crossWorkspace=resolveAssistantGroupRequest('Move Lecture Notes into Study Group.',[first,second]);
 assert.equal(crossWorkspace.kind,'clarification');
});

test('unrelated questions mentioning a Group do not become mutations',()=>{
 const workspace=createWorkspace('Study',['notes','group']);workspace.widgets[0].title='Lecture Notes';workspace.groups[0].name='Study';
 assert.equal(resolveAssistantGroupRequest('What is in my Study Group?',[workspace]),null);
 assert.equal(resolveAssistantGroupRequest('Can formā collect Lecture Notes into my Study Group?',[workspace]),null);
 assert.equal(resolveAssistantGroupRequest('Add a Notes widget to this workspace.',[workspace]),null);
});

test('moving an item out uses the collected item on the active canvas',()=>{
 const workspace=createWorkspace('Design',['notes','group']);
 const [widget]=workspace.widgets;
 const group=workspace.groups[0];
 const other=createWorkspace('Study',['notes','group']);
 const prompt='move the item out of the group';
 assert.match(resolveAssistantGroupRequest(prompt,[workspace,other],workspace.id).message,/no collected widgets/);
 const collected=collectWidgetIntoGroup(workspace,widget.id,group.id,widget.placement);
 const result=resolveAssistantGroupRequest(prompt,[collected,other],workspace.id);
 assert.equal(result.kind,'restore');
 assert.equal(result.entryId,widget.id);
 assert.equal(result.workspaceId,workspace.id);
});
