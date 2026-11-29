import {NotesHomeContent} from './NotesHome.tsx';
import {useContext,useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import type {WidgetProps} from './widgets.tsx';
import type {WidgetInstance} from './domain/workspaces.ts';
import {checkedNoteSources,checkedNoteTags,createNoteDocument,noteDocument,updatedNoteDocument,NOTE_DOCUMENT_LIMIT,NOTE_DOCUMENT_TEXT_LIMIT,NOTE_DOCUMENT_TOTAL_LIMIT,NOTE_TAG_LIMIT,type NoteSource} from './domain/noteDocuments.ts';
import {notesLibrary} from './platform/notesLibrary.ts';
import {pendingNoteText} from './domain/noteAutosave.ts';
import {localizeOperationalMessage,useLocale,useT} from './localization.tsx';
import {applyNoteTextSize,NOTE_INLINE_SIZES,applyNoteEditorFormat,noteEditorHtmlToMarkdown,noteMarkdownToHtml} from './domain/noteFormatting.ts';
import {checkedFlashcardDecks,type FlashcardDeck} from './domain/flashcards.ts';

const noteAiActions=[
 ['explain','explain'],['summarize','summarize'],['flashcards','flashcards'],['outline','studyOutline'],['quiz','quiz'],
] as const;
type NoteAiAction=typeof noteAiActions[number][0];
type AiDraftApplyRequest={widgetId:string;noteId:string;expectedText:string;draft:string;mode:'replace'|'append';resolve:(receipt:string)=>void;reject:(reason:Error)=>void};
type SaveSelectionRequest={widgetId:string;noteId:string;text:string;source?:NoteSource;resolve:(title:string)=>void;reject:(reason:Error)=>void};
type SaveFlashcardsRequest={workspaceId?:string;widgetId:string;noteId:string;expectedText:string;deck:FlashcardDeck;resolve:(receipt:string)=>void;reject:(reason:Error)=>void};

export default function NotesWidget({widget,update,notify}:WidgetProps){
 const t=useT(),locale=useLocale();
 const sticky=widget.notesStickyMode===true;
 const renderNotesHome = useContext(NotesHomeContent);
 const draggedTab = useRef<string|null>(null);
 const [tabDrop,setTabDrop] = useState<{id:string;after:boolean}|null>(null);
 const [homeOpen,setHomeOpen] = useState(false);
 const [homeSelected,setHomeSelected] = useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saveState,setSaveState]=useState<'savedLocally'|'savingStatus'|'savedToLibrary'|'saveFailed'|'loadedLatestFile'>('savedLocally'),[tagInput,setTagInput]=useState('');
 const saveTimer=useRef<ReturnType<typeof setTimeout>|null>(null),saveQueue=useRef<Promise<void>>(Promise.resolve()),latestSave=useRef(0),pendingSave=useRef(new Map<string,string>()),baseline=useRef(new Map((widget.noteDocuments??[]).filter(document=>document.sourcePath).map(document=>[document.sourcePath!,document.text]))),mounted=useRef(true),editor=useRef<HTMLDivElement>(null),editorSelection=useRef<Range|null>(null);
 const [conflictPath,setConflictPath]=useState<string|null>(null);
 const aiMenuId=useId(),aiMenu=useRef<HTMLDivElement>(null);
 const documents=widget.noteDocuments,active=noteDocument(documents,widget.activeNoteDocumentId);
 const latestDocuments=useRef(documents),latestWidget=useRef(widget);latestDocuments.current=documents;latestWidget.current=widget;
 const fontFamily=widget.noteFont==='serif'?'Georgia, "Times New Roman", serif':widget.noteFont==='mono'?'ui-monospace, SFMono-Regular, Consolas, monospace':'Inter, "Segoe UI", sans-serif';
 const folderLabel=widget.notesLibraryName||t('widget_notes');
 const sourceLabel=(path?:string)=>path?folderLabel+' / '+path:t('savedInSharedNotes');
 const linksToIds=[...new Set(Array.from(active.text.matchAll(/\[\[note:([a-zA-Z0-9-]{1,500})\]\]/g),match=>match[1]))],linkedNotes=documents.filter(document=>document.id!==active.id&&linksToIds.includes(document.id)),referencingNotes=documents.filter(document=>document.id!==active.id&&document.text.includes(`[[note:${active.id}]]`));

 useEffect(()=>{
  const showDocument=(event:Event)=>{
   if((event as CustomEvent<string>).detail===widget.id)setHomeSelected(false);
  };
  window.addEventListener('still-notes-show-document',showDocument);
  return ()=>window.removeEventListener('still-notes-show-document',showDocument);
 },[widget.id]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(saveTimer.current)clearTimeout(saveTimer.current);for(const [path,text] of pendingSave.current)queueSave(path,text,false)}},[widget.id]);
 useEffect(()=>{
  const sync=(event:Event)=>{
   const detail=(event as CustomEvent<{widgetId:string;path:string;previous:string;text:string}>).detail;
   if(detail?.widgetId===widget.id&&!pendingSave.current.has(detail.path)&&baseline.current.get(detail.path)===detail.previous){
    baseline.current.set(detail.path,detail.text);
   }
  };
  window.addEventListener('still-note-file-saved',sync);
  return()=>window.removeEventListener('still-note-file-saved',sync);
 },[widget.id]);
 useEffect(()=>{const receive=(event:Event)=>{const request=(event as CustomEvent<AiDraftApplyRequest>).detail;if(!request||request.widgetId!==widget.id||typeof request.resolve!=='function'||typeof request.reject!=='function')return;void (async()=>{try{
   const target=latestDocuments.current.find(document=>document.id===request.noteId);if(!target)throw new Error(t('noteDraftUnavailable'));if(target.text!==request.expectedText)throw new Error(t('noteDraftStale'));
   const nextText=request.mode==='append'?(target.text.trim()?`${target.text.trim()}\n\n${request.draft.trim()}`:request.draft.trim()):request.draft.trim();const totalLength=latestDocuments.current.reduce((total,document)=>total+document.text.length,0)-target.text.length+nextText.length;if(!nextText||nextText.length>NOTE_DOCUMENT_TEXT_LIMIT||totalLength>NOTE_DOCUMENT_TOTAL_LIMIT)throw new Error(t('noteDraftTooLong'));
   setBusy(true);setError('');
   if(target.sourcePath){if(!await flushPendingSaves())throw new Error(t('noteDraftSaveFailed'));const current=latestDocuments.current.find(document=>document.id===request.noteId);if(!current||current.text!==request.expectedText)throw new Error(t('noteDraftStale'));const baselineText=baseline.current.get(target.sourcePath);if(baselineText!==request.expectedText)throw new Error(t('noteDraftStale'));await notesLibrary.write(widget.id,target.sourcePath,nextText,baselineText);baseline.current.set(target.sourcePath,nextText);pendingSave.current.delete(target.sourcePath)}
   const currentWidget=latestWidget.current,currentDocuments=latestDocuments.current,currentNote=currentDocuments.find(document=>document.id===request.noteId);if(!currentNote||currentNote.text!==request.expectedText)throw new Error(t('noteDraftStale'));
   const updated=updatedNoteDocument(currentDocuments,request.noteId,{text:nextText});update({noteDocuments:updated,...(currentWidget.activeNoteDocumentId===request.noteId?{text:nextText}:{})});setSaveState(target.sourcePath?'savedToLibrary':'savedLocally');setError('');request.resolve(t(request.mode==='append'?'noteDraftAppended':'noteDraftApplied'));
  }catch(reason){const message=reason instanceof Error?reason.message:String(reason);setError(message);request.reject(new Error(message))}finally{setBusy(false)}})()};window.addEventListener('still-notes-apply-ai-draft',receive);return()=>window.removeEventListener('still-notes-apply-ai-draft',receive)},[widget.id,update,t]);
 useEffect(()=>{const receive=(event:Event)=>{const request=(event as CustomEvent<SaveSelectionRequest>).detail;if(!request||request.widgetId!==widget.id||typeof request.resolve!=='function'||typeof request.reject!=='function')return;void(async()=>{try{
   const currentDocuments=latestDocuments.current,target=currentDocuments.find(document=>document.id===request.noteId),text=request.text.trim();if(!target)throw new Error(t('noteDraftUnavailable'));if(!text||text.length>12000)throw new Error(t('selectionTooLarge'));
   const nextText=target.text.trimEnd()?`${target.text.trimEnd()}\n\n${text}`:text,totalLength=currentDocuments.reduce((total,document)=>total+document.text.length,0)-target.text.length+nextText.length;if(nextText.length>NOTE_DOCUMENT_TEXT_LIMIT||totalLength>NOTE_DOCUMENT_TOTAL_LIMIT)throw new Error(t('noteDraftTooLong'));
   setBusy(true);setError('');
   if(target.sourcePath){if(!await flushPendingSaves())throw new Error(t('noteDraftSaveFailed'));const current=latestDocuments.current.find(document=>document.id===request.noteId);if(!current||current.text!==target.text)throw new Error(t('noteDraftStale'));const baselineText=baseline.current.get(target.sourcePath);if(baselineText!==target.text)throw new Error(t('noteDraftStale'));await notesLibrary.write(widget.id,target.sourcePath,nextText,baselineText);baseline.current.set(target.sourcePath,nextText);pendingSave.current.delete(target.sourcePath)}
   const sources=checkedNoteSources(request.source?[...(target.sources??[]),request.source]:target.sources??[]),updated=updatedNoteDocument(latestDocuments.current,request.noteId,{text:nextText,sources});update({noteDocuments:updated,activeNoteDocumentId:request.noteId,title:target.title,text:nextText});setTagInput('');setSaveState(target.sourcePath?'savedToLibrary':'savedLocally');setError('');request.resolve(target.title||t('untitledNote'));
  }catch(reason){const message=reason instanceof Error?reason.message:String(reason);setError(message);request.reject(new Error(message))}finally{setBusy(false)}})()};window.addEventListener('still-notes-save-selection',receive);return()=>window.removeEventListener('still-notes-save-selection',receive)},[widget.id,update,t]);
 useEffect(()=>{const receive=(event:Event)=>{const detail=(event as CustomEvent<{widgetId?:string;noteId?:string}>).detail;if(detail?.widgetId!==widget.id||typeof detail.noteId!=='string'||!latestDocuments.current.some(document=>document.id===detail.noteId))return;setActive(detail.noteId)};window.addEventListener('still-notes-open-document',receive);return()=>window.removeEventListener('still-notes-open-document',receive)},[widget.id,update]);
 useEffect(()=>{const receive=(event:Event)=>{const request=(event as CustomEvent<SaveFlashcardsRequest>).detail;if(!request||request.widgetId!==widget.id||typeof request.resolve!=='function'||typeof request.reject!=='function')return;try{const note=latestDocuments.current.find(document=>document.id===request.noteId);if(!note||note.text!==request.expectedText||request.deck.noteId!==request.noteId)throw new Error(t('flashcardUnavailable'));const current=latestWidget.current,ids=latestDocuments.current.map(document=>document.id),decks=checkedFlashcardDecks([...((current.flashcardDecks??[]).filter(deck=>deck.id!==request.deck.id)),request.deck],new Set(ids));if(!decks.some(deck=>deck.id===request.deck.id))throw new Error(t('flashcardUnavailable'));update({flashcardDecks:decks});setError('');request.resolve(t('flashcardSaved'))}catch(reason){const message=reason instanceof Error?reason.message:String(reason);request.reject(new Error(message))}};window.addEventListener('still-notes-save-flashcards',receive);return()=>window.removeEventListener('still-notes-save-flashcards',receive)},[widget.id,update,t]);
 useEffect(()=>{const receive=(event:Event)=>{const detail=(event as CustomEvent<{widgetId?:string;noteId?:string;quote?:string}>).detail;if(detail?.widgetId!==widget.id||typeof detail.noteId!=='string')return;const note=latestDocuments.current.find(document=>document.id===detail.noteId);if(!note)return;setTagInput('');update({activeNoteDocumentId:note.id,title:note.title,text:note.text});const quote=typeof detail.quote==='string'?detail.quote.trim().slice(0,500):'';if(!quote)return;requestAnimationFrame(()=>requestAnimationFrame(()=>selectNoteQuote(quote)))};window.addEventListener('still-notes-navigate-source',receive);return()=>window.removeEventListener('still-notes-navigate-source',receive)},[widget.id,update]);

 function selectNoteQuote(quote:string){const root=editor.current;if(!root)return;const walker=root.ownerDocument.createTreeWalker(root,root.ownerDocument.defaultView?.NodeFilter.SHOW_TEXT??4),nodes:Text[]=[];let combined='',current:Node|null;while((current=walker.nextNode())){nodes.push(current as Text);combined+=current.textContent??''}const start=combined.indexOf(quote);if(start<0)return;const end=start+quote.length;let cursor=0,startNode:Text|undefined,endNode:Text|undefined,startOffset=0,endOffset=0;for(const text of nodes){const length=text.textContent?.length??0;if(!startNode&&start<cursor+length){startNode=text;startOffset=start-cursor}if(end<=cursor+length){endNode=text;endOffset=end-cursor;break}cursor+=length}if(!startNode||!endNode)return;root.focus();const range=root.ownerDocument.createRange();range.setStart(startNode,startOffset);range.setEnd(endNode,endOffset);const selection=root.ownerDocument.getSelection();selection?.removeAllRanges();selection?.addRange(range)}
 function setActive(id:string){editorSelection.current=null;const selected=noteDocument(documents,id);setTagInput('');update({activeNoteDocumentId:selected.id,title:selected.title,text:selected.text})}
 useLayoutEffect(()=>{const node=editor.current;if(!node)return;const serialized=noteEditorHtmlToMarkdown(node);if(serialized!==active.text)node.innerHTML=noteMarkdownToHtml(active.text)},[active.id,active.text,homeSelected,sticky]);
 async function closeDocument(id:string){const closing=documents.find(document=>document.id===id);if(!closing)return;const path=closing.sourcePath;if(path&&pendingSave.current.has(path)){queueSave(path,pendingSave.current.get(path)!);await saveQueue.current.catch(()=>{});if(pendingSave.current.has(path))return}const remaining=documents.filter(document=>document.id!==id);if(!remaining.length){const created=createNoteDocument();update({noteDocuments:[created],activeNoteDocumentId:created.id,title:created.title,text:created.text});return}if(active.id===id){const next=remaining[0];update({noteDocuments:remaining,activeNoteDocumentId:next.id,title:next.title,text:next.text})}else update({noteDocuments:remaining})}
 function editTitle(title:string){update({title,noteDocuments:updatedNoteDocument(documents,active.id,{title})})}
 function editText(text:string){update({text,noteDocuments:updatedNoteDocument(documents,active.id,{text})});const path=active.sourcePath;if(path){pendingSave.current.set(path,text);setSaveState('savingStatus');if(saveTimer.current)clearTimeout(saveTimer.current);saveTimer.current=setTimeout(()=>queueSave(path,text),500)}}
 function addTag(value=tagInput){const tags=checkedNoteTags([...(active.tags??[]),value]);if(tags.length>(active.tags??[]).length)update({noteDocuments:updatedNoteDocument(documents,active.id,{tags})});setTagInput('')}
 function removeTag(tag:string){update({noteDocuments:updatedNoteDocument(documents,active.id,{tags:(active.tags??[]).filter(item=>item!==tag)})})}
 function commitEditorMarkdown(node:HTMLDivElement){const text=noteEditorHtmlToMarkdown(node);if(text.length>NOTE_DOCUMENT_TEXT_LIMIT){node.innerHTML=noteMarkdownToHtml(active.text);setError(t('noteDraftTooLong'));return}setError('');editText(text)}
 function insertNoteLink(id:string){if(!id)return;const node=editor.current;if(!node)return;node.focus();const selection=node.ownerDocument.getSelection(),range=selection?.rangeCount?selection.getRangeAt(0):null;if(range&&!node.contains(range.commonAncestorContainer)){range.selectNodeContents(node);range.collapse(false)}const target=range??node.ownerDocument.createRange();if(!range){target.selectNodeContents(node);target.collapse(false)}target.deleteContents();const token=node.ownerDocument.createTextNode(`[[note:${id}]]`);target.insertNode(token);target.setStartAfter(token);target.collapse(true);selection?.removeAllRanges();selection?.addRange(target);commitEditorMarkdown(node)}
 function preserveEditorSelection(){const node=editor.current,selection=node?.ownerDocument.getSelection();if(node&&selection?.rangeCount){const range=selection.getRangeAt(0);if(node.contains(range.commonAncestorContainer))editorSelection.current=range.cloneRange()}}
 function formatNote(kind:'heading'|'bullet'|'task'|'bold'){const node=editor.current;if(!node)return;node.focus();if(editorSelection.current){const selection=node.ownerDocument.getSelection();selection?.removeAllRanges();selection?.addRange(editorSelection.current);editorSelection.current=null}applyNoteEditorFormat(node,kind);commitEditorMarkdown(node)}
 function onEditorKeyDown(event:React.KeyboardEvent<HTMLDivElement>){if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.stopPropagation();return}if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='b'){event.preventDefault();event.stopPropagation();formatNote('bold');return}if(event.key==='Enter'){const selection=editor.current?.ownerDocument.getSelection(),anchor=selection?.anchorNode,container=anchor?.nodeType===1?anchor as Element:anchor?.parentElement,item=container?.closest('li[data-task]') as HTMLLIElement|null;if(item){event.preventDefault();const list=item.parentElement as HTMLUListElement;if(!item.textContent?.trim()){const paragraph=editor.current!.ownerDocument.createElement('p');paragraph.append(editor.current!.ownerDocument.createElement('br'));if(list.children.length===1)list.replaceWith(paragraph);else{item.remove();list.after(paragraph)}const range=editor.current!.ownerDocument.createRange();range.selectNodeContents(paragraph);range.collapse(true);selection?.removeAllRanges();selection?.addRange(range)}else{const next=item.ownerDocument.createElement('li'),checkbox=item.ownerDocument.createElement('input');next.dataset.task='unchecked';checkbox.type='checkbox';checkbox.dataset.taskCheckbox='';checkbox.setAttribute('contenteditable','false');next.append(checkbox);item.after(next);const range=item.ownerDocument.createRange();range.setStartAfter(checkbox);range.collapse(true);selection?.removeAllRanges();selection?.addRange(range)}if(editor.current)commitEditorMarkdown(editor.current)}}}
 function onEditorChange(event:React.ChangeEvent<HTMLDivElement>){const input=event.target as HTMLInputElement;if(input.matches('[data-task-checkbox]')){const item=input.closest<HTMLElement>('li[data-task]');if(item){item.dataset.task=input.checked?'checked':'unchecked';if(editor.current)commitEditorMarkdown(editor.current)}}}
 function onEditorPaste(event:React.ClipboardEvent<HTMLDivElement>){event.preventDefault();const node=editor.current;if(!node)return;const text=event.clipboardData.getData('text/plain');node.focus();const selection=node.ownerDocument.getSelection(),range=selection?.rangeCount?selection.getRangeAt(0):null;if(!range||!node.contains(range.commonAncestorContainer)){node.append(node.ownerDocument.createTextNode(text));commitEditorMarkdown(node);return}range.deleteContents();const inserted=node.ownerDocument.createTextNode(text);range.insertNode(inserted);range.setStartAfter(inserted);range.collapse(true);selection?.removeAllRanges();selection?.addRange(range);commitEditorMarkdown(node)}
 function askAi(task:NoteAiAction){
  const title=active.title.trim()||t('untitledNote'),prompts=locale==='zh-CN'?{explain:`请为大学一年级学生清晰讲解当前笔记《${title}》。解释关键术语，并在有帮助时给出简短示例。`,summarize:`请把当前笔记《${title}》总结为核心观点、重要术语和一段简短回顾。`,flashcards:`请根据当前笔记《${title}》制作 8 张简洁的问答闪卡。答案必须忠于笔记；笔记未解释的内容请明确标出。`,outline:`请将当前笔记《${title}》整理成有层级的学习提纲，包含标题、关键概念和简短复习清单。`,quiz:`请根据当前笔记《${title}》生成 5 道自测题，混合选择题和简答题，最后单独列出答案与简要解析。答案必须能从笔记中得到；没有依据的内容要标为未说明。`}:{explain:`Explain the selected note “${title}” clearly for a first-year university student. Define key terms and use a small example where helpful.`,summarize:`Summarize the selected note “${title}” into its key ideas, essential terms, and a short recap.`,flashcards:`Create 8 concise question-and-answer flashcards from the selected note “${title}”. Keep answers faithful to the note and flag anything the note does not explain.`,outline:`Turn the selected note “${title}” into a structured study outline with headings, key concepts, and a short review checklist.`,quiz:`Create a 5-question practice quiz from the selected note “${title}”. Mix multiple-choice and short-answer questions, then provide a separate answer key with brief explanations. Keep answers faithful to the note and flag anything it does not explain.`};
  window.dispatchEvent(new Event('still-open-assistant'));window.dispatchEvent(new CustomEvent('still-assistant-resource',{detail:{name:title,path:active.sourcePath||'Current note',size:active.text.length,text:active.text,notes:'',prompt:prompts[task],noteTarget:{widgetId:widget.id,noteId:active.id,expectedText:active.text}}}));
 }
 function queueSave(path:string,text:string,updateUi=true){
  const revision=++latestSave.current;
  const expected=baseline.current.get(path);
  saveQueue.current=saveQueue.current.catch(()=>{}).then(()=>{if(expected===undefined)throw new Error('Reload this note from the library before saving.');return notesLibrary.write(widget.id,path,text,expected)}).then(()=>{baseline.current.set(path,text);if(pendingSave.current.get(path)===text)pendingSave.current.delete(path);if(updateUi&&mounted.current&&revision===latestSave.current){setConflictPath(null);setError('');setSaveState('savedToLibrary')}}).catch(reason=>{if(updateUi&&mounted.current&&revision===latestSave.current){const message=String(reason);if(message.includes('changed outside Still'))setConflictPath(path);setSaveState('saveFailed');setError(message)}});
 }
 async function reloadActiveLibraryFile(){const path=active.sourcePath;if(!path)return;setBusy(true);try{const text=await notesLibrary.read(widget.id,path);baseline.current.set(path,text);pendingSave.current.delete(path);update({text,noteDocuments:updatedNoteDocument(documents,active.id,{text})});setConflictPath(null);setError('');setSaveState('loadedLatestFile')}catch(reason){setError(localizeOperationalMessage(locale,String(reason)))}finally{setBusy(false)}}
 function flushSave(){const path=active.sourcePath;if(!path||!pendingSave.current.has(path))return;if(saveTimer.current){clearTimeout(saveTimer.current);saveTimer.current=null}queueSave(path,pendingNoteText(pendingSave.current,path,active.text))}
 async function flushPendingSaves():Promise<boolean>{if(saveTimer.current){clearTimeout(saveTimer.current);saveTimer.current=null}for(const [path,text] of pendingSave.current)queueSave(path,text);await saveQueue.current.catch(()=>{});return pendingSave.current.size===0}
 function moveNoteTab(sourceId:string,targetId:string,after:boolean){
  const current=latestDocuments.current;
  const source=current.find(note=>note.id===sourceId);
  if(!source||sourceId===targetId)return;
  const reordered=current.filter(note=>note.id!==sourceId);
  const targetIndex=reordered.findIndex(note=>note.id===targetId);
  if(targetIndex<0)return;
  reordered.splice(targetIndex+(after?1:0),0,source);
  if(reordered.some((note,index)=>note!==current[index]))update({noteDocuments:reordered});
 }
 function endTabDrag(){
  draggedTab.current=null;
  setTabDrop(null);
 }
 function addLocal(){
  if(documents.length>=NOTE_DOCUMENT_LIMIT){notify(`Notes supports up to ${NOTE_DOCUMENT_LIMIT} open notes in one widget.`);return}
  const created={...createNoteDocument(),historyCreated:true};
  update({noteDocuments:[...documents,created],activeNoteDocumentId:created.id,title:created.title,text:created.text});
 }
 return <>
  <div hidden={sticky} className="note-tabs" role="tablist" aria-label={t('openNotes')} onDragLeave={event=>{
   if(!(event.relatedTarget instanceof Node)||!event.currentTarget.contains(event.relatedTarget))setTabDrop(null);
  }}>
   {homeOpen&&<div className="note-tab-item">
    <button type="button" role="tab" className="note-tab" aria-selected={homeSelected} onClick={()=>setHomeSelected(true)}>{t('notesHome')}</button>
    <button type="button" className="note-tab-close" aria-label={t('closeNote')+' · '+t('notesHome')} onClick={()=>{setHomeOpen(false);setHomeSelected(false)}}>×</button>
   </div>}
   {documents.map((document,index)=><div className="note-tab-item" key={document.id}
    data-note-drop={tabDrop?.id===document.id?(tabDrop.after?'after':'before'):undefined}
    onDragOver={event=>{
     if(!draggedTab.current||draggedTab.current===document.id){setTabDrop(null);return}
     event.preventDefault();
     event.stopPropagation();
     event.dataTransfer.dropEffect='move';
     const bounds=event.currentTarget.getBoundingClientRect();
     const after=event.clientX>=bounds.left+bounds.width/2;
     setTabDrop(current=>current?.id===document.id&&current.after===after?current:{id:document.id,after});
    }}
    onDrop={event=>{
     const source=draggedTab.current;
     if(!source)return;
     event.preventDefault();
     event.stopPropagation();
     const bounds=event.currentTarget.getBoundingClientRect();
     moveNoteTab(source,document.id,event.clientX>=bounds.left+bounds.width/2);
     endTabDrag();
    }}>
    <button type="button" role="tab" aria-selected={!homeSelected&&document.id===active.id} className="note-tab" draggable
      onDragStart={event=>{
       event.stopPropagation();
       draggedTab.current=document.id;
       event.dataTransfer.effectAllowed='move';
       event.dataTransfer.setData('application/x-still-note-tab',document.id);
      }}
      onDragEnd={endTabDrag}
      onKeyDown={event=>{
       if(!event.altKey||!['ArrowLeft','ArrowRight'].includes(event.key))return;
       const after=event.key==='ArrowRight';
       const neighbor=documents[index+(after?1:-1)];
       if(!neighbor)return;
       event.preventDefault();
       event.stopPropagation();
       moveNoteTab(document.id,neighbor.id,after);
      }}
      onClick={()=>{setActive(document.id);setHomeSelected(false)}} title={document.title||t('untitledNote')}>{document.title||t('untitledNote')+' '+(index+1)}</button>
    <button className="note-tab-close" type="button" aria-label={'Close '+(document.title||'Untitled '+(index+1))} title={t('closeNote')} onClick={()=>void closeDocument(document.id)}>×</button>
   </div>)}
   <button className="note-tab-add" type="button" aria-label={t('newNote')} title={t('newLocalNote')} onClick={()=>{addLocal();setHomeSelected(false)}}>+</button>
  </div>
  {!sticky&&homeSelected&&renderNotesHome?<div className="note-home-tab-content" role="tabpanel">{renderNotesHome(widget.id,()=>setHomeSelected(false))}</div>:<>
  <div hidden={sticky} className="note-storage">{renderNotesHome&&!homeOpen&&<button type="button" className="note-home-toggle" onClick={()=>{setHomeOpen(true);setHomeSelected(true)}}>{t('notesHome')}</button>}<span title={sourceLabel(active.sourcePath)}>{sourceLabel(active.sourcePath)}</span></div>
  {error&&<p className="widget-error" role="alert">{error}</p>}
<div className={sticky?"card-body note-editor note-sticky-editor":"card-body note-editor"}><input className="note-title note-heading-input" aria-label={t('noteHeading')} placeholder={t('untitledNote')} maxLength={60} disabled={!!active.sourcePath||busy} title={active.sourcePath?t('noteFileNameNotice'):''} value={active.title} onChange={event=>editTitle(event.target.value)}/><div className="note-tags" aria-label={t('noteTags')}><span>{t('noteTags')}</span>{(active.tags??[]).map(tag=><button type="button" className="note-tag" key={tag} onClick={()=>removeTag(tag)} aria-label={t('removeNoteTag').replace('{tag}',tag)}>#{tag}<i>×</i></button>)}{(active.tags??[]).length<NOTE_TAG_LIMIT&&<input aria-label={t('addNoteTag')} placeholder={t('addNoteTag')} maxLength={32} value={tagInput} onChange={event=>setTagInput(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'||event.key===','){event.preventDefault();addTag()}}} onBlur={()=>{if(tagInput.trim())addTag()}}/>}</div><div className="note-format-toolbar" aria-label={t('noteFormatting')}><div className="note-ai-menu">
    <button type="button" popoverTarget={aiMenuId} disabled={busy}>AI</button>
    <div id={aiMenuId} ref={aiMenu} popover="auto" className="note-ai-menu-options" role="group" aria-label={t('studyWithAi')}>
     {noteAiActions.map(([action,label])=><button type="button" key={action} disabled={busy} onClick={()=>{aiMenu.current?.hidePopover();if(action==='flashcards')window.dispatchEvent(new CustomEvent('still-create-flashcards',{detail:{widgetId:widget.id,noteId:active.id,title:active.title,text:active.text}}));else askAi(action)}}>{t(label)}</button>)}
    </div>
   </div><div className="note-markdown-actions"><button type="button" aria-label={t('insertHeading')} title={t('heading')} onMouseDown={event=>{preserveEditorSelection();event.preventDefault()}} onClick={()=>formatNote('heading')}>H2</button><button type="button" aria-label={t('insertBullet')} title={t('bulletList')} onMouseDown={event=>{preserveEditorSelection();event.preventDefault()}} onClick={()=>formatNote('bullet')}>• List</button><button type="button" aria-label={t('insertChecklist')} title={t('checklist')} onMouseDown={event=>{preserveEditorSelection();event.preventDefault()}} onClick={()=>formatNote('task')}>☐ Task</button><button type="button" aria-label={t('boldSelection')} title={t('bold')} onMouseDown={event=>{preserveEditorSelection();event.preventDefault()}} onClick={()=>formatNote('bold')}><strong>B</strong></button></div><label><span>{t('font')}</span><select aria-label={t('font')} value={widget.noteFont} onChange={event=>update({noteFont:event.target.value as WidgetInstance['noteFont']})}><option value="sans">{t('sansSerif')}</option><option value="serif">{t('serif')}</option><option value="mono">{t('monospace')}</option></select></label><label><span>{t('size')}</span><select aria-label={t('noteTextSize')} defaultValue="" onPointerDown={preserveEditorSelection} onChange={event=>{
  const size=Number(event.currentTarget.value),node=editor.current,range=editorSelection.current;
  event.currentTarget.value='';
  editorSelection.current=null;
  if(node&&range&&applyNoteTextSize(node,range,size))commitEditorMarkdown(node);
  else update({noteFontSize:size});
 }}><option value="" disabled>{widget.noteFontSize}px</option>{NOTE_INLINE_SIZES.map(size=><option key={size} value={size}>{size}px</option>)}</select></label><label className="note-link-insert"><span>{t('insertNoteLink')}</span><select aria-label={t('insertNoteLink')} value="" onChange={event=>insertNoteLink(event.target.value)}><option value="">{t('insertNoteLink')}</option>{documents.filter(document=>document.id!==active.id).map(document=><option key={document.id} value={document.id}>{document.title||t('untitledNote')}</option>)}</select></label>{active.sourcePath&&<button type="button" onClick={flushSave}>{t('save')}</button>}{conflictPath===active.sourcePath&&<button type="button" disabled={busy} onClick={()=>void reloadActiveLibraryFile()}>{t('reloadFromFile')}</button>}</div><div ref={editor} className="note" role="textbox" aria-multiline="true" aria-label={t('noteText')} contentEditable={!busy} suppressContentEditableWarning style={{fontFamily,fontSize:`${widget.noteFontSize}px`}} onInput={event=>commitEditorMarkdown(event.currentTarget)} onKeyDown={onEditorKeyDown} onPaste={onEditorPaste} onChange={onEditorChange} onBlur={()=>{preserveEditorSelection();flushSave()}}/>{(active.sources?.length??0)>0&&<div className="note-sources" aria-label={t('savedSources')}><span>{t('savedSources')}</span>{active.sources?.map((source,index)=><button type="button" key={`${source.widgetId}:${source.path}:${source.page??''}:${index}`} onClick={()=>window.dispatchEvent(new CustomEvent('still-open-library-recent-file',{detail:{widgetId:source.widgetId,path:source.path,page:source.page}}))}>{source.fileName}{source.page?` · p. ${source.page}`:''}</button>)}</div>}{(linkedNotes.length>0||referencingNotes.length>0)&&<div className="note-links">{linkedNotes.length>0&&<div><span>{t('linkedNotes')}</span>{linkedNotes.map(document=><button type="button" key={document.id} onClick={()=>setActive(document.id)}>{document.title||t('untitledNote')}</button>)}</div>}{referencingNotes.length>0&&<div><span>{t('referencedBy')}</span>{referencingNotes.map(document=><button type="button" key={document.id} onClick={()=>setActive(document.id)}>{document.title||t('untitledNote')}</button>)}</div>}</div>}</div>{!sticky&&active.sourcePath&&<div className="note-status" role="status">{t(saveState==='savedLocally'?'savedToLibrary':saveState)}</div>}
  </>}
 </>;
}
