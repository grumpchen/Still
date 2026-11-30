import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {createElement,act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {JSDOM} from 'jsdom';
import {mockIPC,clearMocks} from '@tauri-apps/api/mocks';
import {createInitialState,createWidget,minimizeWidgetInstance} from '../src/domain/workspaces.ts';
import {createServer} from 'vite';
import {setNoteText} from './fixtures.mjs';
import {noteEditorHtmlToMarkdown} from '../src/domain/noteFormatting.ts';

const types=['group','desmos','notes','focus','ai','files','apps','timetable'];
const rect=(left,top,width,height)=>({x:left,y:top,left,top,right:left+width,bottom:top+height,width,height,toJSON(){return this}});
const info=(args)=>({hwnd:args.id==='app-one'?451:452,pid:args.id==='app-one'?902:903,minWidth:0,minHeight:0,requiredWidth:null,requiredHeight:null,measured:false,probing:false,shown:args.visible??true});
const setGlobal=(key,value)=>Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true,entries:[]}});
after(()=>vite.close());

async function setup(widgets,{identity={hwnd:451,pid:902},startupDeferredIds=new Set(),screenshotPluginMode='global',screenshotPluginColors=[],screenshotPluginColorOverrides={},clockPluginMode='global',clockPluginColors=[],clockPluginColorOverrides={},showAppAttachAction=false,showAppDetachAction=false,showAppSaveAction=false,showWidgetRelaunchAction=true,showWidgetExportPngAction=true,responses={}}={}){
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
 const oldGlobals=new Map();
 for(const key of ['window','document','navigator','localStorage','HTMLElement','Element','Node','CustomEvent','MutationObserver','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','getComputedStyle','isTauri','IS_REACT_ACT_ENVIRONMENT'])oldGlobals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
 const {window}=dom;
 setGlobal('window',window);setGlobal('document',window.document);setGlobal('navigator',window.navigator);setGlobal('localStorage',window.localStorage);setGlobal('HTMLElement',window.HTMLElement);setGlobal('Element',window.Element);setGlobal('Node',window.Node);setGlobal('CustomEvent',window.CustomEvent);setGlobal('MutationObserver',window.MutationObserver);setGlobal('ResizeObserver',class{observe(){}disconnect(){}});setGlobal('requestAnimationFrame',callback=>setTimeout(()=>callback(Date.now()),0));setGlobal('cancelAnimationFrame',clearTimeout);setGlobal('getComputedStyle',window.getComputedStyle.bind(window));setGlobal('isTauri',true);setGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 window.HTMLElement.prototype.getBoundingClientRect=function(){
  if(this.classList.contains('canvas-viewport'))return rect(0,0,1400,900);
  if(this.classList.contains('workspace-canvas'))return rect(0,0,4000,3000);
  const card=this.closest('.canvas-card');
  if(!card)return rect(0,0,0,0);
  const left=Number.parseFloat(card.style.left)||0,top=Number.parseFloat(card.style.top)||0,width=Number.parseFloat(card.style.width)||420,height=Number.parseFloat(card.style.height)||320;
  if(this===card)return rect(left,top,width,height);
  if(this.classList.contains('widget-content'))return rect(left,top+43,width,height-43);
  if(this.classList.contains('widget-resize'))return rect(left+width-25,top+height-25,25,25);
  return rect(left,top,width,height);
 };
 const calls=[];
 mockIPC((command,args)=>{
  calls.push({command,args});
  if(command==='chrome_panel_open')return{hwnd:700,pid:800};
  if(command==='chrome_panel_present')return args.visible;
  if(command==='app_panel_open'||command==='app_panel_present')return info(args);
  if(command==='app_panel_identity')return identity;
  if(Object.hasOwn(responses,command))return typeof responses[command]==='function'?responses[command](args):responses[command];
  return null;
 },{shouldMockEvents:true});
 const {default:WorkspaceCanvas}=await vite.ssrLoadModule('/src/WorkspaceCanvas.tsx');
 const state=createInitialState();state.workspaces[0].widgets=widgets;state.screenshotPluginMode=screenshotPluginMode;state.screenshotPluginColors=screenshotPluginColors;state.screenshotPluginColorOverrides=screenshotPluginColorOverrides;state.clockPluginMode=clockPluginMode;state.clockPluginColors=clockPluginColors;state.clockPluginColorOverrides=clockPluginColorOverrides;
 let currentState,root;
 function Host(){
  const [current,setCurrent]=useState(state);currentState=current;
  const [deferred,setDeferred]=useState(startupDeferredIds);
  const update=(id,patch)=>setCurrent(value=>({...value,workspaces:value.workspaces.map(workspace=>({...workspace,widgets:workspace.widgets.map(item=>item.id===id?{...item,...patch}:item)}))}));
   return createElement(WorkspaceCanvas,{workspaceId:current.workspaces[0].id,transferWidget(){},setWorkspaceDropTarget(){},openAppsDialog(){},editTray(){},presets:current.presets,savePresets(){},openPreset(){},editPreset(){},removePreset(){},renamePreset(){},widgets:current.workspaces[0].widgets,groups:[],updateGroup(){},saveToGroup(){},openGroup(){},editGroup(){},removeGroup(){},openGroupWidget(){},update,add(){},remove(){},begin(){},bringToFront(){},notify(){},obscured:false,openResource(){},openDropped(){},pickApp(){},saveApp(){},appAttachments:{},appAttachmentHandled(){},startupDeferredIds:deferred,startupRelaunch:id=>setDeferred(value=>new Set([...value].filter(item=>item!==id))),widgetRelaunchColors:current.widgetRelaunchColors,setRelaunchColor:(color,mode)=>setCurrent(value=>{const colors={...value.widgetRelaunchColors};if(mode)colors[color]=mode;else delete colors[color];return{...value,widgetRelaunchColors:colors}}),screenshotPluginMode:current.screenshotPluginMode,screenshotPluginColors:current.screenshotPluginColors,screenshotPluginColorOverrides:current.screenshotPluginColorOverrides,setScreenshotColorOverride:(color,enabled)=>setCurrent(value=>{const overrides={...value.screenshotPluginColorOverrides};if(enabled===null)delete overrides[color];else overrides[color]=enabled;return{...value,screenshotPluginColorOverrides:overrides}}),setScreenshotMode:mode=>setCurrent(value=>({...value,screenshotPluginMode:mode})),setScreenshotColor:(color,enabled)=>setCurrent(value=>({...value,screenshotPluginColors:enabled?[...new Set([...value.screenshotPluginColors,color])]:value.screenshotPluginColors.filter(item=>item!==color)})),clockPluginMode:current.clockPluginMode,clockPluginColors:current.clockPluginColors,clockPluginColorOverrides:current.clockPluginColorOverrides,showAppAttachAction,showAppDetachAction,showAppSaveAction,showWidgetRelaunchAction,showWidgetExportPngAction});
 }
 root=createRoot(window.document.querySelector('#root'));
 await act(async()=>root.render(createElement(Host)));
 return{dom,window,calls,get currentState(){return currentState},root,cleanup:async()=>{if(root)await act(async()=>root.unmount());clearMocks();dom.window.close();for(const [key,descriptor]of oldGlobals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}}};
}

