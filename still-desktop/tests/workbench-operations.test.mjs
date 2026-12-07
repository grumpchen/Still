import test,{afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialState,createWorkspace,createWidget} from '../src/domain/workspaces.ts';
import {configureCollectionOperationHost,executeCollectionOperation} from '../src/platform/collectionOperations.ts';
import {localFiles} from '../src/platform/files.ts';
import {createWorkbenchService} from '../src/platform/workbenchOperations.ts';

function installStorage(){const values=new Map();globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};return values}
afterEach(()=>{delete globalThis.localStorage});
function stateWithCourses(){const state=createInitialState(),source=createWorkspace('Source',[]),target=createWorkspace('Biology',[]);state.workspaces.push(source,target);return{state,source,target}}
const emptyLayoutHandlers={save:()=> 'saved',apply:()=> 'applied',rename:()=> 'renamed',duplicate:()=> 'duplicated',delete:()=> 'deleted'};

test('widget workbench actions require a clear matching request and return the host receipt',async()=>{
 const {state,source}=stateWithCourses();state.activeId=source.id;const widget=createWidget('aiCommand');widget.id='command-1';widget.title='Research';source.widgets.push(widget);const called=[];
 const service=createWorkbenchService({getState:()=>state,commitState(){},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'unsupported',message:'unsupported'}),getCaptureEvent:async()=>null,widgetAction:async(action,prompt)=>{called.push({action,prompt});return'Updated Research.'}});
 const action={operation:'widget.aiCommand.edit',widgetId:widget.id,text:'Review notes'};
 const unclear=await service.executeWorkbenchActions([action],'What is Research?');assert.equal(unclear[0].status,'needs_clarification');assert.equal(called.length,0);
 const done=await service.executeWorkbenchActions([action],'Edit the Research AI Command prompt to Review notes');assert.equal(done[0].status,'succeeded');assert.equal(done[0].changed,true);assert.match(done[0].summary,/Updated Research/);assert.equal(called.length,1);
});

test('workbench snapshot lists workspace resource and layout metadata without exposing widget content',()=>{
 const {state,source}=stateWithCourses();source.widgets.push({...createWorkspace('Temp',['files']).widgets[0],folderKey:null,folderName:'Reading'});source.groups=[{id:'group-saved',name:'Saved',shortcuts:[{id:'saved-link',name:'Lecture',url:'https://example.edu'}],widgets:[],expanded:false}];state.globalLayouts=[{id:'layout-1',name:'Exam setup',createdAt:12,widgets:[],groups:[]}];
 const service=createWorkbenchService({getState:()=>state,commitState(){},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'rule'}),getCaptureEvent:async()=>null});const result=service.snapshot();
 assert.equal(result.workspaces.find(item=>item.id===source.id).files[0].name,'Reading');assert.equal(result.workspaces.find(item=>item.id===source.id).files[0].connected,true,'a chosen folder remains connected when its optional folderKey is null');assert.equal(result.workspaces.find(item=>item.id===source.id).links[0].id,'saved-link');assert.deepEqual(result.layouts,[{id:'layout-1',name:'Exam setup',createdAt:12,widgetCount:0,groupCount:0}]);
});

test('Console global plugin switches update only global availability and preserve individual widget state',async()=>{
 const {state}=stateWithCourses(),locked=state.workspaces.find(item=>item.id===state.activeId).widgets[0];locked.lockPluginEnabled=true;locked.locked=true;
 let current=state;const service=createWorkbenchService({getState:()=>current,commitState:next=>{current=next},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'unsupported',message:'unsupported'}),getCaptureEvent:async()=>null});
 const [receipt]=await service.executeWorkbenchActions([{operation:'plugin.global.set',pluginId:'lock',enabled:false}],'Disable Lock globally in Console');
 assert.equal(receipt.status,'succeeded');assert.equal(current.globalPluginEnabled.lock,false);assert.equal(current.workspaces.find(item=>item.id===state.activeId).widgets[0].locked,true);
 const [again]=await service.executeWorkbenchActions([{operation:'plugin.global.set',pluginId:'lock',enabled:false}]);assert.equal(again.changed,false);
});

