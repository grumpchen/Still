import {useEffect,useRef,useState} from 'react';
import type {Workspace,WidgetInstance} from './domain/workspaces.ts';
import type {WebShortcut} from './domain/webShortcuts.ts';
import {readRecentLibraryFiles,type RecentLibraryFile} from './domain/libraryRecents.ts';
import {localFiles,type LibrarySearchResponse} from './platform/files.ts';
import {widgetRegistry} from './widgets.tsx';
import {Icon} from './Icon.tsx';
import {useLocale,useT} from './localization.tsx';
import LibraryLinksPanel from './LibraryLinksPanel.tsx';
import LibraryFileReferenceActions from './LibraryFileReferenceActions.tsx';
import {chromeLauncher} from './platform/chrome.ts';
import type {CollectionLinkOrigin} from './domain/collectionOperations.ts';
import DashboardHome,{type DashboardHomeProps} from './DashboardHome.tsx';

interface LibraryHomeProps {
 workspace:Workspace;
 workspaces:Workspace[];
 update:(id:string,patch:Partial<WidgetInstance>)=>void;
 notify:(message:string)=>void;
 workspaceActive:boolean;
 modeContext?:string;
 downloadDirectoryId?:string;
 links:LibrarySavedLink[];
 openLink:(workspaceId:string,link:WebShortcut)=>void;
 addFolder:()=>string|null;
 addInbox:()=>string|null;
 removeFolder:(id:string)=>void;
 dashboardPage?:DashboardHomeProps;
}

interface LibrarySavedLink extends WebShortcut {workspaceId:string;workspaceName:string;groupName:string;origin?:CollectionLinkOrigin}
type LibrarySection='files'|'links'|'search'|'inbox';
function initialLibrarySection(workspace:Workspace,workspaces:Workspace[]):LibrarySection|'recent'{
 if(localFiles.native)return workspace.widgets.some(widget=>widget.type==='files'&&widget.folderKey==='still-downloads-inbox')?'inbox':'files';
 const hasPdfShortcut=workspaces.some(owner=>owner.widgets.some(widget=>widget.type==='files'&&!!widget.fileKey));return hasPdfShortcut?'files':'links';
}
function initialLibrarySelection(workspaces:Workspace[]):string{return localFiles.native?'':workspaces.flatMap(owner=>owner.widgets).find(widget=>widget.type==='files'&&!!widget.fileKey)?.id??''}