async function openWidgetMenu(app,widget){
 const card=app.window.document.querySelector(`[data-widget-id="${widget.id}"]`);
 await act(async()=>card.dispatchEvent(new app.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2})));
 const label=widget.title||(widget.type==='notes'?'Notes 1':widget.type);
 return app.window.document.querySelector(`[role="menu"][aria-label="${label}"]`);
}

test('Apps header actions are hidden by default and can be enabled individually',async()=>{
 const widget=createWidget('apps');widget.id='app-actions';widget.title='Attached app';widget.appKey='app-one';widget.appPanelOpen=true;
 const hidden=await setup([widget]);
 try{for(const label of ['Attach an open app to Attached app','Detach app from Attached app','Save Attached app to tray'])assert.equal(hidden.window.document.querySelector(`[aria-label="${label}"]`),null,label+' starts hidden')}finally{await hidden.cleanup()}
 const visible=await setup([widget],{showAppAttachAction:true,showAppDetachAction:true,showAppSaveAction:true});
 try{for(const label of ['Attach an open app to Attached app','Detach app from Attached app','Save Attached app to tray'])assert.ok(visible.window.document.querySelector(`[aria-label="${label}"]`),label+' can be shown')}finally{await visible.cleanup()}
});

test('Notes opens a second tab and switching tabs keeps each page text separate',async()=>{
 const widget=createWidget('notes'),original=widget.noteDocuments[0],app=await setup([widget]);
 try{
  const add=app.window.document.querySelector('[aria-label="New note"]');assert.ok(add);
  await act(async()=>add.click());
  assert.equal(app.currentState.workspaces[0].widgets[0].noteDocuments.length,2);
  const tabs=[...app.window.document.querySelectorAll('[role="tab"]')];assert.equal(tabs.length,2);assert.equal(tabs[1].getAttribute('aria-selected'),'true');
  assert.equal(noteEditorHtmlToMarkdown(app.window.document.querySelector('[aria-label="Note text"]')),'');
  await act(async()=>tabs[0].click());assert.equal(noteEditorHtmlToMarkdown(app.window.document.querySelector('[aria-label="Note text"]')),original.text);
  await act(async()=>tabs[1].click());assert.equal(noteEditorHtmlToMarkdown(app.window.document.querySelector('[aria-label="Note text"]')),'');
 }finally{await app.cleanup()}
});