test('workbench collection dispatch uses the shared pure reducer and returns the real created link receipt',async()=>{
 installStorage();const {state,source,target}=stateWithCourses();let current=state;configureCollectionOperationHost({getState:()=>current,commitState:next=>{current=next}});
 const service=createWorkbenchService({getState:()=>current,commitState:next=>{current=next},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'unsupported',message:'unsupported'}),getCaptureEvent:async()=>null});
 const [receipt]=await service.executeWorkbenchActions([{operation:'link.create',workspaceId:source.id,name:'Lecture',url:'https://example.edu/lecture'}]);
 assert.equal(receipt.status,'succeeded');assert.equal(receipt.changed,true);assert.ok(receipt.data.linkId);const stored=current.workspaces.find(item=>item.id===source.id).groups[0].shortcuts[0];assert.equal(stored.id,receipt.data.linkId);assert.equal(stored.name,'Lecture');
 const [moved]=await service.executeWorkbenchActions([{operation:'link.move',origin:{kind:'group',workspaceId:source.id,groupId:current.workspaces.find(item=>item.id===source.id).groups[0].id},linkId:stored.id,destinationWorkspaceId:target.id}]);assert.equal(moved.status,'succeeded');assert.equal(current.workspaces.find(item=>item.id===target.id).groups[0].shortcuts[0].id,stored.id);
});

test('workbench action batches search linked URLs and files while reporting inaccessible folder roots',async()=>{
 const {state,source}=stateWithCourses();const chosenFolder=createWorkspace('Temp',['files']).widgets[0];chosenFolder.folderName='Chosen folder';chosenFolder.folderKey=null;source.widgets.push(chosenFolder);source.groups=[{id:'saved-links',name:'Saved',shortcuts:[{id:'link-1',name:'Lecture',url:'https://example.edu/chapter'}],widgets:[],expanded:false}];let searched;const service=createWorkbenchService({getState:()=>state,commitState(){},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'unsupported',message:'unsupported'}),getCaptureEvent:async()=>null,searchFiles:async(ids,query)=>{searched={ids,query};return{results:[],unavailableWidgetIds:ids,truncated:true}}});
 const result=await service.executeWorkbenchActions([{operation:'layout.list'},{operation:'resource.find',query:'chapter'}]);assert.equal(result.length,2);assert.equal(result[1].data.truncated,true);assert.match(result[1].summary,/limit/);assert.equal(result[1].data.results.some(item=>item.kind==='link'&&item.linkId==='link-1'),true);assert.equal(searched.ids.includes(chosenFolder.id),true,'chosen folders are searched even when folderKey is null');assert.equal(searched.query,'chapter');
 await assert.rejects(()=>service.executeWorkbenchActions([{operation:'link.create',workspaceId:state.activeId,name:'One',url:'https://one.example'},{operation:'link.create',workspaceId:state.activeId,name:'Two',url:'https://two.example'}]),/invalid formā action/);
});

test('layout automation shares an opaque idempotency key across concurrent and restarted dispatchers',async()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};const {state,target}=stateWithCourses();state.globalLayouts=[{id:'weekly',name:'Weekly',createdAt:1,widgets:[],groups:[]}];let calls=0,release;const gate=new Promise(resolve=>release=resolve);const options={getState:()=>state,commitState(){},getLayouts:()=>state.globalLayouts,layoutHandlers:{...emptyLayoutHandlers,apply:async()=>{throw new Error('manual apply handler should not be used')},prepare:async()=>{calls++;await gate;return'layout applied'}},saveRule:async()=>({kind:'unsupported',message:'unsupported'}),getCaptureEvent:async()=>null,storage};const first=createWorkbenchService(options),context={ruleId:'rule:@ user',occurrenceKey:'weekly:Etc/UTC/2026-11-26',scheduledAt:'2026-11-26T11:00:00.000Z',attempt:1,idempotencyKey:'arbitrary key/@:occurrence+timezone'};const action={kind:'prepareWorkspaceLayout',workspaceId:target.id,layoutId:'weekly',mode:'append'};
 const a=first.automationService.execute(action,context),b=first.automationService.execute(action,context);await new Promise(resolve=>setTimeout(resolve,0));assert.equal(calls,1);release();assert.deepEqual(await a,await b);assert.equal(calls,1);
 const restarted=createWorkbenchService(options),replayed=await restarted.automationService.execute(action,{...context,attempt:2});assert.equal(replayed.status,'succeeded');assert.equal(calls,1);
});