export default function LibraryHome({workspace,workspaces,update,notify,workspaceActive,modeContext,downloadDirectoryId,links,openLink,addFolder,addInbox,removeFolder,dashboardPage}:LibraryHomeProps){
 const t=useT(),locale=useLocale(),[section,setSection]=useState<LibrarySection|'recent'>(()=>initialLibrarySection(workspace,workspaces)),[recent,setRecent]=useState<RecentLibraryFile[]>(readRecentLibraryFiles),[selectedFolderId,setSelectedFolderId]=useState(()=>initialLibrarySelection(workspaces)),[searchQuery,setSearchQuery]=useState(''),[searchResults,setSearchResults]=useState<LibrarySearchResponse|null>(null),[searching,setSearching]=useState(false),[searchError,setSearchError]=useState(''),[selectedSourcesBusy,setSelectedSourcesBusy]=useState(false),[selectedSourceKeys,setSelectedSourceKeys]=useState<string[]>([]);
 const folderWidgets=workspaces.flatMap(owner=>owner.widgets.filter(widget=>widget.type==='files'&&!widget.fileKey));
 const fileReferenceWidgets=workspaces.flatMap(owner=>owner.widgets.filter(widget=>widget.type==='files'&&!!widget.fileKey));
 const browserLinks:LibrarySavedLink[]=workspaces.flatMap(owner=>owner.widgets.filter(widget=>{const kind=String(widget.type);return kind==='browser'||kind==='group'&&!owner.groups.some(group=>group.id===(widget.groupId??widget.id))}).flatMap(widget=>widget.shortcuts.map(link=>({...link,workspaceId:owner.id,workspaceName:owner.name,groupName:t('browserShortcuts'),origin:{kind:'browser' as const,workspaceId:owner.id,widgetId:widget.id}}))));
 const libraryLinks=[...links,...browserLinks];
 const inbox=workspace.widgets.find(widget=>widget.type==='files'&&widget.folderKey==='still-downloads-inbox');
 const folder=section==='inbox'?inbox:folderWidgets.find(widget=>widget.id===selectedFolderId)??folderWidgets.find(widget=>widget.folderKey!=='still-downloads-inbox');
 const fileReference=fileReferenceWidgets.find(widget=>widget.id===selectedFolderId);
 const files=section==='files'&&fileReference?fileReference:folder;
 const folderIds=folderWidgets.map(widget=>widget.id);
 const folderLabel=(widget:WidgetInstance)=>widget.fileKey?widget.fileName||widget.title||t('widget_files'):widget.folderName||(widget.folderKey==='still-downloads-inbox'?t('downloadsInbox'):t('chooseFolder'));
 const folderNameForId=(id:string)=>{const widget=folderWidgets.find(item=>item.id===id)||fileReferenceWidgets.find(item=>item.id===id);return widget?folderLabel(widget):t('widget_files')};
 const current=section==='files'||section==='inbox'?files:null;
 const matchingLinks=searchQuery.trim()?libraryLinks.filter(link=>(link.name+' '+link.url+' '+link.workspaceName+' '+link.groupName).toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())):[];
 const matchingFileReferences=searchQuery.trim()?fileReferenceWidgets.filter(widget=>(widget.fileName||widget.title||'').toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())):[];
 const title=section==='inbox'?t('downloadsInbox'):section==='files'?(files?folderLabel(files):t('libraryFolders')):section==='links'?t('savedStudyLinks'):section==='search'?t('searchAcrossLibrary'):t('recentLibraryFiles');
 const description=section==='files'||section==='inbox'?t('localLibraryStatus'):section==='links'?t('savedLinksDescription'):section==='search'?t('searchAcrossLibraryDescription'):t('recentLibraryDescription');
 const Renderer=current?widgetRegistry[current.type].component:null;

 useEffect(()=>{const opened=(event:Event)=>{const detail=(event as CustomEvent<{widgetId?:string}>).detail;if(detail?.widgetId&&folderIds.includes(detail.widgetId))setRecent(readRecentLibraryFiles())};window.addEventListener('still-library-file-opened',opened);return()=>window.removeEventListener('still-library-file-opened',opened)},[folderIds.join('|')]);

 useEffect(()=>{const changed=(event:Event)=>{const detail=(event as CustomEvent<{widgetId?:string}>).detail;if(!detail?.widgetId||!folderIds.includes(detail.widgetId))return;setSearchResults(null);setSelectedSourceKeys([]);setSearchError('');setRecent(readRecentLibraryFiles())};window.addEventListener('still-files-resource-moved',changed);
 window.addEventListener('still-files-resource-created',changed);
 return()=>{
  window.removeEventListener('still-files-resource-moved',changed);
  window.removeEventListener('still-files-resource-created',changed);
 }},[folderIds.join('|')]);

 function openRecentFile(file:RecentLibraryFile){setSelectedFolderId(file.widgetId);setSection(file.widgetId===inbox?.id?'inbox':'files');requestAnimationFrame(()=>window.setTimeout(()=>window.dispatchEvent(new CustomEvent('still-open-library-recent-file',{detail:{widgetId:file.widgetId,path:file.path}})),0))}
 function openInbox(){if(!inbox)addInbox();setSelectedFolderId('');setSection('inbox')}
 function createFolder(){const id=addFolder();if(id){setSelectedFolderId(id);setSection('files')}}
 function deleteFolder(id:string){const next=folderWidgets.find(widget=>widget.id!==id);if(id===files?.id&&next)setSelectedFolderId(next.id);setSelectedSourceKeys(keys=>keys.filter(key=>!key.startsWith(id+'::')));setSearchResults(result=>result?{...result,results:result.results.filter(hit=>hit.widgetId!==id),unavailableWidgetIds:result.unavailableWidgetIds.filter(widgetId=>widgetId!==id)}:null);removeFolder(id)}
 async function runLibrarySearch(){const query=searchQuery.trim();if(!query)return;setSelectedSourceKeys([]);const targets=folderWidgets.filter(widget=>!!widget.folderName||!!widget.folderKey);setSearching(true);setSearchError('');try{setSearchResults(targets.length?await localFiles.searchLibrary(targets.map(widget=>widget.id),query):{results:[],unavailableWidgetIds:[],truncated:false})}catch{setSearchResults(null);setSearchError(t('librarySearchFailed'))}finally{setSearching(false)}}
 function openSearchResult(widgetId:string,path:string,directory:boolean,name:string){if(!folderWidgets.some(widget=>widget.id===widgetId))return;setSelectedFolderId(widgetId);setSection(widgetId===inbox?.id?'inbox':'files');requestAnimationFrame(()=>window.setTimeout(()=>window.dispatchEvent(new CustomEvent(directory?'still-open-library-location':'still-open-library-recent-file',{detail:{widgetId,path,...(directory?{}:{name})}})),0))}
 function searchHitKey(hit:LibrarySearchResponse['results'][number]){return hit.widgetId+'::'+hit.entry.path}
 function toggleSourceSelection(hit:LibrarySearchResponse['results'][number],checked:boolean){const key=searchHitKey(hit);setSelectedSourceKeys(current=>checked?(current.length>=5?current:[...current,key]):current.filter(item=>item!==key))}
 async function readSelectedSources(minimum:number){if(!searchResults)return null;const chosen=searchResults.results.filter(hit=>selectedSourceKeys.includes(searchHitKey(hit)));if(chosen.length<minimum){setSearchError(minimum===1?t('compareSelectOne'):t('compareSelectTwo'));return null}if(chosen.length>5)return null;const sources:Array<{name:string;path:string;size:number;text:string;notes:string;truncated:boolean;fileWidgetId:string;fileActionAllowed:boolean}>=[];for(const hit of chosen){const owner=folderWidgets.find(widget=>widget.id===hit.widgetId);if(!owner)throw new Error('source unavailable');let text='',truncated=false;if(hit.entry.name.toLowerCase().endsWith('.pdf')){const extracted=await localFiles.extractPdfText(hit.widgetId,hit.entry.path);text=extracted.text;truncated=extracted.truncated}else{const blob=await localFiles.preview(hit.widgetId,hit.entry.path);if(blob.type!=='text/plain')throw new Error('unsupported source');text=await blob.text()}if(!text.trim()){setSearchError(t('compareNoText'));return null}const notes=owner.fileNotes[hit.entry.path]??'';sources.push({name:hit.entry.name,path:hit.entry.path,size:hit.entry.size,text:text.slice(0,8000),notes:notes.slice(0,1000),truncated:truncated||text.length>8000||notes.length>1000,fileWidgetId:hit.widgetId,fileActionAllowed:true})}return sources}
 async function sendSelectedSources(mode:'compare'|'classify'){const minimum=mode==='compare'?2:1;if(selectedSourcesBusy||selectedSourceKeys.length<minimum)return;if(mode==='classify'&&!localFiles.native){setSearchError(t('bulkFilingDesktopOnly'));return}setSelectedSourcesBusy(true);setSearchError('');try{const sources=await readSelectedSources(minimum);if(!sources)return;const promptKey=mode==='compare'?'compareSourcesPrompt':'classifySelectedResourcesPrompt',prompt=t(promptKey).replace('{count}',String(sources.length));window.dispatchEvent(new Event('still-open-assistant'));window.dispatchEvent(new CustomEvent('still-assistant-resources',{detail:{mode,sources,prompt}}));setSelectedSourceKeys([])}catch{setSearchError(t('compareReadFailed'))}finally{setSelectedSourcesBusy(false)}}
 function openLibraryLink(link:LibrarySavedLink){if(link.origin?.kind==='browser'){void chromeLauncher.open(link.url).catch(reason=>notify(String(reason)));return}openLink(link.workspaceId,link)}
 function openDate(timestamp:number){return new Intl.DateTimeFormat(locale==='zh-CN'?'zh-CN':undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(timestamp)}
 const page = useRef<HTMLDivElement>(null);
 useEffect(() => {
  const showDashboard = () => { if (page.current) page.current.scrollTop = 0; };
  window.addEventListener('still-library-show-daily', showDashboard);
  return () => window.removeEventListener('still-library-show-daily', showDashboard);
 }, []);

 const libraryPanel = (

 <section className="library-home" aria-label={t('library')}>
  <aside className="library-rail" aria-label={t('library')}>
   <div className="library-rail-heading"><span className="library-rail-mark"><Icon name="files"/></span><div><strong>{t('library')}</strong><small>{t('libraryPageDescription')}</small></div></div>
   <div className="library-rail-group">
    <span className="library-rail-label library-folder-label">{t('libraryFolders')}</span>
    {workspaces.map(owner=><div className="library-workspace-tree" key={owner.id}><span className="library-rail-label">{owner.name}</span>{owner.widgets.filter(widget=>widget.type==='files'&&!widget.fileKey&&widget.id!==inbox?.id).map(folder=><div className="library-folder-nav" key={folder.id}><button type="button" className={section==='files'&&files?.id===folder.id?'active':''} aria-current={section==='files'&&files?.id===folder.id?'page':undefined} onClick={()=>{setSelectedFolderId(folder.id);setSection('files')}}><Icon name="files"/><span>{folderLabel(folder)}</span></button>{folderWidgets.length>1&&<button type="button" className="library-folder-remove" aria-label={t('removeLibraryFolder')} title={t('removeLibraryFolder')} onClick={()=>deleteFolder(folder.id)}><Icon name="trash"/></button>}</div>)}{owner.widgets.filter(widget=>widget.type==='files'&&!!widget.fileKey).map(file=><button type="button" className={'library-note-nav library-file-shortcut-nav '+(section==='files'&&fileReference?.id===file.id?'active':'')} aria-current={section==='files'&&fileReference?.id===file.id?'page':undefined} key={file.id} onClick={()=>{setSelectedFolderId(file.id);setSection('files')}}><Icon name="files"/><span>{folderLabel(file)}</span></button>)}</div>)}
    <button type="button" className="library-add-folder" onClick={createFolder}><Icon name="add"/><span>{t('addCourseFolder')}</span></button>
    <span className="library-rail-label library-page-nav-label">{t('libraryContents')}</span>
    <button type="button" className={section==='inbox'?'active':''} aria-current={section==='inbox'?'page':undefined} onClick={openInbox}><Icon name="files"/><span>{t('downloadsInbox')}</span></button>
    <button type="button" className={section==='search'?'active':''} aria-current={section==='search'?'page':undefined} onClick={()=>setSection('search')}><Icon name="search"/><span>{t('searchAcrossLibrary')}</span></button>
    <button type="button" className={section==='links'?'active':''} aria-current={section==='links'?'page':undefined} onClick={()=>setSection('links')}><Icon name="browser"/><span>{t('savedStudyLinks')}</span></button>
    <button type="button" className={section==='recent'?'active':''} aria-current={section==='recent'?'page':undefined} onClick={()=>setSection('recent')}><Icon name="clock"/><span>{t('recentLibraryFiles')}</span></button>
   </div>
   <p className="library-rail-footnote">{t('filesStayLocal')}</p>
  </aside>
  <div className="library-main">
   <header className="library-page-header"><div><span className="library-page-eyebrow">{t('library')}</span><h2>{title}</h2><p>{description}</p></div></header>
  <section className={'library-work-area library-work-area-'+section} aria-label={title}>
    {section==='search'?<><form className="library-search-form" onSubmit={event=>{event.preventDefault();void runLibrarySearch()}}><input aria-label={t('searchAcrossLibrary')} placeholder={t('searchAcrossLibraryPlaceholder')} maxLength={100} value={searchQuery} onChange={event=>{setSearchQuery(event.target.value);setSearchResults(null);setSelectedSourceKeys([]);setSearchError('')}}/><button type="submit" disabled={searching||!searchQuery.trim()}><Icon name="search"/>{searching?t('searchingLibrary'):t('search')}</button></form>{workspaceActive&&matchingLinks.length>0&&<div className="library-search-link-results" aria-label={t('savedStudyLinks')}>{matchingLinks.map(link=><button key={link.workspaceId+link.id} type="button" className="library-recent-item" title={link.url} onClick={()=>openLibraryLink(link)}><span className="library-recent-icon"><Icon name="browser"/></span><span className="library-recent-copy"><strong>{link.name}</strong><small>{link.workspaceName} · {link.groupName} · {link.url}</small></span><span aria-hidden="true">↗</span></button>)}</div>}{workspaceActive&&matchingFileReferences.length>0&&<div className="library-search-link-results" aria-label={t('widget_files')}>{matchingFileReferences.map(file=><button key={file.id} type="button" className="library-recent-item" onClick={()=>{setSelectedFolderId(file.id);setSection('files')}}><span className="library-recent-icon"><Icon name="files"/></span><span className="library-recent-copy"><strong>{folderLabel(file)}</strong><small>{workspaces.find(owner=>owner.widgets.some(widget=>widget.id===file.id))?.name}</small></span></button>)}</div>}{selectedSourceKeys.length>0&&<div className="library-selection-toolbar"><span>{t('compareSourceCount').replace('{count}',String(selectedSourceKeys.length))}</span><div className="library-selection-actions"><button type="button" title={t('classifySelectedResources')} disabled={selectedSourcesBusy||!localFiles.native} onClick={()=>void sendSelectedSources('classify')}>{selectedSourcesBusy?t('readingCompareSources'):t('classifySelectedResources')}</button><button type="button" disabled={selectedSourcesBusy||selectedSourceKeys.length<2} onClick={()=>void sendSelectedSources('compare')}>{selectedSourcesBusy?t('readingCompareSources'):t('compareSelectedSources')}</button></div></div>}{searchError&&<p className="library-search-notice" role="alert">{searchError}</p>}{searchResults&&searchResults.unavailableWidgetIds.length>0&&<p className="library-search-notice" role="status">{t('librarySearchUnavailable').replace('{count}',String(searchResults.unavailableWidgetIds.length))}</p>}{searchResults?.truncated&&<p className="library-search-notice" role="status">{t('librarySearchTruncated')}</p>}<div className="library-recent-list library-search-results" aria-busy={searching}>{workspaceActive&&searchResults?.results.length?searchResults.results.map((hit,index)=>{const key=searchHitKey(hit),eligible=!hit.entry.directory&&!hit.entry.blocked&&/\.(pdf|txt|md|csv|log)$/i.test(hit.entry.name)&&(!hit.entry.name.toLowerCase().endsWith('.pdf')||localFiles.native),checked=selectedSourceKeys.includes(key);return <div key={hit.widgetId+hit.entry.path+index} className="library-search-row"><button type="button" className="library-recent-item" title={hit.entry.path} disabled={hit.entry.blocked} onClick={()=>openSearchResult(hit.widgetId,hit.entry.path,hit.entry.directory,hit.entry.name)}><span className="library-recent-icon"><Icon name={hit.entry.directory?'files':'notes'}/></span><span className="library-recent-copy"><strong>{hit.entry.name}</strong><small>{folderNameForId(hit.widgetId)} · {hit.entry.path}</small></span><span className="library-link-open" aria-hidden="true">{hit.entry.directory?'›':'↗'}</span></button><label className="library-source-check" title={eligible?t('aiSourceSelectLabel').replace('{name}',hit.entry.name):t('aiSourceTypeHelp')}><input type="checkbox" aria-label={t('aiSourceSelectLabel').replace('{name}',hit.entry.name)} checked={checked} disabled={!eligible||(!checked&&selectedSourceKeys.length>=5)||selectedSourcesBusy} onChange={event=>toggleSourceSelection(hit,event.target.checked)}/></label></div>}):searchResults&&matchingLinks.length===0&&matchingFileReferences.length===0?<div className="library-empty-state"><Icon name="search"/><p>{t('noSearchMatches')}</p></div>:searchResults?null:!searchError?<div className="library-empty-state"><Icon name="search"/><p>{t('searchAcrossLibraryPrompt')}</p></div>:null}</div></>:section==='links'?<LibraryLinksPanel links={libraryLinks} workspaces={workspaces} workspaceActive={workspaceActive} openLink={(workspaceId,link)=>openLibraryLink({...link,workspaceId,workspaceName:workspaces.find(owner=>owner.id===workspaceId)?.name??'',groupName:''})} notify={notify}/>:section==='recent'?<div className="library-recent-list" aria-label={t('recentLibraryFiles')}>{workspaceActive&&recent.filter(file=>folderIds.includes(file.widgetId)).length?recent.filter(file=>folderIds.includes(file.widgetId)).map(file=><button key={file.widgetId+file.path} type="button" className="library-recent-item" title={file.path} onClick={()=>openRecentFile(file)}><span className="library-recent-icon"><Icon name="files"/></span><span className="library-recent-copy"><strong>{file.name}</strong><small>{file.path}</small></span><time dateTime={new Date(file.openedAt).toISOString()}>{openDate(file.openedAt)}</time></button>):<div className="library-empty-state"><Icon name="clock"/><p>{t('noRecentLibraryFiles')}</p></div>}</div>:workspaceActive&&current&&fileReference?<div className="library-reference-content"><LibraryFileReferenceActions widget={fileReference} workspaces={workspaces} notify={notify} onRemoved={()=>{setSelectedFolderId('');setSection('files')}}/>{Renderer&&<Renderer widget={current} modeContext={modeContext} modeDownloadDirectoryId={current.folderKey==='still-downloads-inbox'?downloadDirectoryId:undefined} update={patch=>update(current.id,patch)} obscured={false} workspaceActive={workspaceActive} workspaceWidgets={workspaces.find(owner=>owner.widgets.some(widget=>widget.id===current.id))?.widgets} notify={notify}/>}</div>:workspaceActive&&current&&Renderer?<Renderer widget={current} modeContext={modeContext} modeDownloadDirectoryId={current.folderKey==='still-downloads-inbox'?downloadDirectoryId:undefined} update={patch=>update(current.id,patch)} obscured={false} workspaceActive={workspaceActive} workspaceWidgets={workspaces.find(owner=>owner.widgets.some(widget=>widget.id===current.id))?.widgets} notify={notify}/>:workspaceActive?<div className="library-empty-state"><Icon name="files"/><p>{t('emptyLibrary')}</p></div>:null}
  </section>
  </div>
 </section>
 );
 if (!dashboardPage) return libraryPanel;
 return <div ref={page} className="dashboard-library-page">
  <DashboardHome {...dashboardPage}/>
  {libraryPanel}
 </div>;
}