test('selected Files text can be saved to a chosen non-active note from the right-click menu',async()=>{
 const notes=createWidget('notes'),files=createWidget('files');notes.id='note-target';notes.title='Study Notes';notes.noteDocuments=[{id:'main-note',title:'Main note',text:'Keep this unchanged.'},{id:'quote-note',title:'Quote bank',text:'Existing quote.'}];notes.activeNoteDocumentId='main-note';notes.text=notes.noteDocuments[0].text;files.id='selected-files';
 const app=await setup([notes,files],{responses:{files_list:{rootName:'Course',location:'',entries:[{name:'chapter.txt',path:'chapter.txt',directory:false,size:18,blocked:false}],truncated:false},files_preview:{mimeType:'text/plain',base64:'U2VsZWN0ZWQgZXhjZXJwdA=='}}});
 try{
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});
  const fileButton=[...app.window.document.querySelectorAll('.file-row')].find(button=>button.textContent.includes('chapter.txt'));assert.ok(fileButton);
  await act(async()=>fileButton.click());await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});
  const preview=app.window.document.querySelector('.document-preview');assert.ok(preview);
  let selectionText='',cleared=0;app.window.getSelection=()=>({toString:()=>selectionText,removeAllRanges:()=>{cleared++}});
  const emptyEvent=new app.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:120,clientY:140});await act(async()=>preview.dispatchEvent(emptyEvent));assert.equal(app.window.document.querySelector('.save-selection-context-menu'),null);
  selectionText='Selected excerpt';const selectionEvent=new app.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:120,clientY:140});await act(async()=>preview.dispatchEvent(selectionEvent));assert.equal(selectionEvent.defaultPrevented,true);
  const menu=app.window.document.querySelector('.save-selection-context-menu');assert.ok(menu);const target=[...menu.querySelectorAll('[role="menuitem"]')].find(button=>button.textContent.includes('Quote bank'));assert.ok(target);
  await act(async()=>target.click());
  const saved=app.currentState.workspaces[0].widgets.find(widget=>widget.id==='note-target');assert.equal(saved.noteDocuments.find(note=>note.id==='main-note').text,'Keep this unchanged.');assert.equal(saved.noteDocuments.find(note=>note.id==='quote-note').text,'Existing quote.\n\nSelected excerpt');assert.equal(saved.activeNoteDocumentId,'quote-note');assert.equal(saved.text,'Existing quote.\n\nSelected excerpt');assert.equal(cleared,1);
 }finally{await app.cleanup()}
});

test('saving selected text to a Notes library document uses the revision-checked write path',async()=>{
 const notes=createWidget('notes');notes.id='library-notes';notes.notesLibraryKey=notes.id;notes.noteDocuments=[{id:'library-doc',title:'Definitions.md',text:'Original definition.',sourcePath:'Definitions.md'}];notes.activeNoteDocumentId='library-doc';notes.title='Definitions.md';notes.text='Original definition.';
 const app=await setup([notes],{responses:{notes_library_list:[],notes_library_write:null}});
 try{
  let receipt;await act(async()=>{receipt=await new Promise((resolve,reject)=>app.window.dispatchEvent(new app.window.CustomEvent('still-notes-save-selection',{detail:{widgetId:notes.id,noteId:'library-doc',text:'Saved excerpt',resolve,reject}})))});
  const write=app.calls.find(call=>call.command==='notes_library_write');assert.deepEqual(write?.args,{id:notes.id,path:'Definitions.md',text:'Original definition.\n\nSaved excerpt',expected:'Original definition.'});
  const saved=app.currentState.workspaces[0].widgets[0];assert.equal(saved.noteDocuments[0].text,'Original definition.\n\nSaved excerpt');assert.equal(receipt,'Definitions.md');
 }finally{await app.cleanup()}
});

test('failed Notes library writes leave the destination unchanged and return an error',async()=>{
 const notes=createWidget('notes');notes.id='stale-library-notes';notes.notesLibraryKey=notes.id;notes.noteDocuments=[{id:'stale-doc',title:'Reference.md',text:'Original text.',sourcePath:'Reference.md'}];notes.activeNoteDocumentId='stale-doc';notes.title='Reference.md';notes.text='Original text.';
 const app=await setup([notes],{responses:{notes_library_list:[],notes_library_write:()=>{throw new Error('The file changed outside Still.')}}});
 try{
  let failure;await act(async()=>{await new Promise(resolve=>app.window.dispatchEvent(new app.window.CustomEvent('still-notes-save-selection',{detail:{widgetId:notes.id,noteId:'stale-doc',text:'New excerpt',resolve:()=>resolve(),reject:error=>{failure=error;resolve()}}})))});
  const saved=app.currentState.workspaces[0].widgets[0];assert.equal(saved.noteDocuments[0].text,'Original text.');assert.equal(failure?.message,'The file changed outside Still.');
 }finally{await app.cleanup()}
});