test('automation never retries an uncertain layout mutation after its result is journaled',async()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};const {state,target}=stateWithCourses();state.globalLayouts=[{id:'weekly',name:'Weekly',createdAt:1,widgets:[],groups:[]}];let calls=0;const options={getState:()=>state,commitState(){},getLayouts:()=>state.globalLayouts,layoutHandlers:{...emptyLayoutHandlers,apply:async()=>{calls++;throw new Error('commit status lost')}} ,saveRule:async()=>({kind:'unsupported',message:'unsupported'}),getCaptureEvent:async()=>null,storage};const action={kind:'prepareWorkspaceLayout',workspaceId:target.id,layoutId:'weekly',mode:'replace'},context={ruleId:'opaque/rule',occurrenceKey:'opaque occurrence TZ:Pacific/Apia',scheduledAt:'2026-11-26T00:00:00Z',attempt:1,idempotencyKey:'opaque key:still valid'};
 const first=createWorkbenchService(options),result=await first.automationService.execute(action,context);assert.equal(result.status,'outcome_unknown');const again=await createWorkbenchService(options).automationService.execute(action,{...context,attempt:2});assert.equal(again.status,'outcome_unknown');assert.equal(calls,1);
});

test('capture automation moves only the exact matching captured link and clarifies stale or unrelated captures',async()=>{
 installStorage();const {state,source,target}=stateWithCourses();source.groups=[{id:'saved',name:'Saved links',shortcuts:[{id:'captured-link',name:'Lecture 4',url:'https://example.edu/4'}],widgets:[],expanded:false}];let current=state;configureCollectionOperationHost({getState:()=>current,commitState:next=>{current=next}});const event={eventId:'capture-1',capturedAt:new Date().toISOString(),kind:'link',name:'Lecture 4',status:'pending',sourceWorkspaceId:source.id,origin:{kind:'group',workspaceId:source.id,groupId:'saved'},linkId:'captured-link'};const service=createWorkbenchService({getState:()=>current,commitState:next=>{current=next},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'unsupported',message:'unsupported'}),getCaptureEvent:async id=>id===event.eventId?event:null,getCourses:()=>[{id:'course-bio',title:'Biology',workspaceId:target.id}]});const action={kind:'fileResourcesToCourse',courseId:'course-bio',workspaceId:target.id,resourceKinds:['link'],queryPattern:'lecture'};const context={ruleId:'rule.2',occurrenceKey:'capture-event:capture-1',scheduledAt:event.capturedAt,attempt:1,idempotencyKey:'rule.2/capture-event:capture-1',captureEventId:event.eventId};
 const moved=await service.automationService.execute(action,context);assert.equal(moved.status,'succeeded');assert.equal(current.workspaces.find(item=>item.id===source.id).groups[0].shortcuts.length,0);assert.equal(current.workspaces.find(item=>item.id===target.id).groups[0].shortcuts[0].id,'captured-link');
 const replay=await service.automationService.execute(action,{...context,attempt:2});assert.equal(replay.status,'succeeded');assert.equal(current.workspaces.find(item=>item.id===target.id).groups[0].shortcuts.length,1,'the same capture event cannot move the link twice');const stale=await service.automationService.execute(action,{...context,idempotencyKey:'another-key',captureEventId:'missing'});assert.equal(stale.status,'needs_clarification');assert.equal(current.workspaces.find(item=>item.id===target.id).groups[0].shortcuts.length,1);
});

test('browser widgets and legacy unmapped Group widgets appear as link sources without duplicating saved Groups',async()=>{
 const {state,source}=stateWithCourses();const browser=createWorkspace('Browser',['browser']).widgets[0];browser.shortcuts=[{id:'browser-link',name:'Bio lecture',url:'https://example.edu/bio'}];const legacyGroup=createWorkspace('Legacy',['group']).widgets[0];legacyGroup.shortcuts=[{id:'legacy-link',name:'Legacy article',url:'https://example.edu/legacy'}];source.widgets.push(browser,legacyGroup);source.groups=[{id:'mapped-group',name:'Mapped',shortcuts:[{id:'mapped-link',name:'Group link',url:'https://example.edu/group'}],widgets:[],expanded:false}];
 const service=createWorkbenchService({getState:()=>state,commitState(){},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'error',message:'unsupported'}),getCaptureEvent:async()=>null});const links=service.snapshot().workspaces.find(item=>item.id===source.id).links;
 assert.deepEqual(new Set(links.map(link=>link.id)),new Set(['browser-link','legacy-link','mapped-link']));assert.equal(links.filter(link=>link.id==='legacy-link')[0].origin.kind,'browser');const [search]=await service.executeWorkbenchActions([{operation:'resource.find',query:'example.edu/bio'}]);assert.equal(search.data.results.some(result=>result.kind==='link'&&result.linkId==='browser-link'),true);
});

test('resource search skips native folder search when no folder grant exists',async()=>{
 const {state,source}=stateWithCourses();for(const workspace of state.workspaces)workspace.widgets=workspace.widgets.filter(widget=>widget.type!=='files');const browser=createWorkspace('Browser',['browser']).widgets[0];browser.shortcuts=[{id:'link-only',name:'Open course',url:'https://example.edu/course'}];source.widgets.push(browser);let calls=0;const service=createWorkbenchService({getState:()=>state,commitState(){},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'error',message:'unsupported'}),getCaptureEvent:async()=>null,searchFiles:async()=>{calls++;throw new Error('native search requires at least one folder root')}});
 const [found]=await service.executeWorkbenchActions([{operation:'resource.find',query:'course'}]);assert.equal(calls,0);assert.equal(found.status,'succeeded');assert.equal(found.data.results.some(item=>item.linkId==='link-only'),true);
});

test('automation moves a captured PDF reference through the shared collection operation',async()=>{
 installStorage();const {state,source,target}=stateWithCourses();const pdf=createWorkspace('Temp',['files']).widgets[0];pdf.fileName='Lecture.pdf';pdf.fileKey='pdf-source';source.widgets.push(pdf);let current=state;configureCollectionOperationHost({getState:()=>current,commitState:next=>{current=next}});const event={version:1,eventId:'capture-pdf',capturedAt:new Date().toISOString(),kind:'file',name:'Lecture.pdf',status:'pending',sourceWorkspaceId:source.id,widgetId:pdf.id,resourceId:'pdf-source'};const service=createWorkbenchService({getState:()=>current,commitState:next=>{current=next},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'error',message:'unsupported'}),getCaptureEvent:async id=>id===event.eventId?{ok:true,value:event}:null,getCourses:()=>[{id:'course-bio',title:'Biology',workspaceId:target.id}]});const moved=await service.automationService.execute({kind:'fileResourcesToCourse',courseId:'course-bio',workspaceId:target.id,resourceKinds:['file'],queryPattern:'lecture'},{ruleId:'rule-pdf',occurrenceKey:'capture-event:capture-pdf',scheduledAt:event.capturedAt,attempt:1,idempotencyKey:'pdf:opaque:rule/event',captureEventId:event.eventId});
 assert.equal(moved.status,'succeeded');assert.equal(current.workspaces.find(item=>item.id===source.id).widgets.some(item=>item.id===pdf.id),false);const relocated=current.workspaces.find(item=>item.id===target.id).widgets.find(item=>item.id===pdf.id);assert.equal(relocated.fileKey,'pdf-source');assert.equal(relocated.fileName,'Lecture.pdf');
});