test('Files generates a reviewed study-question draft with the configured provider, suggests related notes and saves its source',async()=>{
 const files=createWidget('files'),notes=createWidget('notes');files.id='study-source';notes.id='study-destination';notes.title='Research notes';notes.noteDocuments[0].title='Report deadlines';notes.noteDocuments[0].text='Interim report deadlines and grant agreement.';notes.title=notes.noteDocuments[0].title;
 const sourceText='The interim report is due September 30. The grant agreement requires a final report.';
 const answer=JSON.stringify([{question:'When is the interim report due?',answer:'September 30.'}]);
 const app=await setup([files,notes],{responses:{
  files_list:{rootName:'Course',location:'',entries:[{name:'agreement.txt',path:'agreement.txt',directory:false,size:sourceText.length,blocked:false}],truncated:false},
  files_preview:{mimeType:'text/plain',base64:Buffer.from(sourceText).toString('base64')},
  assistant_configured:true,
  assistant_chat:{reply:answer,layout:[],actions:[]},
 }});
 try{
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});
  const fileCard=app.window.document.querySelector('[data-widget-id="study-source"]');assert.ok(fileCard);
  const fileButton=[...fileCard.querySelectorAll('.file-row')].find(button=>button.textContent.includes('agreement.txt'));assert.ok(fileButton);
  await act(async()=>fileButton.click());await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});
  await act(async()=>[...fileCard.querySelectorAll('button')].find(button=>button.textContent.includes('Find related notes')).click());await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});
  assert.match(fileCard.querySelector('.files-related-notes')?.textContent??'',/Report deadlines/);
  const status=fileCard.querySelector('[aria-label="Reading status"]');assert.ok(status);status.value='done';await act(async()=>status.dispatchEvent(new app.window.Event('change',{bubbles:true})));
  assert.equal(app.currentState.workspaces[0].widgets.find(widget=>widget.id==='study-source').fileReadingStatus['Course/agreement.txt'],'done');
  const generate=[...fileCard.querySelectorAll('button')].find(button=>button.textContent.includes('Generate study questions'));assert.ok(generate);
  await act(async()=>generate.click());await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});
  const draft=fileCard.querySelector('textarea[aria-label="Review generated questions and answers"]');assert.ok(draft);assert.match(draft.value,/When is the interim report due\?/);
  const calls=app.calls.filter(call=>call.command==='assistant_chat');assert.equal(calls.length,1);assert.equal(calls[0].args.request.provider,'gemini');assert.match(calls[0].args.request.messages[0].text,/agreement.txt/);
  await act(async()=>[...fileCard.querySelectorAll('button')].find(button=>button.textContent.includes('Save questions to note')).click());
  const saved=app.currentState.workspaces[0].widgets.find(widget=>widget.id==='study-destination');
  assert.match(saved.noteDocuments[0].text,/When is the interim report due\?/);
  assert.deepEqual(saved.noteDocuments[0].sources,[{widgetId:'study-source',path:'agreement.txt',fileName:'agreement.txt'}]);
  assert.ok(fileCard.querySelector('.file-note-disclosure summary'));
 }finally{await app.cleanup()}
});

test('Files uses the selected AI provider to match PDF keywords to the user preference',async()=>{
 const files=createWidget('files');files.id='keyword-file';
 const app=await setup([files],{responses:{
  files_list:{rootName:'Course',location:'',entries:[{name:'agreement.pdf',path:'agreement.pdf',directory:false,size:24,blocked:false}],truncated:false},
  files_preview:{mimeType:'application/pdf',base64:'JVBERi0xLjQK'},
  files_extract_pdf_text:{text:'Payment of $500 is due September 30, 2025.',pagesRead:1,totalPages:1,truncated:false},
  assistant_configured:true,
  assistant_chat:{reply:'["$500", "September 30, 2025"]',layout:[],actions:[]},
 }});
 try{
  app.window.localStorage.setItem('still-assistant-model','deepseek::deepseek-chat');
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});
  const card=app.window.document.querySelector('[data-widget-id="keyword-file"]');assert.ok(card);
  const file=[...card.querySelectorAll('.file-row')].find(button=>button.textContent.includes('agreement.pdf'));assert.ok(file);
  await act(async()=>file.click());await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});
  const preset=card.querySelector('[aria-label="Highlight preset"]');assert.ok(preset);
  preset.value='payments';await act(async()=>preset.dispatchEvent(new app.window.Event('change',{bubbles:true})));
  assert.match(card.querySelector('textarea[id^="pdf-highlight-"]').value,/payment amounts, fees/);assert.equal(card.querySelector('.pdf-highlight-instruction button').disabled,false);
  await act(async()=>card.querySelector('.pdf-highlight-instruction button').click());await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});
  assert.equal(app.calls.filter(call=>call.command==='assistant_chat').length,1);
  const request=app.calls.find(call=>call.command==='assistant_chat').args.request;
  assert.equal(request.provider,'deepseek');assert.equal(request.model,'deepseek-chat');
  assert.match(request.messages[0].text,/payment amounts, fees/);
  assert.match(request.messages[0].text,/September 30, 2025/);
  assert.equal(card.querySelectorAll('.pdf-highlight-count').length,1,'accepted exact PDF terms produce visible highlight feedback');
  assert.deepEqual(app.calls.find(call=>call.command==='files_extract_pdf_text').args,{id:'keyword-file',path:'agreement.pdf'});
 }finally{await app.cleanup()}
});

test('Previously linked Markdown stays editable after removal of the folder browser',async()=>{
 const widget=createWidget('notes'),active=widget.noteDocuments[0],appText={value:'Initial note'};
 widget.notesLibraryKey=widget.id;widget.notesLibraryName='Study';
 active.title='kinetics.md';active.sourcePath='Chemistry/kinetics.md';active.text=appText.value;
 widget.title=active.title;widget.text=active.text;
 const app=await setup([widget],{responses:{notes_library_write:args=>{
  assert.equal(args.expected,appText.value);
  appText.value=args.text;return null;
 }}});
 try{
  assert.equal(app.window.document.querySelector('.note-library-toggle'),null);
  assert.match(app.window.document.querySelector('.note-storage').textContent,/Study \/ Chemistry\/kinetics.md/);
  appText.value='Edited in Notes home';
  app.window.dispatchEvent(new app.window.CustomEvent('still-note-file-saved',{detail:{widgetId:widget.id,path:active.sourcePath,previous:active.text,text:appText.value}}));
  const editor=app.window.document.querySelector('[aria-label="Note text"]');
  await act(async()=>{editor.textContent='Edited in Notes';editor[Object.keys(editor).find(key=>key.startsWith('__reactProps$'))].onInput({target:editor,currentTarget:editor})});
  await act(async()=>editor[Object.keys(editor).find(key=>key.startsWith('__reactProps$'))].onBlur({target:editor,currentTarget:editor}));
  assert.equal(appText.value,'Edited in Notes');
 }finally{await app.cleanup()}
});

test('Notes validates flashcard saves against the exact note and navigates to source quotes',async()=>{
 const note=createWidget('notes');note.id='flashcard-note';note.noteDocuments=[{id:'flashcard-doc-a',title:'Old note',text:'Old source.'},{id:'flashcard-doc-b',title:'New source',text:'A matching source quote.'}];note.activeNoteDocumentId='flashcard-doc-a';note.title='Old note';note.text='Old source.';
 const app=await setup([note]);
 try{
  const deck={id:'deck-one',noteId:'flashcard-doc-a',title:'Course cards',createdAt:'2026-11-28T00:00:00Z',updatedAt:'2026-11-28T00:00:00Z',cards:[{id:'card-one',front:'Question',back:'Answer',sourceQuote:'Old source.'}]};let receipt='',failure='';
  await act(async()=>app.window.dispatchEvent(new app.window.CustomEvent('still-notes-save-flashcards',{detail:{widgetId:note.id,noteId:'flashcard-doc-a',expectedText:'Old source.',deck,resolve:value=>{receipt=value},reject:error=>{failure=error.message}}})));
  assert.equal(receipt,'Flashcards saved.');assert.equal(failure,'');assert.equal(app.currentState.workspaces[0].widgets[0].flashcardDecks[0].id,'deck-one');
  await act(async()=>app.window.dispatchEvent(new app.window.CustomEvent('still-notes-save-flashcards',{detail:{widgetId:note.id,noteId:'flashcard-doc-a',expectedText:'Stale text',deck:{...deck,id:'deck-stale'},resolve:()=>{receipt='wrongly saved'},reject:error=>{failure=error.message}}})));
  assert.equal(receipt,'Flashcards saved.');assert.match(failure,/changed or is no longer available/);assert.equal(app.currentState.workspaces[0].widgets[0].flashcardDecks.length,1);
  await act(async()=>app.window.dispatchEvent(new app.window.CustomEvent('still-notes-navigate-source',{detail:{widgetId:note.id,noteId:'flashcard-doc-b',quote:'matching source quote'}})));
  await new Promise(resolve=>setTimeout(resolve,40));assert.equal(app.currentState.workspaces[0].widgets[0].activeNoteDocumentId,'flashcard-doc-b');assert.equal(app.window.getSelection()?.toString(),'matching source quote');
 }finally{await app.cleanup()}
});

test('Screenshot widget plugin supports global, selected-tag, and off scopes in widget context menus',async()=>{
 const red=createWidget('notes');red.id='red-note';red.title='Red note';red.tagColor='red';const blue=createWidget('notes');blue.id='blue-note';blue.title='Blue note';blue.tagColor='blue';const untagged=createWidget('notes');untagged.id='plain-note';untagged.title='Plain note';
 const global=await setup([red,blue,untagged]);
 try{for(const widget of [red,blue,untagged]){const menu=await openWidgetMenu(global,widget);assert.ok([...menu.querySelectorAll('[role="menuitem"]')].some(item=>item.textContent==='Copy screenshot to clipboard'),menu?.textContent)}}finally{await global.cleanup()}
 const selected=await setup([red,blue,untagged],{screenshotPluginMode:'tag-colors',screenshotPluginColors:['red']});
 try{assert.ok([...(await openWidgetMenu(selected,red)).querySelectorAll('[role="menuitem"]')].some(item=>item.textContent==='Copy screenshot to clipboard'));assert.equal([...(await openWidgetMenu(selected,blue)).querySelectorAll('[role="menuitem"]')].some(item=>item.textContent==='Copy screenshot to clipboard'),false);assert.equal([...(await openWidgetMenu(selected,untagged)).querySelectorAll('[role="menuitem"]')].some(item=>item.textContent==='Copy screenshot to clipboard'),false)}finally{await selected.cleanup()}
 const off=await setup([red],{screenshotPluginMode:'off'});
 try{assert.equal([...(await openWidgetMenu(off,red)).querySelectorAll('[role="menuitem"]')].some(item=>item.textContent==='Copy screenshot to clipboard'),false)}finally{await off.cleanup()}
});