test('automation clarifies ignored captures and quarantined legacy link origins without dispatching',async()=>{
 installStorage();const {state,source,target}=stateWithCourses();source.groups=[{id:'saved',name:'Saved',shortcuts:[{id:'captured-link',name:'Lecture 4',url:'https://example.edu/4'}],widgets:[],expanded:false}];let current=state,dispatches=0;configureCollectionOperationHost({getState:()=>current,commitState:next=>{current=next}});const events=new Map([['ignored',{version:1,eventId:'ignored',capturedAt:new Date().toISOString(),kind:'link',name:'Lecture 4',status:'ignored',origin:{kind:'group',workspaceId:source.id,groupId:'saved'},linkId:'captured-link'}],['legacy',{version:1,eventId:'legacy',capturedAt:new Date().toISOString(),kind:'link',name:'Lecture 4',status:'pending',origin:{kind:'legacy-unknown',value:'old origin'},linkId:'captured-link'}]]);const service=createWorkbenchService({getState:()=>current,commitState:next=>{current=next},collection:async(action,context)=>{dispatches++;const {executeCollectionOperation}=await import('../src/platform/collectionOperations.ts');return executeCollectionOperation(action,context)},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'error',message:'unsupported'}),getCaptureEvent:async id=>events.get(id)??null,getCourses:()=>[{id:'course-bio',title:'Biology',workspaceId:target.id}]});const action={kind:'fileResourcesToCourse',courseId:'course-bio',workspaceId:target.id,resourceKinds:['link'],queryPattern:'lecture'};const base={ruleId:'rule',scheduledAt:new Date().toISOString(),attempt:1};
 for(const id of events.keys()){const result=await service.automationService.execute(action,{...base,occurrenceKey:`capture-event:${id}`,idempotencyKey:`opaque-${id}`,captureEventId:id});assert.equal(result.status,'needs_clarification')};assert.equal(dispatches,0);assert.equal(current.workspaces.find(item=>item.id===source.id).groups[0].shortcuts.length,1);
});

test('Workbench routes all file reference variants into the typed collection operation',async()=>{
 installStorage();const {state,source,target}=stateWithCourses();const pdf=createWorkspace('Temp',['files']).widgets[0];pdf.fileName='Reading.pdf';pdf.fileKey='pdf-id';source.widgets.push(pdf);let current=state;configureCollectionOperationHost({getState:()=>current,commitState:next=>{current=next}});const service=createWorkbenchService({getState:()=>current,commitState:next=>{current=next},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'error',message:'unsupported'}),getCaptureEvent:async()=>null});
 const [renamed]=await service.executeWorkbenchActions([{operation:'file.renameReference',widgetId:pdf.id,name:'Biology reading'}]);assert.equal(renamed.status,'succeeded');assert.equal(current.workspaces.find(item=>item.id===source.id).widgets.find(item=>item.id===pdf.id).fileName,'Biology reading');
 const [moved]=await service.executeWorkbenchActions([{operation:'file.moveReference',widgetId:pdf.id,destinationWorkspaceId:target.id}]);assert.equal(moved.status,'succeeded');assert.equal(current.workspaces.find(item=>item.id===target.id).widgets.find(item=>item.id===pdf.id).fileKey,'pdf-id');
 const [removed]=await service.executeWorkbenchActions([{operation:'file.deleteReference',widgetId:pdf.id}]);assert.equal(removed.status,'succeeded');assert.equal(current.workspaces.find(item=>item.id===target.id).widgets.some(item=>item.id===pdf.id),false);
});