test('Clock add-on button follows global and tag-color visibility settings',async()=>{
 const red=createWidget('notes');red.id='clock-red';red.tagColor='red';red.clockPluginEnabled=true;
 const blue=createWidget('notes');blue.id='clock-blue';blue.tagColor='blue';blue.clockPluginEnabled=true;
 const selected=await setup([red,blue],{clockPluginMode:'tag-colors',clockPluginColors:['red']});
 try{assert.ok(selected.window.document.querySelector('[data-widget-id="clock-red"] .widget-clock-control'));assert.equal(selected.window.document.querySelector('[data-widget-id="clock-blue"] .widget-clock-control'),null)}finally{await selected.cleanup()}
 const override=await setup([red,blue],{clockPluginMode:'off',clockPluginColorOverrides:{blue:true}});
 try{assert.equal(override.window.document.querySelector('[data-widget-id="clock-red"] .widget-clock-control'),null);assert.ok(override.window.document.querySelector('[data-widget-id="clock-blue"] .widget-clock-control'))}finally{await override.cleanup()}
});

test('widget context menus replace the relaunch arrows',async()=>{
 const widgets=types.map((type,index)=>{const widget=createWidget(type);widget.id=`widget-${type}`;widget.title=type;return index===3?minimizeWidgetInstance(widget,1400,900):widget});
 const app=await setup(widgets);
 try{
  for(const widget of widgets){
   const card=app.window.document.querySelector(`[data-widget-id="${widget.id}"]`);
   assert.equal(card.querySelector('.widget-relaunch-control,.widget-minimized-relaunch'),null);
   await act(async()=>card.dispatchEvent(new app.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2})));
   const menu=app.window.document.querySelector(`[role="menu"][aria-label="${widget.title}"]`);
   assert.ok(menu,`${widget.type} has its own menu`);
   assert.equal(app.window.document.querySelector('.add-tool-context-menu[aria-label="Add widget"]'),null);
   assert.match(menu.textContent,widget.minimized?/Restore/:/Relaunch/);
  }
 }finally{await app.cleanup()}
});

test('Clock is added from a widget plus menu and opens its floating timer from the clock icon',async()=>{
 const note=createWidget('notes');note.id='clock-addon-note';note.title='Clock note';
 const app=await setup([note]);
 try{
  await act(async()=>app.window.document.querySelector('[aria-label="Add an add-on to Clock note"]').click());
  const addClock=app.window.document.querySelector('[aria-label="Add Clock timer plugin"]');assert.ok(addClock,'Clock is available in the widget add-on menu');
  await act(async()=>addClock.click());
  assert.equal(app.currentState.workspaces[0].widgets[0].clockPluginEnabled,true);
  const clockButton=app.window.document.querySelector('[aria-label="Open the clock timer for Clock note"]');assert.ok(clockButton,'adding Clock places a clock icon in the widget header');
   let cardRect=rect(470,600,420,320);const card=clockButton.closest('.canvas-card');card.getBoundingClientRect=()=>cardRect;
  await act(async()=>clockButton.click());
  let dialog=app.window.document.querySelector('[role="dialog"][aria-label="Clock timer for Clock note"]');assert.ok(dialog,'the clock icon opens a floating timer dialog');
  assert.ok(app.window.document.querySelector('[aria-label="Set timer duration"]'),'the floating panel contains the dial');
   assert.equal(dialog.style.top,'344px','the compact timer sits directly above its card when there is room');
   await act(async()=>{cardRect=rect(510,620,420,320);card.style.left='40px';await new Promise(resolve=>setTimeout(resolve,0))});
   assert.equal(dialog.style.top,'364px','the timer panel follows its widget when it moves');
  await act(async()=>app.window.document.querySelector('[aria-label="Close clock timer"]').click());
   cardRect=rect(470,20,420,320);
  await act(async()=>clockButton.click());
  dialog=app.window.document.querySelector('[role="dialog"][aria-label="Clock timer for Clock note"]');assert.ok(dialog);
   assert.equal(dialog.style.top,'348px','when there is not enough room above, it opens below the entire card without covering it');
   assert.ok(Number.parseFloat(dialog.style.top)>=cardRect.bottom,'the fallback position stays clear of the whole widget');
 }finally{await app.cleanup()}
});

test('widget menus omit relaunch while Export PNG and manual startup recovery remain available',async()=>{
 const note=createWidget('notes');note.id='button-note';note.title='Button note';
 const minimized=minimizeWidgetInstance({...createWidget('focus'),id:'minimized-focus',title:'Minimized focus'},1400,900);
 const hidden=await setup([note,minimized],{showWidgetRelaunchAction:false,showWidgetExportPngAction:false,startupDeferredIds:new Set(['button-note'])});
 try{
  assert.equal(hidden.window.document.querySelector('[data-widget-id="button-note"] .widget-relaunch-control'),null,'the normal card Relaunch toolbar control can be hidden');
  assert.equal(hidden.window.document.querySelector('[data-widget-id="minimized-focus"] .widget-minimized-relaunch'),null,'the minimized-card Relaunch control follows the same setting');
  const hiddenMenu=await openWidgetMenu(hidden,note);assert.equal([...hiddenMenu.querySelectorAll('[role="menuitem"]')].some(item=>item.textContent==='Export PNG'),false,'the PNG export menu item can be hidden');
  assert.ok([...hidden.window.document.querySelectorAll('[data-widget-id="button-note"] button')].some(button=>button.textContent==='Relaunch Button note'),'manual-startup recovery remains available when its toolbar button is hidden');
 }finally{await hidden.cleanup()}
 const onlyExport=await setup([note],{showWidgetRelaunchAction:false,showWidgetExportPngAction:true});
 try{const menu=await openWidgetMenu(onlyExport,note);assert.ok([...menu.querySelectorAll('[role="menuitem"]')].some(item=>item.textContent==='Export PNG'),'PNG export can remain available while Relaunch is hidden')}finally{await onlyExport.cleanup()}
 const noArrow=await setup([note],{showWidgetRelaunchAction:true,showWidgetExportPngAction:false});
 try{assert.equal(noArrow.window.document.querySelector('[aria-label="Relaunch Button note"]'),null);const menu=await openWidgetMenu(noArrow,note);assert.equal([...menu.querySelectorAll('[role="menuitem"]')].some(item=>item.textContent==='Export PNG'),false)}finally{await noArrow.cleanup()}
});

test('Relaunch remounts an ordinary widget view while preserving its saved content',async()=>{
 const note=createWidget('notes');note.id='saved-note';note.title='Quick note';setNoteText(note,'Keep this saved text');
 const app=await setup([note]);
 try{
  const before=app.window.document.querySelector('.note');assert.ok(before);assert.equal(before.textContent,'Keep this saved text');
  const card=app.window.document.querySelector('[data-widget-id="saved-note"]');
  await act(async()=>card.dispatchEvent(new app.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2})));
  const relaunch=[...app.window.document.querySelectorAll('[role="menuitem"]')].find(item=>item.textContent==='Relaunch Quick note');assert.ok(relaunch);
  await act(async()=>relaunch.dispatchEvent(new app.window.MouseEvent('click',{bubbles:true})));
  const after=app.window.document.querySelector('.note');assert.ok(after);assert.notEqual(after,before,'the widget view is remounted');
  assert.equal(after.textContent,'Keep this saved text','the saved widget model survives the restart');
  assert.equal(app.currentState.workspaces[0].widgets[0].text,'Keep this saved text');
 }finally{await app.cleanup()}
});

test('manual startup keeps the widget card and saved data in place until Relaunch',async()=>{
 const note=createWidget('notes');note.id='manual-note';note.title='Manual note';setNoteText(note,'Keep this saved text');note.placement={x:700,y:360,width:400,height:340};
 const app=await setup([note],{startupDeferredIds:new Set(['manual-note'])});
 try{
  assert.ok(app.window.document.querySelector('[data-widget-id="manual-note"]'),'the card stays on its workspace');
  assert.equal(app.window.document.querySelector('.note'),null,'the widget view waits for manual relaunch');
  const relaunch=app.window.document.querySelector('[data-widget-id="manual-note"] .widget-startup-waiting button');assert.ok(relaunch);assert.equal(relaunch.textContent,'Relaunch Manual note');
  await act(async()=>relaunch.dispatchEvent(new app.window.MouseEvent('click',{bubbles:true})));
  assert.equal(app.window.document.querySelector('.note')?.textContent,'Keep this saved text');
  assert.equal(app.currentState.workspaces[0].widgets[0].id,'manual-note');assert.deepEqual(app.currentState.workspaces[0].widgets[0].placement,note.placement);
 }finally{await app.cleanup()}
});

test('manual startup delays native app creation until the user relaunches its card',async()=>{
 const widget=createWidget('apps');widget.id='manual-app';widget.title='Manual app';widget.appKey='editor-grant';widget.appName='Editor.exe';widget.appPanelOpen=true;
 const app=await setup([widget],{startupDeferredIds:new Set(['manual-app'])});
 try{
  await act(async()=>await new Promise(resolve=>setTimeout(resolve,30)));
  assert.equal(app.calls.filter(call=>call.command==='app_panel_open').length,0);
  assert.ok(app.window.document.querySelector('[data-widget-id="manual-app"]'));
  const relaunch=app.window.document.querySelector('[data-widget-id="manual-app"] .widget-startup-waiting button');assert.ok(relaunch);await act(async()=>relaunch.dispatchEvent(new app.window.MouseEvent('click',{bubbles:true})));
  await act(async()=>{for(let attempt=0;attempt<40&&!app.calls.some(call=>call.command==='app_panel_open');attempt++)await new Promise(resolve=>setTimeout(resolve,10))});
  assert.equal(app.calls.filter(call=>call.command==='app_panel_open').length,1);
 }finally{await app.cleanup()}
});