test('Notes Home workbench finds closed notes and mutates only the exact owner with revision checks',async()=>{
 const {state,source,target}=stateWithCourses(),notes=createWorkspace('Temp',['notes']).widgets[0];notes.id='notes-owner';notes.noteDocuments=[{id:'shared-note-id',title:'Exam plan',text:'Review acids and bases',historyCreated:true}];notes.activeNoteDocumentId='shared-note-id';source.widgets.push(notes);
 const other=createWorkspace('Temp',['notes']).widgets[0];other.id='other-owner';other.noteDocuments=[{id:'shared-note-id',title:'Different copy',text:'Keep this independent',historyCreated:true}];other.activeNoteDocumentId='shared-note-id';target.widgets.push(other);
 state.globalLayouts=[{id:'layout-copy',name:'Saved snapshot',createdAt:1,widgets:structuredClone(source.widgets),groups:[]}];
 let current=state;const service=createWorkbenchService({getState:()=>current,commitState:next=>{current=next},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'error',message:'unsupported'}),getCaptureEvent:async()=>null});
 const [found]=await service.executeWorkbenchActions([{operation:'note.find',query:'acids'}]);assert.equal(found.status,'succeeded');const result=found.data.results[0];assert.deepEqual(result.identity,{documentId:'shared-note-id',workspaceId:source.id,widgetId:notes.id});assert.equal(result.closed,false);
 const closeState={...current,workspaces:current.workspaces.map(workspace=>workspace.id===source.id?{...workspace,widgets:workspace.widgets.filter(widget=>widget.id!==notes.id),noteHistory:[...(workspace.noteHistory??[])]}:workspace)};
 // A closed note remains discoverable through the durable history mirror.
 closeState.noteHistory=[{document:structuredClone(notes.noteDocuments[0]),workspaceId:source.id,widgetId:notes.id,workspaceName:source.name}];current=closeState;
 const [closed]=await service.executeWorkbenchActions([{operation:'note.find',query:'Exam plan'}]);assert.equal(closed.data.results[0].closed,true);const exact=closed.data.results[0];
 const [edited]=await service.executeWorkbenchActions([{operation:'note.edit',identity:exact.identity,expectedRevision:exact.revision,mode:'append',text:'\n\nPractice problems'}]);assert.equal(edited.status,'succeeded');assert.match(current.noteHistory[0].document.text,/Practice problems/);
 const [stale]=await service.executeWorkbenchActions([{operation:'note.rename',identity:exact.identity,expectedRevision:exact.revision,title:'Outdated'}]);assert.equal(stale.status,'needs_clarification');
 const [fresh]=await service.executeWorkbenchActions([{operation:'note.find',query:'Practice problems'}]);const editedNote=fresh.data.results[0];const [renamed]=await service.executeWorkbenchActions([{operation:'note.rename',identity:editedNote.identity,expectedRevision:editedNote.revision,title:'Final review'}]);assert.equal(renamed.status,'succeeded');
 const [renamedResult]=await service.executeWorkbenchActions([{operation:'note.find',query:'Final review'}]);const latest=renamedResult.data.results[0];const [deleted]=await service.executeWorkbenchActions([{operation:'note.delete',identity:latest.identity,expectedRevision:latest.revision}]);assert.equal(deleted.status,'succeeded');assert.equal(current.noteHistory.some(entry=>entry.document.id==='shared-note-id'),false);
 assert.equal(current.workspaces.find(workspace=>workspace.id===target.id).widgets.find(widget=>widget.id===other.id).noteDocuments[0].text,'Keep this independent');
 assert.equal(current.globalLayouts[0].widgets.find(widget=>widget.id===notes.id).noteDocuments[0].text,'Review acids and bases','independent layout copies remain intact');
});

test('file.createText dispatches one native create-new request and reports its exact receipt',async()=>{
 installStorage();const {state,source}=stateWithCourses(),files=createWorkspace('Temp',['files']).widgets[0];files.id='files-create-1';source.widgets.push(files);let current=state;configureCollectionOperationHost({getState:()=>current,commitState:next=>{current=next}});
 const original=localFiles.manageResource;let request;
 localFiles.manageResource=async(widgetId,path,action)=>{request={widgetId,path,action};return{action:'createText',sourcePath:path,destinationPath:path}};
 try{
  const service=createWorkbenchService({getState:()=>current,commitState:next=>{current=next},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'error',message:'unsupported'}),getCaptureEvent:async()=>null});
  const [receipt]=await service.executeWorkbenchActions([{operation:'file.createText',widgetId:files.id,path:'Course/summary.md',text:'# Summary\n'}]);
  assert.deepEqual(request,{widgetId:files.id,path:'Course/summary.md',action:{type:'createText',text:'# Summary\n'}});assert.equal(receipt.status,'succeeded');assert.equal(receipt.changed,true);assert.match(receipt.summary,/Created Course\/summary\.md/);
 }finally{localFiles.manageResource=original}
});

test('collection commit failures return failure without claiming a successful workbench mutation',async()=>{
 installStorage();const {state}=stateWithCourses();configureCollectionOperationHost({getState:()=>state,commitState:()=>{throw new Error('state persistence failed')}});const service=createWorkbenchService({getState:()=>state,commitState:()=>{throw new Error('state persistence failed')},layoutHandlers:emptyLayoutHandlers,saveRule:async()=>({kind:'error',message:'error'}),getCaptureEvent:async()=>null});
 const [receipt]=await service.executeWorkbenchActions([{operation:'link.create',workspaceId:state.activeId,name:'Lecture',url:'https://example.edu/lecture'}]);assert.equal(receipt.status,'failed');assert.equal(receipt.changed,false);assert.equal(state.workspaces.find(item=>item.id===state.activeId).groups.length,0);
});

test('rule.save succeeds only when saveRule returns a saved rule',async()=>{
 const state=createInitialState(),service=createWorkbenchService({getState:()=>state,commitState(){},layoutHandlers:emptyLayoutHandlers,saveRule:async text=>text==='valid'?{kind:'rule',rule:{id:'rule-1'}}:{kind:'clarification',message:'Choose a target.'},getCaptureEvent:async()=>null});
 const [saved]=await service.executeWorkbenchActions([{operation:'rule.save',text:'valid'}]);const [question]=await service.executeWorkbenchActions([{operation:'rule.save',text:'ambiguous'}]);assert.equal(saved.status,'succeeded');assert.equal(question.status,'needs_clarification');
});

test('file.createFolder writes only to the selected current Files view and checks the native receipt',async()=>{
 installStorage();
 const {state,source}=stateWithCourses(),files=createWidget('files');
 state.activeId=source.id;source.widgets.push(files);
 configureCollectionOperationHost({getState:()=>state,commitState(){}});
 const original=localFiles.manageResource,requests=[];
 let nativeOutcome='succeeded';
 localFiles.manageResource=async(widgetId,path,action)=>{
  requests.push({widgetId,path,action});
  if(nativeOutcome==='failed')throw new Error('This folder already exists.');
  return{action:'createFolder',sourcePath:path,destinationPath:nativeOutcome==='uncertain'?'incorrect/path':path};
 };
 try{
  const service=createWorkbenchService({
   getState:()=>state,commitState(){},layoutHandlers:emptyLayoutHandlers,
   saveRule:async()=>({kind:'error',message:'unsupported'}),getCaptureEvent:async()=>null,
   currentFilesTarget:(owner,selectedIds)=>owner===source&&selectedIds.includes(files.id)?{widgetId:files.id,folder:'Course'}:undefined,
  });
  const action={operation:'file.createFolder',widgetId:files.id,parentPath:'Course',name:'Week 3'};
  const target=[files.id],prompt='Create a folder named Week 3 in this Files folder.';
  for(const [proposal,text,selection] of [
   [action,'How do I create a folder named Week 3?',target],
   [action,prompt,[]],
   [{...action,parentPath:'Other'},prompt,target],
   [{...action,name:'Wrong'},prompt,target],
  ]){
   const [receipt]=await service.executeWorkbenchActions([proposal],text,selection);
   assert.equal(receipt.status,'needs_clarification');
  }
  assert.equal(requests.length,0);
  const [created]=await service.executeWorkbenchActions([action],prompt,target);
  assert.deepEqual(requests,[{widgetId:files.id,path:'Course/Week 3',action:{type:'createFolder'}}]);
  assert.equal(created.status,'succeeded');assert.equal(created.changed,true);assert.match(created.summary,/Created Course\/Week 3/);
  const manual=await executeCollectionOperation({type:'file.createFolder',widgetId:files.id,parentPath:'Course',name:'Week 3'},{source:'manual'});
  assert.equal(manual.status,'succeeded');
  assert.deepEqual(requests[1],requests[0],'manual and assistant creation use the same native request');
  nativeOutcome='failed';
  const [failed]=await service.executeWorkbenchActions([action],prompt,target);
  assert.equal(failed.status,'failed');assert.match(failed.summary,/already exists/);
  nativeOutcome='uncertain';
  const [uncertain]=await service.executeWorkbenchActions([action],prompt,target);
  assert.equal(uncertain.status,'outcome_unknown');
 }finally{localFiles.manageResource=original}
});