test('Relaunch re-presents an Apps widget without detaching or launching a second HWND',async()=>{
 const widget=createWidget('apps');widget.id='app-one';widget.title='Test app';widget.appName='Test app';widget.appKey='test-source';widget.appPanelOpen=true;
 const app=await setup([widget]);
 try{
  await act(async()=>{for(let attempt=0;attempt<40&&!app.calls.some(call=>call.command==='app_panel_present');attempt++)await new Promise(resolve=>setTimeout(resolve,10))});
  const opens=app.calls.filter(call=>call.command==='app_panel_open').length;assert.equal(opens,1,'the Apps card initially attaches its app once');
  const card=app.window.document.querySelector('[data-widget-id="app-one"]');
  await act(async()=>card.dispatchEvent(new app.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2})));
  const relaunch=[...app.window.document.querySelectorAll('[role="menuitem"]')].find(item=>item.textContent==='Relaunch Test app');assert.ok(relaunch);
  await act(async()=>relaunch.dispatchEvent(new app.window.MouseEvent('click',{bubbles:true})));
  await act(async()=>{for(let attempt=0;attempt<40&&app.calls.filter(call=>call.command==='app_panel_present').length<2;attempt++)await new Promise(resolve=>setTimeout(resolve,10))});
  assert.equal(app.calls.filter(call=>call.command==='app_panel_open').length,opens,'Relaunch must not launch a second app process');
  assert.equal(app.calls.filter(call=>call.command==='app_panel_release').length,0,'Relaunch must keep the attached HWND managed');
  assert.deepEqual(app.calls.filter(call=>call.command==='app_panel_identity').map(call=>call.args.id),['app-one']);
  assert.ok(app.calls.filter(call=>call.command==='app_panel_present').length>=2,'the existing attachment receives a fresh presentation');
 }finally{await app.cleanup()}
});

test('an Apps widget that cannot reopen shows its actual error',async()=>{
 const widget=createWidget('apps');widget.id='unavailable-app';widget.title='Attached app';widget.appName='Attached app';
 const app=await setup([widget],{identity:null});
 try{
  const card=app.window.document.querySelector('[data-widget-id="unavailable-app"]');
  await act(async()=>card.dispatchEvent(new app.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2})));
  const relaunch=[...app.window.document.querySelectorAll('[role="menuitem"]')].find(item=>item.textContent==='Relaunch Attached app');assert.ok(relaunch);
  await act(async()=>relaunch.dispatchEvent(new app.window.MouseEvent('click',{bubbles:true})));
  assert.ok(card.querySelector('[role="alert"]')?.textContent,'an unavailable app reports why it could not be reopened');
  assert.equal(app.calls.filter(call=>call.command==='app_panel_open').length,0,'an attached app without a saved launch source is never replaced by another process');
 }finally{await app.cleanup()}
});

test('the rendered workspace responds to the overview shortcut event',async()=>{
 const widget=createWidget('notes');widget.id='map-note';widget.title='Map note';
 const app=await setup([widget]);
 try{
  assert.ok(app.window.document.querySelector('.canvas-overview'),'the map is visible by default');
  await act(async()=>app.window.document.dispatchEvent(new app.window.Event('still:workspace-overview-toggle')));
  assert.equal(app.window.document.querySelector('.canvas-overview'),null,'Ctrl+M hides the map');
  await act(async()=>app.window.document.dispatchEvent(new app.window.Event('still:workspace-overview-toggle')));
  assert.ok(app.window.document.querySelector('.canvas-overview'),'the native shortcut event restores the map');
 }finally{await app.cleanup()}
});

test('Ctrl+Shift+right-click on a workspace card minimizes it, while ordinary right-click does not',async()=>{
 const widget=createWidget('notes');widget.id='context-note';widget.title='Context note';
 const app=await setup([widget]);
 try{
  const card=app.window.document.querySelector('[data-widget-id="context-note"]');
  await act(async()=>card.dispatchEvent(new app.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,ctrlKey:true})));
  assert.equal(card.classList.contains('widget-minimized'),false,'ordinary right-click leaves the widget open');
  await act(async()=>card.dispatchEvent(new app.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:0,ctrlKey:true,shiftKey:true})));
  assert.equal(card.classList.contains('widget-minimized'),false,'the left-click gesture remains untouched');
  await act(async()=>card.dispatchEvent(new app.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,ctrlKey:true,shiftKey:true})));
  assert.equal(card.classList.contains('widget-minimized'),true,'Ctrl+Shift+right-click minimizes the widget');
 }finally{await app.cleanup()}
});
