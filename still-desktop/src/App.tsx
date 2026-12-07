import {clearFavoriteWidgetTypes,readFavoriteWidgetTypes,toggleFavoriteWidgetType} from './domain/favoriteWidgets.ts';
import {isClearAllFavoriteItemsCommand,withoutFavoriteAppShortcuts} from './domain/assistantFavorites.ts';
import {resolveAssistantGroupRequest} from './domain/assistantGroups.ts';
import {expandedCanvasDimensions,reconcileWidgetOverlap} from './domain/widgetOverlap.ts';
import {applyDefaultsToNewWidgets,setTypeAddon,widgetTypeAddonCatalog} from './domain/widgetTypeAddons.ts';
import TopbarActivity,{TopbarAiButton} from './TopbarActivity.tsx';
import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type SetStateAction, type PointerEvent as ReactPointerEvent } from 'react';
import { createWidgetFromPreset,createWidgetFromGroupEntry,openSavedGroup,updateSavedGroup,saveGroupName,collectWidgetIntoGroup,restoreCollectedWidget,transferWidgetInstance,deleteSavedGroup,savedGroupHasContents,stackWorkspaceWidgets, createInitialState, nextInstanceNumber, createWidget, createWorkspace, duplicateWorkspace, migratePreview, parseState, workspaceName, widgetTypes, checkedAppIconData,workspaceHasFinishedTimer,createGlobalWorkspaceLayout,cloneGlobalWorkspaceLayout,MAX_GLOBAL_LAYOUTS,nextWorkspaceTabName,moveWorkspaceTabToIndex,type GlobalWorkspaceLayout,type WorkspaceState, type WidgetType, type WidgetInstance,type SavedGroup,type GroupWidgetEntry,type SidebarPlugin,type WidgetTagColor } from './domain/workspaces.ts';
import {startupDeferredWidgetIds,applyRelaunchModeToAll,type WidgetRelaunchMode,type WidgetRelaunchPluginStatus} from './domain/widgetRelaunch.ts';
import {showClockControl,type ClockPluginMode} from './domain/clockPlugin.ts';
import {createNoteDocument,NOTE_DOCUMENT_LIMIT,NOTE_DOCUMENT_TOTAL_LIMIT,type NoteDocument} from './domain/noteDocuments.ts';
import {allSavedNotes,editSavedNote,noteHistoryIdentity,noteHistoryKey,noteRevision,retainNoteHistory,type NoteHistoryEntry,type NoteHistoryIdentity} from './domain/noteHistory.ts';
import NotesHome,{NotesHomeContent} from './NotesHome.tsx';
import {assistantBulkRemovalSelection} from './domain/assistantBulkRemoval.ts';
import {closeNativeAppsBeforeMutation,moveWithRetainedNativePanel,NativeAppRemovalError} from './domain/nativeWidgetLifecycle.ts';
import {createGlobalLayoutUndoRecord,undoGlobalLayoutTarget,type GlobalLayoutUndoRecord} from './domain/globalLayoutUndo.ts';
import {markReleasedAppPanels,planGlobalLayoutApply} from './domain/globalLayoutApply.ts';
import { Icon } from './Icon.tsx';
import {LocaleContext,localizeOperationalMessage,translate,type Locale} from './localization.tsx';
import BrandMark from './BrandMark.tsx';
import { widgetRegistry } from './widgets.tsx';
import {chromeLauncher} from './platform/chrome.ts';
import {openExternalUrl} from './platform/externalUrl.ts';
import WorkspaceCanvas from './WorkspaceCanvas.tsx';
import type {DashboardHomeProps} from './DashboardHome.tsx';
import LibraryHome from './LibraryHome.tsx';
import AssistantPanel,{type AssistantActivity} from './AssistantPanel.tsx';
import NowPlayingPill from './NowPlayingPill.tsx';
import StillConsole from './StillConsole.tsx';
import SystemVolume from './SystemVolume.tsx';
import QuickCapture from './QuickCapture.tsx';
import {AutomationPanel} from './AutomationPanel.tsx';
import {useStillWorkbench} from './useStillWorkbench.tsx';
import type {WidgetWorkbenchAction} from './platform/workbenchOperations.ts';
import {automationCaptureInbox} from './platform/automationCaptureInbox.ts';
import {addFocusForAssistantTimer,applyAssistantWidgetActions,applyLayoutPlan,assistantTrayItems,MAX_ASSISTANT_WIDGETS,MAX_ASSISTANT_WORKSPACES,validateAssistantActions,validateAssistantActionIntent,type AssistantAction,type LayoutPlan} from './domain/assistant.ts';
import {checkedCalendarEvents,checkedStudyCalendarDrafts,type StudyCalendarEventDraft} from './domain/studyCalendar.ts';
import {canvasExtent,canvasHeight,nextPlacement,placement,constrainPlacement} from './domain/layout.ts';
import type {SnapLayoutId} from './domain/snapLayouts.ts';
import { nativeShortcuts } from './platform/shortcuts.ts';
import { windowInput } from './platform/windowInput.ts';
import {startupSettings} from './platform/startup.ts';
import type {StartupStatus} from './domain/startup.ts';
import { interactiveHitRegions } from './domain/windowInput.ts';
import { adjacentWorkspaceId, shortcutAction, shortcutLabel, type AppShortcutAction, type WorkspaceDirection, type WorkspaceShortcuts } from './domain/shortcuts.ts';
import { updateAssistantShortcut } from './domain/assistant.ts';
import {decideCourseEnvironmentAction,dueCourseEnvironmentOccurrences,removeWorkspaceAndUnlinkCourseEnvironments,type CourseEnvironmentOccurrence} from './domain/courseEnvironments.ts';
import ShortcutSettings from './ShortcutSettings.tsx';
import GettingStartedTour from './GettingStartedTour.tsx';
import AppearanceSettings from './AppearanceSettings.tsx';
import GeneralSettings from './GeneralSettings.tsx';
import WidgetPluginsSettings from './WidgetPluginsSettings.tsx';
import type {WebShortcut} from './domain/webShortcuts.ts';
import GroupEditor,{type GroupEditMode} from './GroupEditor.tsx';
import PresetEditor from './PresetEditor.tsx';
import TrayEditor from './TrayEditor.tsx';
import {upsertSavedPresets,renameSavedPreset,removeSavedPreset,savedAppInUse,supportsNewAppWindow,deleteCanvasWidget} from './domain/trayActions.ts';
import {presetFromWidget,widgetPreset,type WidgetPreset,type PresetType} from './domain/presets.ts';
import AppWindowPicker from './AppWindowPicker.tsx';
import {managedAppWidget,type AppWindowChoice} from './domain/appPicker.ts';
import {localDocuments,presetForDroppedResource,type DroppedResource} from './platform/resourceDrop.ts';
import {localFiles} from './platform/files.ts';
import StudyModeEditor from './StudyModeEditor.tsx';
import StudyModeMenu from './StudyModeMenu.tsx';
import {DEFAULT_STUDY_MODE_ID,DEFAULT_STUDY_MODES,checkedStudyMode,resolveStudyMode,studyModeContext,type StudyModeProfile} from './domain/studyModes.ts';
import {appPanel,type AppAttachment} from './platform/appPanel.ts';
import {appCapture} from './platform/appCapture.ts';
import {getCurrentWindow} from '@tauri-apps/api/window';
import {isTauri} from '@tauri-apps/api/core';
const KEY='still-workspace-v2';
const TUTORIAL_KEY='still-first-run-tutorial-v1';
const MAX_LIBRARY_FOLDERS=40;
const shortcutModifier='Ctrl';
function displayWorkspaceName(workspace:WorkspaceState['workspaces'][number],locale:Locale){return workspace.role==='dashboard'?translate(locale,'dashboardWorkspace'):workspace.role==='library'?translate(locale,'library'):workspace.name}
function openLibraryByDefault(state:WorkspaceState):WorkspaceState{const library=state.workspaces.find(item=>item.role==='library');return library?{...state,activeId:library.id}:state}
function load():{state:WorkspaceState;warning:string}{
  try{
    const saved=localStorage.getItem(KEY);if(saved){const document=JSON.parse(saved) as {version?:number};const restored=parseState(document);if(document.version!==10||/"type"\s*:\s*"browser"/.test(saved))try{localStorage.setItem(KEY+'-before-browser-removal',saved)}catch{}const previous=restored.workspaces.find(item=>item.id===restored.activeId);if(previous&&previous.role!=='dashboard'&&previous.role!=='library')try{localStorage.setItem('still-last-workspace-v1',previous.id)}catch{}return{state:openLibraryByDefault(reconcileWidgetOverlap(undefined,restored)),warning:''};}
    const old=localStorage.getItem('still-design-study-v1');if(old)return{state:openLibraryByDefault(migratePreview(JSON.parse(old))),warning:''};
  }catch{try{const original=localStorage.getItem(KEY);if(original)localStorage.setItem(KEY+'-recovery',original)}catch{}return{state:openLibraryByDefault(createInitialState()),warning:'Saved data could not be read. A recovery copy was retained where storage permits.'}}
  return{state:openLibraryByDefault(createInitialState()),warning:''};
}
function Modal({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  const locale=useContext(LocaleContext);
  useEffect(()=>{ref.current?.showModal();return()=>ref.current?.close()},[]);
  return <dialog ref={ref} aria-label={title} onCancel={close}><div className="dialog-head"><h2>{title}</h2><button onClick={close} aria-label={translate(locale,'closeDialog')}>×</button></div>{children}</dialog>;
}
type ModalType='console'|'gallery'|'settings'|'sidebarPlugins'|'shortcuts'|'tutorial'|'create'|'rename'|'renameSaved'|'commands'|'group'|'preset'|'apps'|'appsTray'|'trayEdit'|'delete'|'deleteWorkspace'|'course-environments'|'saveLayout'|'notes-home'|null;
const COURSE_ENVIRONMENT_HISTORY_KEY='still.course-environment-history.v1';
function readCourseEnvironmentHistory():Map<string,number>{try{const raw=JSON.parse(localStorage.getItem(COURSE_ENVIRONMENT_HISTORY_KEY)||'[]');if(!Array.isArray(raw))return new Map();const cutoff=Date.now()-14*24*60*60_000;return new Map(raw.filter((item):item is [string,number]=>Array.isArray(item)&&typeof item[0]==='string'&&typeof item[1]==='number'&&Number.isFinite(item[1])&&item[1]>=cutoff))}catch{return new Map()}}
export default function App(){
  const [initial]=useState(load);const [state,setWorkspaceState]=useState(initial.state);const [workspaceSwitching,setWorkspaceSwitching]=useState(false);const [startupDeferred,setStartupDeferred]=useState(()=>startupDeferredWidgetIds(initial.state.workspaces,initial.state.widgetRelaunchPluginStatus,initial.state.widgetRelaunchMode,initial.state.widgetRelaunchColors));const [storage,setStorage]=useState(initial.warning||'Saved on this device');const [modal,setModal]=useState<ModalType>(null);const [courseEnvironmentOffer,setCourseEnvironmentOffer]=useState<Array<{workspaceId:string;workspaceName:string;occurrences:CourseEnvironmentOccurrence[]}>|null>(null);const [settingsTab,setSettingsTab]=useState<'general'|'appearance'|'plugins'|'rules'>('general');const [arrange,setArrange]=useState(false);const [fullscreen,setFullscreen]=useState(false);const [clickThroughActive,setClickThroughActive]=useState(false);const [sidebarHidden,setSidebarHidden]=useState(false);const [sidebarPeek,setSidebarPeek]=useState(false);const [sidebarPinned,setSidebarPinned]=useState(false);const [widgetTrayHidden,setWidgetTrayHidden]=useState(false);const [workspaceDropTarget,setWorkspaceDropTarget]=useState<string|null>(null);const [layoutMode,setLayoutMode]=useState<'picker'|SnapLayoutId|null>(null);const [appsDialogMode,setAppsDialogMode]=useState<'attach'|'shortcut'>('attach');const [message,setMessage]=useState('');const [name,setName]=useState('');const [chosen,setChosen]=useState<WidgetType[]>(['desmos','notes']);const [formError,setFormError]=useState('');const [query,setQuery]=useState('');const sidebarCloseTimer=useRef<ReturnType<typeof setTimeout>|null>(null);const undo=useRef<WorkspaceState|null>(null);const globalLayoutUndo=useRef<GlobalLayoutUndoRecord|null>(null);const closedWorkspaceTabs=useRef<Array<{workspace:WorkspaceState['workspaces'][number];index:number}>>([]);const workspaceTabTrack=useRef<HTMLDivElement|null>(null),workspaceTabGhost=useRef<HTMLElement|null>(null),workspaceTabLayout=useRef<Map<string,{left:number;top:number;width:number;index:number}>>(new Map()),workspaceTabDrag=useRef<{id:string;pointerId:number;startX:number;startY:number;offsetX:number;offsetY:number;lastX:number;dragging:boolean;frame:number|null}|null>(null),suppressWorkspaceTabClick=useRef(false),pendingWorkspaceTabReveal=useRef<string|null>(null);const [handledCourseOccurrences]=useState(readCourseEnvironmentHistory);
  const [draggingTabId,setDraggingTabId]=useState<string|null>(null);
  const [startup,setStartup]=useState<StartupStatus>({supported:false,enabled:false});const [startupLoading,setStartupLoading]=useState(true);
  const [assistantOpen,setAssistantOpen]=useState(false);
  const [consoleOpen,setConsoleOpen]=useState(false),[assistantSettingsHost,setAssistantSettingsHost]=useState<HTMLDivElement|null>(null);const [assistantActivity,setAssistantActivity]=useState<AssistantActivity>({busy:false,repeating:false,watching:false,stop:()=>{}});
  const [quickCaptureOpen,setQuickCaptureOpen]=useState(false),[modeEditorOpen,setModeEditorOpen]=useState(false),[modeMenuOpen,setModeMenuOpen]=useState(false),[automationDraft,setAutomationDraft]=useState(''),[layoutSaveSourceId,setLayoutSaveSourceId]=useState('');
  const capturedPdfAttempts=useRef(new Map<string,{widgetId:string;name:string;sourceId:string;workspaceId:string}>());
  const workspace=state.workspaces.find(w=>w.id===state.activeId)!;
  const studyModes=state.studyModes??DEFAULT_STUDY_MODES,activeStudyMode=resolveStudyMode(studyModes,state.defaultStudyModeId,state.courseStudyModeDefaults,workspace.id),activeModeContext=studyModeContext(activeStudyMode);
  const libraryWorkspace=state.workspaces.find(w=>w.role==='library')??null,dashboardWorkspace=state.workspaces.find(w=>w.role==='dashboard')??null,navigationWorkspaces=state.workspaces.filter(item=>item.role!=='dashboard');
  const [editingGroup,setEditingGroup]=useState<string|null>(null),[groupMode,setGroupMode]=useState<GroupEditMode>();
  const selectedGroup=workspace.groups.find(g=>g.id===editingGroup);
  const [presetDraft,setPresetDraft]=useState<{type:PresetType;preset?:WidgetPreset}|null>(null);
  const [savedRename,setSavedRename]=useState<{kind:'preset'|'group';id:string;workspaceId?:string;name:string}|null>(null);
  const [appTarget,setAppTarget]=useState<{workspaceId:string;widgetId?:string;at?:{x:number;y:number};width?:number}|null>(null);
  const [pendingRemoval,setPendingRemoval]=useState<{workspaceId:string;id:string;kind:'widget'|'group';preserveUndo:boolean;name:string}|null>(null);
  const [workspaceRemovalId,setWorkspaceRemovalId]=useState<string|null>(null);
  const workspaceRemoval=state.workspaces.find(item=>item.id===workspaceRemovalId);
  const [appAttachments,setAppAttachments]=useState<Record<string,AppAttachment>>({});
  const captureInFlight=useRef(new Set<string>()),pendingAppWidgets=useRef(new Map<string,{workspaceId:string;previous:WidgetInstance|null;name:string;successMessage?:string}>()),pendingFavoriteClarification=useRef(false),captureState=useRef(state);captureState.current=state;
  const latestState=useRef(state),persistTimer=useRef<ReturnType<typeof setTimeout>|null>(null),persistNow=useRef<()=>boolean>(()=>false);latestState.current=state;
  const visited=useRef(new Set<string>());visited.current.add(state.activeId);
  function setState(value:SetStateAction<WorkspaceState>,useTypeDefaults=true){
    setWorkspaceState(current=>{
      const next=typeof value==='function'?value(current):value;
      return retainNoteHistory(current,reconcileWidgetOverlap(current,useTypeDefaults?applyDefaultsToNewWidgets(current,next):next));
    });
  }
  useEffect(()=>{
    const open=()=>setModal('notes-home');
    window.addEventListener('still-open-notes-home',open);
    return()=>window.removeEventListener('still-open-notes-home',open);
  },[]);
  function notify(value:string){setMessage(localizeOperationalMessage(captureState.current.locale,value))}
  function rememberCourseOccurrences(occurrences:CourseEnvironmentOccurrence[],now=Date.now()){
    const history=handledCourseOccurrences;for(const occurrence of occurrences)history.set(occurrence.key,now);
    const cutoff=now-14*24*60*60_000;for(const [key,timestamp] of history)if(timestamp<cutoff)history.delete(key);
    try{localStorage.setItem(COURSE_ENVIRONMENT_HISTORY_KEY,JSON.stringify([...history]))}catch{}
  }
  function dismissCourseEnvironmentOffer(){setCourseEnvironmentOffer(null);setModal(null)}
  function openScheduledCourseEnvironment(workspaceId:string){
    const group=courseEnvironmentOffer?.find(item=>item.workspaceId===workspaceId);if(!group){dismissCourseEnvironmentOffer();return}
    const current=captureState.current;if(!current.autoOpenCourseEnvironments||!current.workspaces.some(item=>item.id===workspaceId)){dismissCourseEnvironmentOffer();return}
    const due=dueCourseEnvironmentOccurrences(current.workspaces,current.autoOpenCourseEnvironments,Date.now()),dueKeys=new Set(due.map(item=>item.key));
    if(!group.occurrences.some(item=>dueKeys.has(item.key))){dismissCourseEnvironmentOffer();return}
    setState(value=>value.workspaces.some(item=>item.id===workspaceId)?{...value,activeId:workspaceId}:value);setArrange(false);dismissCourseEnvironmentOffer();
  }
  function appOpenResult(id:string,success:boolean,error?:string){
    const pending=pendingAppWidgets.current.get(id);if(!pending)return;
    pendingAppWidgets.current.delete(id);if(success){if(pending.successMessage)notify(pending.successMessage);return;}
    setAppAttachments(current=>{const next={...current};delete next[id];return next});
    void appPanel.release(id).catch(()=>undefined);
    setState(current=>({...current,workspaces:current.workspaces.map(workspace=>{
      if(workspace.id!==pending.workspaceId)return workspace;
      if(!pending.previous)return{...workspace,widgets:workspace.widgets.filter(widget=>widget.id!==id)};
      const previous=pending.previous;
      return{...workspace,widgets:workspace.widgets.map(widget=>widget.id===id?{...widget,title:previous.title,appKey:previous.appKey,appName:previous.appName,appIconData:previous.appIconData,appPanelOpen:previous.appPanelOpen,appWasCollected:previous.appWasCollected,appReuseExisting:previous.appReuseExisting,appMinWidth:previous.appMinWidth,appMinHeight:previous.appMinHeight}:widget)};
    })}));
    notify(pending.previous?`Could not attach ${pending.name}: ${error??'the window is unavailable'}. The previous widget was restored.`:`Could not open ${pending.name}: ${error??'the app is unavailable'}. No widget was added.`);
  }
  function finishTutorial(){try{localStorage.setItem(TUTORIAL_KEY,'done')}catch{}setModal(null)}
  useEffect(()=>{let finished=false;try{finished=localStorage.getItem(TUTORIAL_KEY)==='done'}catch{}if(!finished)setModal(current=>current??'tutorial')},[]);
  useEffect(()=>{let disposed=false;if(!startupSettings.available){setStartupLoading(false);return}void startupSettings.status().then(value=>{if(!disposed)setStartup(value)}).catch(error=>{if(!disposed)notify('formā startup setting could not be read: '+String(error))}).finally(()=>{if(!disposed)setStartupLoading(false)});return()=>{disposed=true}},[]);
  async function setStartupEnabled(enabled:boolean):Promise<boolean>{setStartupLoading(true);try{setStartup(await startupSettings.setEnabled(enabled));return true}catch(error){notify('formā could not update its startup setting: '+String(error));return false}finally{setStartupLoading(false)}}
  useEffect(()=>{const open=()=>setAssistantOpen(true);window.addEventListener('still-open-assistant',open);return()=>window.removeEventListener('still-open-assistant',open)},[]);
  useEffect(()=>{if(!message)return;const timeout=setTimeout(()=>setMessage(''),4500);return()=>clearTimeout(timeout)},[message]);
  useEffect(()=>{
    function evaluateCourseEnvironments(){
      if(modal||document.visibilityState==='hidden')return;
      const current=captureState.current,now=Date.now();
      const due=dueCourseEnvironmentOccurrences(current.workspaces,current.autoOpenCourseEnvironments,now).filter(item=>!handledCourseOccurrences.has(item.key));
      const decision=decideCourseEnvironmentAction(due,current.activeId,new Set(current.workspaces.map(item=>item.id)));
      if(decision.kind==='none')return;
      if(decision.kind==='already-there'){rememberCourseOccurrences(decision.occurrences,now);return}
      if(decision.kind==='switch'){rememberCourseOccurrences(decision.occurrences,now);setState(value=>value.workspaces.some(item=>item.id===decision.workspaceId)?{...value,activeId:decision.workspaceId}:value);setArrange(false);return}
      for(const group of decision.groups)rememberCourseOccurrences(group.occurrences,now);
      setCourseEnvironmentOffer(decision.groups);setModal('course-environments');
    }
    const onVisible=()=>{if(document.visibilityState!=='hidden')evaluateCourseEnvironments()};
    evaluateCourseEnvironments();
    const interval=window.setInterval(evaluateCourseEnvironments,60_000);
    document.addEventListener('visibilitychange',onVisible);window.addEventListener('focus',evaluateCourseEnvironments);window.addEventListener('pageshow',evaluateCourseEnvironments);window.addEventListener('resume',evaluateCourseEnvironments);
    return()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('focus',evaluateCourseEnvironments);window.removeEventListener('pageshow',evaluateCourseEnvironments);window.removeEventListener('resume',evaluateCourseEnvironments)};
  },[modal]);
  useEffect(()=>{if(!isTauri())return;let disposed=false;const win=getCurrentWindow();void win.isFullscreen().then(value=>{if(!disposed)setFullscreen(value)}).catch(()=>{});const unlisten=win.onResized(()=>{void win.isFullscreen().then(value=>{if(!disposed)setFullscreen(value)}).catch(()=>{})});return()=>{disposed=true;void unlisten.then(stop=>stop())}},[]);
  useEffect(()=>{if(!windowInput.available)return;void windowInput.configureToggle(state.enableWholeWindowClickThrough).catch(()=>notify(translate(captureState.current.locale,'clickThroughShortcutConfigureFailed')));},[state.enableWholeWindowClickThrough]);
  useEffect(()=>{if(!windowInput.available)return;let disposed=false,unlisten:(()=>void)|undefined;windowInput.subscribe(active=>{if(!disposed)setClickThroughActive(active)}).then(stop=>{if(disposed)stop();else unlisten=stop}).catch(()=>notify(translate(captureState.current.locale,'clickThroughStatusReadFailed')));return()=>{disposed=true;unlisten?.()}},[]);
  async function toggleClickThrough(){try{await windowInput.setClickThrough(!clickThroughActive);setClickThroughActive(value=>!value)}catch(error){notify('Whole-window click-through could not be changed: '+String(error))}}
  useEffect(()=>{
    if(!windowInput.available)return;
    const enabled=state.passThroughTransparentBackground&&state.background==='transparent';
    if(!enabled){void windowInput.updateRegions(false,[]).catch(()=>{});return}
    let frame=0,disposed=false;
    const root=document.body;
    const update=()=>{if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=0;if(disposed)return;const regions=interactiveHitRegions(root,window.innerWidth,window.innerHeight);void windowInput.updateRegions(true,regions).catch(error=>notify('Transparent-area click-through could not be updated: '+String(error)))})};
    const resize=new ResizeObserver(update);resize.observe(root);
    const observeElements=()=>{for(const node of root.querySelectorAll<HTMLElement>('.sidebar,.topbar,.widget-tray-shell,.canvas-card,dialog,[role="dialog"],[role="menu"]'))resize.observe(node)};
    observeElements();
    const mutation=new MutationObserver(()=>{observeElements();update()});mutation.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','open']});
    window.addEventListener('resize',update);window.addEventListener('scroll',update,true);update();
    return()=>{disposed=true;if(frame)cancelAnimationFrame(frame);resize.disconnect();mutation.disconnect();window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true);void windowInput.updateRegions(false,[]).catch(()=>{})};
  },[state.background,state.passThroughTransparentBackground,state.activeId,modal,sidebarHidden,widgetTrayHidden]);
  useEffect(()=>{if(!appPanel.available)return;void appPanel.configureShutdown(state.appShutdownBehavior).catch(()=>notify(translate(captureState.current.locale,'appShutdownUpdateFailed')))},[state.appShutdownBehavior]);
  async function toggleFullscreen(){if(!isTauri())return;try{const win=getCurrentWindow(),next=!(await win.isFullscreen());await win.setFullscreen(next);setFullscreen(next)}catch(error){notify('Fullscreen could not be changed: '+String(error))}}
  useEffect(()=>{if(!isTauri()||!initial.state.workspaces.some(item=>item.role==='dashboard'))return;let current=true;void getCurrentWindow().setFullscreen(true).then(()=>{if(current)setFullscreen(true)}).catch(error=>notify('Dashboard could not start fullscreen: '+String(error)));return()=>{current=false}},[]);
  useEffect(()=>{if(!fullscreen||modal||quickCaptureOpen||modeEditorOpen)return;const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();void toggleFullscreen()}};document.addEventListener('keydown',onKey);return()=>document.removeEventListener('keydown',onKey)},[fullscreen,modal,quickCaptureOpen,modeEditorOpen]);
  useEffect(()=>()=>{if(sidebarCloseTimer.current)clearTimeout(sidebarCloseTimer.current)},[]);
  useEffect(()=>{const app=document.querySelector<HTMLElement>('.canvas-app');if(!app)return;app.classList.toggle('fullscreen-taskbar-covered',fullscreen);const updateTaskbarHeight=()=>app.style.setProperty('--fullscreen-taskbar-height',Math.max(40,screen.height-screen.availHeight-Math.max(0,(screen as Screen&{availTop?:number}).availTop??0))+'px');if(fullscreen){updateTaskbarHeight();window.addEventListener('resize',updateTaskbarHeight)}else app.style.removeProperty('--fullscreen-taskbar-height');return()=>window.removeEventListener('resize',updateTaskbarHeight)},[fullscreen]);
  useEffect(()=>{
    document.body.classList.toggle('dark',state.theme==='dark');document.body.classList.toggle('compact',state.density==='compact');document.body.classList.toggle('dots',state.background==='dots');document.body.classList.toggle('transparent-background',state.background==='transparent');document.body.classList.toggle('liquid-glass',state.appearance==='liquid-glass');document.body.classList.toggle('light-wallpaper',state.background!=='transparent'&&state.glass.backgroundEffect==='light-wallpaper');
    document.body.style.setProperty('--glass-alpha',String(state.glass.opacity/100));
  },[state.theme,state.density,state.background,state.appearance,state.glass.opacity]);
  useEffect(()=>{persistNow.current=()=>{
    const snapshot=latestState.current,retainedDocuments=new Set<string>();
    for(const saved of [snapshot,undo.current])if(saved){
      for(const owner of saved.workspaces){for(const widget of owner.widgets)if(widget.fileKey)retainedDocuments.add(widget.fileKey);for(const group of owner.groups)for(const entry of group.widgets)if(entry.kind==='collected'&&entry.instance?.fileKey)retainedDocuments.add(entry.instance.fileKey)}
      for(const preset of saved.presets)if(preset.type==='files'&&preset.resourceKind==='document')retainedDocuments.add(preset.fileSourceId);
      for(const layout of saved.globalLayouts){for(const widget of layout.widgets)if(widget.fileKey)retainedDocuments.add(widget.fileKey);for(const group of layout.groups)for(const entry of group.widgets)if(entry.kind==='collected'&&entry.instance?.fileKey)retainedDocuments.add(entry.instance.fileKey)}
    }
    try{localStorage.setItem(KEY,JSON.stringify(snapshot));localDocuments.retain(retainedDocuments);setStorage('Saved on this device');return true}catch{setStorage('Could not save — changes remain in this session');return false}
  }},[]);
  useEffect(()=>{if(persistTimer.current)return;setStorage('Saving…');persistTimer.current=setTimeout(()=>{persistTimer.current=null;persistNow.current()},250)},[state]);
  useEffect(()=>{const flush=()=>{if(persistTimer.current){clearTimeout(persistTimer.current);persistTimer.current=null}persistNow.current()};window.addEventListener('pagehide',flush);window.addEventListener('beforeunload',flush);return()=>{window.removeEventListener('pagehide',flush);window.removeEventListener('beforeunload',flush);if(persistTimer.current)clearTimeout(persistTimer.current)}},[]);
  function switchWorkspace(id:string){setWorkspaceSwitching(true);requestAnimationFrame(()=>requestAnimationFrame(()=>window.setTimeout(()=>setWorkspaceSwitching(false),90)));const current=captureState.current,requested=current.workspaces.find(item=>item.id===id),previous=current.workspaces.find(item=>item.id===current.activeId),target=requested?.role==='dashboard'?current.workspaces.find(item=>item.role==='library')??requested:requested,nextId=target?.id??id,resume=target&&target.role!=='dashboard'&&target.role!=='library'?target:previous&&previous.role!=='dashboard'&&previous.role!=='library'?previous:null;if(resume)try{localStorage.setItem('still-last-workspace-v1',resume.id)}catch{}if(sidebarPinned){setSidebarHidden(false);setSidebarPeek(true)}else{setSidebarHidden(false);setSidebarPeek(false)}if(requested?.role==='dashboard')window.dispatchEvent(new Event('still-library-show-daily'));setState(s=>({...s,activeId:nextId}));setArrange(false);}
  function commitDashboardWidgets(workspaceId:string,added:WidgetInstance[],patches:Record<string,Partial<WidgetInstance>>,dashboardLayout:NonNullable<WorkspaceState['workspaces'][number]['dashboardLayout']>){setState(current=>({...current,workspaces:current.workspaces.map(owner=>{if(owner.id!==workspaceId)return owner;const existingIds=new Set(owner.widgets.map(item=>item.id)),merged=owner.widgets.map(item=>patches[item.id]?{...item,...patches[item.id]}:item);return{...owner,dashboardLayout,widgets:[...merged,...added.filter(item=>!existingIds.has(item.id))]}})}))}
  function addDashboardCalendarEvent(){window.dispatchEvent(new Event('still-calendar-add-event'))}
  function askAiToPlanStudy(){setAssistantOpen(true);window.dispatchEvent(new CustomEvent('still-assistant-prompt',{detail:translate(state.locale,'planStudyPrompt').replace('{date}',new Intl.DateTimeFormat('en-CA').format(new Date()))}))}
  function runDashboardStudyAction(action:()=>void){const dashboard=captureState.current.workspaces.find(item=>item.role==='dashboard');if(!dashboard)return;switchWorkspace(dashboard.id);requestAnimationFrame(()=>requestAnimationFrame(()=>window.setTimeout(action,0)))}
  function openTopbarTimer(workspaceId:string,widgetId:string){
    switchWorkspace(workspaceId);
    startWidget(widgetId);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const id=CSS.escape(widgetId);
      const card=document.querySelector<HTMLElement>(`.workspace-surface:not([hidden]) :is([data-widget-id="${id}"],[data-module-id="${id}"])`);
      card?.scrollIntoView({block:'nearest',inline:'nearest'});
      card?.querySelector<HTMLButtonElement>('.widget-clock-control')?.click();
    }));
  }
  function moveWorkspace(direction:WorkspaceDirection){setState(s=>{const workspaces=s.workspaces.filter(item=>item.role!=='dashboard'),current=s.workspaces.find(item=>item.id===s.activeId),active=current?.role==='dashboard'?s.workspaces.find(item=>item.role==='library')?.id??s.activeId:s.activeId;return{...s,activeId:adjacentWorkspaceId(workspaces,active,direction)}});setArrange(false);}
  // Hover reveals the sidebar temporarily; the button pins it open until toggled again.
  const sidebarAutoCollapse=state.sidebarAutoCollapse!==false;
  function changeSidebarAutoCollapse(enabled:boolean){
    if(sidebarCloseTimer.current)clearTimeout(sidebarCloseTimer.current);
    sidebarCloseTimer.current=null;
    setSidebarPinned(!enabled);
    setSidebarHidden(enabled);
    setSidebarPeek(!enabled);
    setState(current=>({...current,sidebarAutoCollapse:enabled}));
  }
  function openSidebarPeek(){if(!sidebarAutoCollapse)return;if(sidebarCloseTimer.current){clearTimeout(sidebarCloseTimer.current);sidebarCloseTimer.current=null}setSidebarHidden(false);if(!sidebarPinned)setSidebarPeek(true)}
  function closeSidebarPeek(){
    if(!sidebarAutoCollapse||sidebarPinned)return;
    if(sidebarCloseTimer.current)clearTimeout(sidebarCloseTimer.current);
    sidebarCloseTimer.current=setTimeout(()=>{
      sidebarCloseTimer.current=null;
      // The navigation surface can slide under a stationary pointer after it leaves the edge.
      if(document.querySelector('#workspace-sidebar:hover,.sidebar-reveal-zone:hover'))return;
      setSidebarPeek(false);
    },260);
  }
  function toggleSidebar(){if(sidebarAutoCollapse)return;const open=!sidebarPinned;if(sidebarCloseTimer.current){clearTimeout(sidebarCloseTimer.current);sidebarCloseTimer.current=null}setSidebarPinned(open);setSidebarHidden(!open);setSidebarPeek(open)}
  function hideSidebar(){setSidebarPinned(false);setSidebarHidden(true);setSidebarPeek(false);setModal(null)}
  function toggleWidgetTray(){setWidgetTrayHidden(value=>!value)}
  function hideWidgetTray(){setWidgetTrayHidden(true);setModal(null)}
  function toggleWidgetOverlap(){
    const current=captureState.current;
    try{
      commitSnapshot({...current,preventWidgetOverlap:!current.preventWidgetOverlap});
      undo.current=current;
    }catch(error){notify(error instanceof Error?error.message:String(error))}
  }
  function boundNewWidget(widget:WidgetInstance,widgets:WidgetInstance[],width?:number){
    const viewport=document.querySelector<HTMLElement>('.workspace-surface:not([hidden]) .canvas-viewport');
    const viewportWidth=viewport?.clientWidth??1000,viewportHeight=viewport?.clientHeight??700;
    const extent=width??canvasExtent(viewportWidth,widgets),height=canvasHeight(viewportHeight,widgets);
    const bounds=captureState.current.preventWidgetOverlap||workspace.extendedCanvas
      ?expandedCanvasDimensions(extent,height,[...widgets,widget]):{width:extent,height};
    return {...widget,placement:constrainPlacement(widget.type,widget.placement,bounds.width,
      {width:widget.appPanelOpen?widget.appMinWidth:undefined,height:widget.appPanelOpen?widget.appMinHeight:undefined},bounds.height)};
  }
  async function transferWidgetSafely(sourceWorkspaceId:string,widgetId:string,destinationId:string,previewPlacement?:WidgetInstance['placement'],previewRestorePlacement?:WidgetInstance['restorePlacement']):Promise<string>{
    const initial=captureState.current,initialSource=initial.workspaces.find(w=>w.id===sourceWorkspaceId),initialWidget=initialSource?.widgets.find(item=>item.id===widgetId),initialDestination=initial.workspaces.find(w=>w.id===destinationId);
    if(sourceWorkspaceId===destinationId)throw new Error('Choose another workspace.');if(!initialSource||!initialDestination||!initialWidget)throw new Error('The widget or destination workspace is no longer available.');
    if(initialWidget.lockPluginEnabled&&initialWidget.locked)throw new Error(translate(initial.locale,'unlockWidgetBeforeMove'));
    const keepNative=appPanel.available&&initialWidget.type==='apps'&&(initialWidget.appPanelOpen===true||initialWidget.appWasCollected===true||!!appAttachments[widgetId]);
    return moveWithRetainedNativePanel(widgetId,keepNative,appPanel,async()=>{
      const current=captureState.current,source=current.workspaces.find(item=>item.id===sourceWorkspaceId),destination=current.workspaces.find(item=>item.id===destinationId),widget=source?.widgets.find(item=>item.id===widgetId);
      if(current.activeId!==sourceWorkspaceId||!source||!destination||!widget)throw new Error('The workspace changed while the app was being hidden. The widget was not moved.');
      if(widget.lockPluginEnabled&&widget.locked)throw new Error(translate(current.locale,'unlockWidgetBeforeMove'));
      const viewport=document.querySelector<HTMLElement>('.workspace-surface:not([hidden]) .canvas-viewport'),viewportWidth=viewport?.clientWidth??1000,viewportHeight=viewport?.clientHeight??700,width=canvasExtent(viewportWidth,destination.widgets),height=canvasHeight(viewportHeight,destination.widgets);
      const sourceForTransfer=previewPlacement?{...source,widgets:source.widgets.map(item=>item.id===widgetId?{...item,placement:previewPlacement,...(previewRestorePlacement?{restorePlacement:previewRestorePlacement}:{})}:item)}:source,transfer=transferWidgetInstance(sourceForTransfer,destination,widgetId,width,height);
      if(!transfer)throw new Error('The widget could not be moved. Its source data was kept.');
      const receipt=`Moved ${widget.title.trim()||translate(current.locale,'widget_'+widget.type)} to “${destination.name}”.`,next={...current,activeId:current.followWidgetToWorkspace?destinationId:current.activeId,workspaces:current.workspaces.map(item=>item.id===sourceWorkspaceId?transfer.source:item.id===destinationId?transfer.destination:item)};
      undo.current=current;setState(next);setArrange(false);return receipt;
    });
  }
  function transferWidget(sourceWorkspaceId:string,widgetId:string,destinationId:string,previewPlacement?:WidgetInstance['placement'],previewRestorePlacement?:WidgetInstance['restorePlacement']){void transferWidgetSafely(sourceWorkspaceId,widgetId,destinationId,previewPlacement,previewRestorePlacement).then(notify).catch(error=>notify(String((error as Error).message??error)))}
  function openAppsTrayDialog(workspaceId:string){setAppTarget({workspaceId});setAppsDialogMode('attach');setModal('appsTray')}
  function stackWidgets(){if(workspace.widgets.some(item=>item.linkedWidgetId&&workspace.widgets.some(peer=>peer.id===item.linkedWidgetId&&peer.linkedWidgetId===item.id))){notify(state.locale==='zh-CN'?'请先解除组件连接，再排列工作区。':'Unlink widgets before arranging the workspace.');return}const viewport=document.querySelector<HTMLElement>('.workspace-surface:not([hidden]) .canvas-viewport'),width=canvasExtent(viewport?.clientWidth??1000,workspace.widgets),height=canvasHeight(viewport?.clientHeight??700,workspace.widgets);undo.current=state;setState(s=>({...s,workspaces:s.workspaces.map(w=>w.id===s.activeId?{...w,widgets:stackWorkspaceWidgets(w.widgets,width,height)}:w)}));notify(translate(captureState.current.locale,'widgetsArrangedIntoStacks'))}
  function addSidebarPlugin(plugin:SidebarPlugin){setState(s=>s.sidebarPlugins.includes(plugin)?s:{...s,sidebarPlugins:[...s.sidebarPlugins,plugin]});setModal(null);notify(translate(captureState.current.locale,'sidebarPluginAdded').replace('{name}',translate(captureState.current.locale,plugin==='stack'?'stack':'layout')))}
  function removeSidebarPlugin(plugin:SidebarPlugin){setState(s=>({...s,sidebarPlugins:s.sidebarPlugins.filter(item=>item!==plugin)}));if(plugin==='layout')setLayoutMode(null)}
  function startWidget(id:string){setStartupDeferred(current=>{if(!current.has(id))return current;const next=new Set(current);next.delete(id);return next})}
  function setRelaunchMode(mode:WidgetRelaunchMode){setState(s=>({...s,widgetRelaunchMode:mode}))}
  function applyRelaunchMode(mode:WidgetRelaunchMode){setState(s=>applyRelaunchModeToAll(s,mode))}
  function setRelaunchPluginStatus(status:WidgetRelaunchPluginStatus){setState(s=>({...s,widgetRelaunchPluginStatus:status}))}
  function setRelaunchColor(color:WidgetTagColor,mode:WidgetRelaunchMode|null){setState(s=>{const colors={...s.widgetRelaunchColors};if(mode)colors[color]=mode;else delete colors[color];return{...s,widgetRelaunchColors:colors}})}
  function setScreenshotColor(color:WidgetTagColor,enabled:boolean){setState(s=>({...s,screenshotPluginColors:enabled?[...new Set([...s.screenshotPluginColors,color])]:s.screenshotPluginColors.filter(item=>item!==color)}))}
  function setScreenshotMode(mode:'global'|'tag-colors'|'off'){setState(s=>({...s,screenshotPluginMode:mode}))}
  function setClockColor(color:WidgetTagColor,enabled:boolean){setState(s=>({...s,clockPluginColors:enabled?[...new Set([...s.clockPluginColors,color])]:s.clockPluginColors.filter(item=>item!==color)}))}
  function setClockMode(mode:ClockPluginMode){setState(s=>({...s,clockPluginMode:mode}))}
  function runShortcut(action:AppShortcutAction){if(modal||quickCaptureOpen||modeEditorOpen)return;switch(action){case'up':case'down':moveWorkspace(action);break;case'overview':window.dispatchEvent(new Event('still:workspace-overview-toggle'));break;case'clickThrough':if(state.enableWholeWindowClickThrough)void toggleClickThrough();break;case'commandPalette':setQuery('');setModal('commands');break;case'undo':if(undo.current){setState(undo.current,false);undo.current=null;notify(translate(captureState.current.locale,'previousLayoutRestored'))}break;default:{const index=Number(action.slice('workspace:'.length))-1;if(index>=0&&!Number.isNaN(index)&&navigationWorkspaces[index])switchWorkspace(navigationWorkspaces[index].id)}}}
  const shortcutContext=useRef({modal,moveWorkspace,runShortcut});shortcutContext.current={modal,moveWorkspace,runShortcut};
  useEffect(()=>{if(!nativeShortcuts.available)return;let disposed=false;let unlisten:(()=>void)|undefined;
    nativeShortcuts.subscribe(direction=>{if(!disposed&&!shortcutContext.current.modal)shortcutContext.current.moveWorkspace(direction)}).then(stop=>{if(disposed)stop();else unlisten=stop}).catch(()=>notify(translate(captureState.current.locale,'workspaceShortcutStartFailed')));
    return()=>{disposed=true;unlisten?.()};
  },[]);
  useEffect(()=>{if(!nativeShortcuts.available)return;let disposed=false,unlisten:(()=>void)|undefined;nativeShortcuts.subscribeActions(action=>{if(!disposed&&!shortcutContext.current.modal)shortcutContext.current.runShortcut(action)}).then(stop=>{if(disposed)stop();else unlisten=stop}).catch(()=>notify(translate(captureState.current.locale,'keyboardShortcutStartFailed')));return()=>{disposed=true;unlisten?.()}},[]);
  useEffect(()=>{if(!nativeShortcuts.available)return;let disposed=false,unlisten:(()=>void)|undefined;nativeShortcuts.subscribeOverviewToggle().then(stop=>{if(disposed)stop();else unlisten=stop}).catch(()=>notify(translate(captureState.current.locale,'workspaceMapShortcutStartFailed')));return()=>{disposed=true;unlisten?.()}},[]);
  useEffect(()=>{if(nativeShortcuts.available)void nativeShortcuts.configure(state.shortcuts,!modal).catch(()=>notify(translate(captureState.current.locale,'workspaceShortcutUpdateFailed')))},[state.shortcuts,modal]);
  async function saveShortcuts(shortcuts:WorkspaceShortcuts){if(nativeShortcuts.available)await nativeShortcuts.configure(shortcuts,false);setState(s=>({...s,shortcuts}));notify(translate(captureState.current.locale,'workspaceShortcutsSaved'))}
  function updateWidget(id:string,patch:Partial<WidgetInstance>){setState(s=>({...s,workspaces:s.workspaces.map(w=>w.widgets.some(i=>i.id===id)?{...w,widgets:w.widgets.map(i=>i.id===id?{...i,...patch}:i)}:w)}))}
  function commitSnapshot(next:WorkspaceState,preserveNotes=true,useTypeDefaults=true):string{
    const previous=captureState.current;
    const updated=reconcileWidgetOverlap(previous,useTypeDefaults?applyDefaultsToNewWidgets(previous,next):next);
    const snapshot=preserveNotes?retainNoteHistory(previous,updated):updated;
    latestState.current=snapshot;
    if(!persistNow.current()){latestState.current=previous;throw new Error('Could not save this change on this device.')}
    captureState.current=snapshot;setWorkspaceState(snapshot);
    return 'Saved on this device.';
  }
  function openNoteFromHistory(entry:NoteHistoryEntry, requestingWidgetId:string){
    const current=captureState.current;
    const targetWorkspace=current.workspaces.find(workspace=>workspace.widgets.some(widget=>widget.id===requestingWidgetId));
    const target=targetWorkspace?.widgets.find(widget=>widget.id===requestingWidgetId);
    if(!targetWorkspace||!target||target.type!=='notes')throw new Error('The Notes widget is no longer available.');
    const existing=target.noteDocuments.find(note=>note.id===entry.document.id);
    if(!existing&&target.noteDocuments.length>=NOTE_DOCUMENT_LIMIT)throw new Error('Close an open note before opening another.');
    if(!existing&&target.noteDocuments.reduce((total,note)=>total+note.text.length,0)+entry.document.text.length>NOTE_DOCUMENT_TOTAL_LIMIT)throw new Error('This Notes widget is at its text storage limit.');
    // File access belongs to the original widget. Archived notes open from their saved text.
    const document=existing??{...entry.document,sourcePath:undefined,historyCreated:true};
    const opened={...target,noteDocuments:existing?target.noteDocuments:[...target.noteDocuments,document],
      activeNoteDocumentId:document.id,title:document.title,text:document.text,
      minimized:false,placement:target.restorePlacement??target.placement,restorePlacement:null};
    const noteHistory=existing?current.noteHistory:[
      ...(current.noteHistory??[]).filter(item=>
        item.widgetId ? noteHistoryKey(item)!==noteHistoryKey({...entry,widgetId:target.id}) : noteHistoryKey(item)!==noteHistoryKey(entry)),

      {...entry,document,widgetId:target.id,workspaceId:targetWorkspace.id,workspaceName:targetWorkspace.name}
    ];
    commitSnapshot({...current,noteHistory,workspaces:current.workspaces.map(workspace=>
      workspace.id===targetWorkspace.id?{...workspace,widgets:[...workspace.widgets.filter(widget=>widget.id!==target.id),opened]}:workspace)},false);
    startWidget(target.id);
    window.dispatchEvent(new CustomEvent('still-notes-show-document',{detail:target.id}));
  }
  function createSharedNote(entry:NoteHistoryEntry){
    const current=captureState.current;
    commitSnapshot({...current,noteHistory:[...(current.noteHistory??[]),entry]},false);
  }
  function updateSharedNote(identity:NoteHistoryIdentity,patch:Partial<Pick<NoteDocument,'title'|'text'>>){
    setWorkspaceState(current=>editSavedNote(current,identity,note=>({...note,...patch})));
  }
  function deleteSharedNote(identity:NoteHistoryIdentity){
    const current=captureState.current;
    commitSnapshot(editSavedNote(current,identity,()=>null),false);
    if(undo.current)undo.current=editSavedNote(undo.current,identity,()=>null);
  }
  async function deleteWorkbenchNote(identity:NoteHistoryIdentity,expectedRevision:string){
    const current=captureState.current,matches=allSavedNotes(current).filter(entry=>entry.document.id===identity.documentId&&(!identity.workspaceId||entry.workspaceId===identity.workspaceId)&&(!identity.widgetId||entry.widgetId===identity.widgetId));
    if(matches.length!==1||await noteRevision(matches[0].document)!==expectedRevision)throw new Error('The saved note changed before deletion. Run note.find again.');
    const exact=noteHistoryIdentity(matches[0]);
    const latest=captureState.current,currentMatches=allSavedNotes(latest).filter(entry=>entry.document.id===exact.documentId&&entry.workspaceId===exact.workspaceId&&entry.widgetId===exact.widgetId);
    if(currentMatches.length!==1||await noteRevision(currentMatches[0].document)!==expectedRevision)throw new Error('The saved note changed before deletion. Run note.find again.');
    commitSnapshot(editSavedNote(latest,exact,()=>null),false);
    if(undo.current)undo.current=editSavedNote(undo.current,exact,()=>null);
  }
  function commitGlobalLayouts(globalLayouts:GlobalWorkspaceLayout[],messageText:string):string{const next={...captureState.current,globalLayouts};commitSnapshot(next);return messageText}
  function captureDashboardLayout(source:WorkspaceState['workspaces'][number]):Parameters<typeof createGlobalWorkspaceLayout>[3]{const available=new Set(source.widgets.map(widget=>widget.id)),order=(source.dashboardLayout?.order??source.widgets.filter(widget=>['calendar','focus','timetable','files'].includes(widget.type)).map(widget=>widget.id)).filter(id=>available.has(id)),placements={...(source.dashboardLayout?.placements??{})},grid=state.activeId===source.id?document.querySelector<HTMLElement>('.workspace-surface:not([hidden]) .dashboard-grid'):null,gridRect=grid?.getBoundingClientRect();for(const [index,id] of order.entries()){const widget=source.widgets.find(item=>item.id===id),element=grid?.querySelector<HTMLElement>(`[data-module-id="${id}"]`),rect=element?.getBoundingClientRect(),savedSize=source.dashboardLayout?.sizes[id];if(rect&&gridRect&&rect.width>0&&rect.height>0)placements[id]={x:Math.max(0,Math.round(rect.left-gridRect.left)),y:Math.max(0,Math.round(rect.top-gridRect.top)),width:savedSize?.width??Math.round(rect.width),height:savedSize?.height??Math.round(rect.height)};else if(!placements[id]&&widget){const width=savedSize?.width??widget.placement.width,height=savedSize?.height??widget.placement.height;placements[id]={x:(index%2)*(width+24),y:Math.floor(index/2)*(height+24),width,height}}}const dashboardLayout={order,sizes:{...(source.dashboardLayout?.sizes??{})},placements};return{widgetIds:order,widgets:source.widgets,dashboardLayout,placements}}
  function saveGlobalLayout(name:string,sourceWorkspaceId:string,capture?:Parameters<typeof createGlobalWorkspaceLayout>[3]):string{const current=captureState.current,source=current.workspaces.find(item=>item.id===sourceWorkspaceId);if(!source)throw new Error('Choose an available workspace to save.');if(source.role==='library')throw new Error('Library is an aggregate view, so it cannot be saved as a workspace layout.');if(current.globalLayouts.length>=MAX_GLOBAL_LAYOUTS)throw new Error('The maximum of 24 global layouts has been reached.');const resolvedCapture=capture??(source.role==='dashboard'?captureDashboardLayout(source):undefined),template=createGlobalWorkspaceLayout(name,source,current,resolvedCapture);if(current.globalLayouts.some(item=>item.name.toLocaleLowerCase()===template.name.toLocaleLowerCase()))throw new Error('A layout already uses that name.');return commitGlobalLayouts([...current.globalLayouts,template],`Saved “${template.name}”.`)}
  function renameGlobalLayout(id:string,name:string):string{const cleaned=name.trim().replace(/\s+/g,' ').slice(0,60),current=captureState.current;if(!current.globalLayouts.some(item=>item.id===id))throw new Error('The selected layout is no longer available.');if(!cleaned)throw new Error('Enter a layout name.');if(current.globalLayouts.some(item=>item.id!==id&&item.name.toLocaleLowerCase()===cleaned.toLocaleLowerCase()))throw new Error('A layout already uses that name.');return commitGlobalLayouts(current.globalLayouts.map(item=>item.id===id?{...item,name:cleaned}:item),`Renamed layout to “${cleaned}”.`)}
  function duplicateGlobalLayout(id:string):string{const current=captureState.current,source=current.globalLayouts.find(item=>item.id===id);if(!source)throw new Error('The selected layout is no longer available.');if(current.globalLayouts.length>=MAX_GLOBAL_LAYOUTS)throw new Error('The maximum of 24 global layouts has been reached.');let name=`${source.name} copy`.slice(0,60),suffix=2;while(current.globalLayouts.some(item=>item.name.toLocaleLowerCase()===name.toLocaleLowerCase())){const tail=` copy ${suffix++}`;name=source.name.slice(0,60-tail.length)+tail}const duplicate={...structuredClone(source),id:crypto.randomUUID(),name,createdAt:Date.now()};return commitGlobalLayouts([...current.globalLayouts,duplicate],`Duplicated “${source.name}”.`)}
  function deleteGlobalLayout(id:string):string{const current=captureState.current,removed=current.globalLayouts.find(item=>item.id===id);if(!removed)throw new Error('The selected layout is no longer available.');return commitGlobalLayouts(current.globalLayouts.filter(item=>item.id!==id),`Deleted “${removed.name}”.`)}
  async function applyGlobalLayout(id:string,targetId:string,mode:'append'|'replace',options:{activate?:boolean}={}):Promise<string>{
    const initial=captureState.current,template=initial.globalLayouts.find(item=>item.id===id),target=initial.workspaces.find(item=>item.id===targetId);if(!template||!target)throw new Error('Choose an available layout and workspace.');if(target.role==='library')throw new Error('Library is an aggregate view, so a workspace layout cannot be applied to it.');
    const replacedAppIds=mode==='replace'?target.widgets.filter(widget=>widget.type==='apps'&&widget.appPanelOpen).map(widget=>widget.id):[],releasedIds:string[]=[];
    try{
      if(appPanel.available)for(const widgetId of replacedAppIds){const result=await appPanel.release(widgetId,initial.closeAppOnWidgetClose);if(result.managedWindow||result.closeRequested)releasedIds.push(widgetId);if(initial.closeAppOnWidgetClose&&result.managedWindow&&!result.closeRequested)throw new Error('The native app window did not accept its normal close request.');}
      const latest=captureState.current,plan=planGlobalLayoutApply(initial,latest,id,targetId,mode,releasedIds,options.activate!==false);
      const previousUndo=undo.current,previousLayoutUndo=globalLayoutUndo.current;
      undo.current=plan.before;globalLayoutUndo.current=createGlobalLayoutUndoRecord(plan.before,targetId,plan.applied,plan.template,plan.next.activeId);
      try{commitSnapshot(plan.next,true,false)}catch(error){undo.current=previousUndo;globalLayoutUndo.current=previousLayoutUndo;throw error}
      if(releasedIds.length)clearReleasedAppAttachments(releasedIds);
      if(plan.shouldActivate){setSidebarHidden(false);setArrange(false)}
      return `${options.activate===false?'Prepared':'Applied'} “${plan.template.name}” to ${plan.target.name}.`;
    }catch(error){
      if(releasedIds.length){clearReleasedAppAttachments(releasedIds);const latest=captureState.current,normalized=markReleasedAppPanels(latest,releasedIds);try{commitSnapshot(normalized)}catch{/* Keep in-memory released state; persistence failure is reported below. */}
        const cause=error instanceof Error?error.message:String(error);throw new Error(`The layout was not applied: ${cause} Widget data and concurrent edits were preserved. A normal close request may already have been sent; Undo will not reopen those app windows.`)}
      throw error instanceof Error?error:new Error(String(error));
    }
  }
  function undoGlobalLayout():string{const record=globalLayoutUndo.current;if(!record)throw new Error('There is no applied layout to undo.');const restored=undoGlobalLayoutTarget(captureState.current,record);if(restored.reason)throw new Error(restored.reason);commitSnapshot(restored.state,true,false);globalLayoutUndo.current=null;return 'Undid the last global layout change for its target workspace.'}
  function ensureLibraryInbox():string|null{const current=captureState.current,owner=current.workspaces.find(w=>w.role==='library');if(!owner)return null;const existing=owner.widgets.find(widget=>widget.type==='files'&&widget.folderKey==='still-downloads-inbox');if(existing)return existing.id;const widget=createWidget('files');widget.title='Downloads Inbox';widget.folderName='formā Downloads';widget.folderKey='still-downloads-inbox';setState(value=>({...value,workspaces:value.workspaces.map(item=>item.id===owner.id?{...item,widgets:[...item.widgets,widget]}:item)}));return widget.id}
  function addLibraryFolder():string|null{const current=captureState.current,owner=current.workspaces.find(w=>w.role==='library');if(!owner)return null;const folders=owner.widgets.filter(widget=>widget.type==='files'&&!widget.fileKey);if(folders.length>=MAX_LIBRARY_FOLDERS){notify(translate(current.locale,'libraryFolderLimit').replace('{count}',String(MAX_LIBRARY_FOLDERS)));return null}const widget=createWidget('files');widget.instanceNumber=nextInstanceNumber('files',owner.widgets);undo.current=current;setState(value=>({...value,workspaces:value.workspaces.map(item=>item.id===owner.id?{...item,widgets:[...item.widgets,widget]}:item)}));return widget.id}
  function performRemoval(target:NonNullable<typeof pendingRemoval>){
    const current=captureState.current,owner=current.workspaces.find(w=>w.id===target.workspaceId);
    if(!owner)return;
    const targetIsLocked=target.kind==='widget'?owner.widgets.some(widget=>widget.id===target.id&&widget.lockPluginEnabled&&widget.locked):owner.groups.find(group=>group.id===target.id)?.widgets.some(entry=>entry.kind==='collected'&&entry.instance?.lockPluginEnabled&&entry.instance.locked)??false;
    if(targetIsLocked){notify(translate(captureState.current.locale,'unlockWidgetBeforeRemove'));return}
    if(!target.preserveUndo)undo.current=current;
    const group=target.kind==='group'?owner.groups.find(item=>item.id===target.id):undefined;
    const removedWidget=target.kind==='widget'?owner.widgets.find(item=>item.id===target.id):undefined;
    setState(s=>target.kind==='widget'?deleteCanvasWidget(s,target.workspaceId,target.id):({...s,workspaces:s.workspaces.map(w=>w.id===target.workspaceId?deleteSavedGroup(w,target.id):w)}));
    if(removedWidget?.type==='apps'){pendingAppWidgets.current.delete(removedWidget.id);if(appPanel.available)void appPanel.release(removedWidget.id,current.closeAppOnWidgetClose).catch(error=>notify('Widget removed, but its app could not be closed or released: '+String(error)))}
    if(group)for(const entry of group.widgets)if(entry.kind==='collected'){
      const release=entry.type==='apps'&&appPanel.available?appPanel.release(entry.id,current.closeAppOnWidgetClose):undefined;
      if(release)void release.catch(error=>notify('Group deleted, but '+entry.name+' could not be released from its native panel: '+String(error)));
    }
    setPendingRemoval(null);setModal(null);notify((target.kind==='group'?'Group and its contents deleted. ':'Widget removed. ')+shortcutLabel(state.shortcuts.undo)+' restores the previous layout.');
  }
  function removeWidget(id:string,preserveUndo=false){
    const current=captureState.current,owner=current.workspaces.find(w=>w.widgets.some(widget=>widget.id===id)),widget=owner?.widgets.find(w=>w.id===id);if(!owner||!widget)return;
    if(owner.role==='dashboard'){notify(translate(captureState.current.locale,'dashboardModulesFixed'));return}
    const target={workspaceId:owner.id,id,kind:'widget' as const,preserveUndo,name:widget.title||'Group'};
    performRemoval(target);
  }
  function addWidget(type:WidgetType,at?:{x:number;y:number},width?:number){const role=captureState.current.workspaces.find(w=>w.id===captureState.current.activeId)?.role;if(role==='dashboard'||role==='library'){notify(translate(captureState.current.locale,role==='dashboard'?'dashboardAddFixed':'libraryModulesFixed'));setModal(null);return}const viewportWidth=width??document.querySelector<HTMLElement>('.workspace-surface:not([hidden]) .canvas-viewport')?.clientWidth??1000;undo.current=state;setState(s=>({...s,workspaces:s.workspaces.map(w=>{if(w.id!==s.activeId)return w;const widget=createWidget(type);widget.instanceNumber=nextInstanceNumber(type,w.widgets);widget.placement=at?placement(type,{...widget.placement,...at}):nextPlacement(type,w.widgets,width??canvasExtent(viewportWidth,w.widgets));const bounded=boundNewWidget(widget,w.widgets,width);if(type==='group'){const id=crypto.randomUUID();bounded.groupId=id;return{...w,groups:[...w.groups,{id,name:'',shortcuts:[],widgets:[],expanded:false}],widgets:[...w.widgets,bounded]}}return {...w,widgets:[...w.widgets,bounded]}})}));setModal(null);notify(widgetRegistry[type].name+' added')}
  function changeGroup(workspaceId:string,id:string,patch:Partial<Omit<SavedGroup,'id'>>){setState(s=>({...s,workspaces:s.workspaces.map(w=>w.id===workspaceId?(patch.name!==undefined?saveGroupName(w,id,patch.name):updateSavedGroup(w,id,patch)):w)}))}
  async function saveWidgetInGroup(workspaceId:string,widget:WidgetInstance,groupId?:string,preserveUndo=false):Promise<{ok:boolean;message:string}>{
    const initial=captureState.current,initialWorkspace=initial.workspaces.find(w=>w.id===workspaceId);
    if(!initialWorkspace){const message=translate(captureState.current.locale,'workspaceUnavailable');notify(message);return{ok:false,message}}
    try{collectWidgetIntoGroup(initialWorkspace,widget.id,groupId,widget.placement)}catch(error){const message=String((error as Error).message??error);notify(message);return{ok:false,message}}
    const peer=initialWorkspace.widgets.find(item=>item.id===widget.linkedWidgetId&&item.linkedWidgetId===widget.id),candidates=peer?[widget,peer]:[widget],suspendedIds:string[]=[];
    const rollback=()=>{for(const id of suspendedIds)if(appPanel.consumeCollectionRetention(id))void appPanel.cancelCollection(id).catch(reason=>notify(String(reason)))};
    try{
      for(const widget of candidates)if(widget.type==='apps'&&appPanel.available){const suspended=await appPanel.suspendForCollection(widget.id);if(widget.appPanelOpen&&!suspended)throw new Error('The attached app window could not be verified and hidden. It is still on the workspace. Try the drop again.');if(suspended)suspendedIds.push(widget.id)}
    }catch(error){rollback();const message='The native app could not be safely collected: '+String((error as Error).message??error);notify(message);return{ok:false,message}}
    const before=captureState.current,workspace=before.workspaces.find(w=>w.id===workspaceId);
    if(!workspace){rollback();const message=translate(captureState.current.locale,'collectWorkspaceChanged');notify(message);return{ok:false,message}}
    let collected:typeof workspace;
    try{const currentSource=workspace.widgets.find(item=>item.id===widget.id),currentPeer=currentSource?.linkedWidgetId?workspace.widgets.find(item=>item.id===currentSource.linkedWidgetId&&item.linkedWidgetId===currentSource.id):undefined;if((currentPeer?.id??null)!==(peer?.id??null))throw new Error('The widget connection changed. Try collecting again.');collected=collectWidgetIntoGroup(workspace,widget.id,groupId,widget.placement)}catch(error){rollback();const message=String((error as Error).message??error);notify(message);return{ok:false,message}}
    if(!preserveUndo)undo.current=before;setState(s=>({...s,workspaces:s.workspaces.map(w=>w.id===workspaceId?collected:w)}));const message=groupId?'Widget moved into the group.':'New group created and widget moved into it.';notify(message);return{ok:true,message}
  }
  function editGroup(id:string,mode:GroupEditMode){setEditingGroup(id);setGroupMode(mode);setModal('group')}
  function showGroup(workspaceId:string,id:string,at?:{x:number;y:number},width?:number){undo.current=state;setState(s=>({...s,workspaces:s.workspaces.map(w=>{if(w.id!==workspaceId)return w;const opened=openSavedGroup(w,id,at,width),last=opened.widgets.at(-1);return last?{...opened,widgets:[...opened.widgets.slice(0,-1),boundNewWidget(last,opened.widgets.slice(0,-1),width)]}:opened})}));notify(translate(captureState.current.locale,'groupWidgetAdded'))}
  function removeGroup(workspaceId:string,id:string){const group=captureState.current.workspaces.find(w=>w.id===workspaceId)?.groups.find(g=>g.id===id);if(!group)return;const target={workspaceId,id,kind:'group' as const,preserveUndo:false,name:group.name||'Group'};if(!savedGroupHasContents(group)){performRemoval(target);return}setPendingRemoval(target);setModal('delete')}
  function restoreCollectedGroupEntry(workspaceId:string,entryId:string,width?:number):{ok:boolean;message:string}{const before=captureState.current,workspace=before.workspaces.find(w=>w.id===workspaceId);if(!workspace){const message=translate(captureState.current.locale,'workspaceUnavailable');notify(message);return{ok:false,message}}const entry=workspace.groups.flatMap(group=>group.widgets).find(item=>item.id===entryId&&item.kind==='collected');if(!entry){const message='This collected widget is no longer available.';notify(message);return{ok:false,message}}const viewport=document.querySelector<HTMLElement>('.workspace-surface:not([hidden]) .canvas-viewport'),canvasWidth=width??canvasExtent(viewport?.clientWidth??1000,workspace.widgets),canvasHeightValue=canvasHeight(viewport?.clientHeight??700,workspace.widgets);try{const restored=restoreCollectedWidget(workspace,entryId,canvasWidth,canvasHeightValue);undo.current=before;setState(s=>({...s,workspaces:s.workspaces.map(w=>w.id===workspaceId?restored:w)}));const message=entry.name+' restored to the workspace.';notify(message);return{ok:true,message}}catch(error){const message=String((error as Error).message??error);notify(message);return{ok:false,message}}}
  function openGroupWidget(workspaceId:string,entry:GroupWidgetEntry,at?:{x:number;y:number},width?:number){const before=captureState.current,workspace=before.workspaces.find(w=>w.id===workspaceId);if(!workspace){notify(translate(captureState.current.locale,'workspaceUnavailable'));return}if(entry.kind!=='collected'&&entry.type==='apps'&&entry.appSourceId){void openPreset(workspaceId,{id:entry.id,type:'apps',name:entry.name,appName:entry.name,appSourceId:entry.appSourceId,iconData:entry.iconData},at,width);return}if(entry.kind==='collected'){restoreCollectedGroupEntry(workspaceId,entry.id,width);return}undo.current=before;setState(s=>({...s,workspaces:s.workspaces.map(w=>{if(w.id!==workspaceId)return w;const created=createWidgetFromGroupEntry(entry,w.widgets,at,width);return{...w,widgets:[...w.widgets,boundNewWidget(created,w.widgets,width)]}})}));notify(entry.name+' added as a new widget.')}
  function editPreset(type:PresetType,preset?:WidgetPreset){setPresetDraft({type,preset});setModal('preset')}
  function savePresets(items:WidgetPreset[],preserveUndo=false){
    const checked=items.map(widgetPreset);if(!checked.length)return;if(!preserveUndo)undo.current=state;
    setState(s=>{return{...s,presets:upsertSavedPresets(s.presets,checked)}});
    notify(checked.length===1?checked[0].name+' saved in the tray.':checked.length+' shortcuts saved in the tray.');
  }
  function savePreset(preset:WidgetPreset){savePresets([preset]);setModal(null)}
  function removePreset(id:string){if(!state.presets.some(p=>p.id===id))return;undo.current=state;setState(s=>({...s,presets:removeSavedPreset(s.presets,id)}));notify('Saved button removed. Open widgets are kept. '+shortcutLabel(state.shortcuts.undo)+' restores it.')}
  function startPresetRename(id:string){const preset=state.presets.find(item=>item.id===id);if(!preset)return;setSavedRename({kind:'preset',id,name:preset.name});setFormError('');setModal('renameSaved')}
  function startGroupRename(workspaceId:string,id:string){const group=state.workspaces.find(item=>item.id===workspaceId)?.groups.find(item=>item.id===id);if(!group)return;setSavedRename({kind:'group',id,workspaceId,name:group.name||'Group'});setFormError('');setModal('renameSaved')}
  function cancelSavedRename(){setSavedRename(null);setFormError('');setModal(null)}
  function saveSavedRename(){if(!savedRename)return;try{const nextName=savedRename.name.trim();if(!nextName)throw new Error('Enter a name.');if(savedRename.kind==='preset'){renameSavedPreset(state.presets,savedRename.id,nextName);undo.current=state;setState(s=>({...s,presets:renameSavedPreset(s.presets,savedRename.id,nextName)}))}else{const owner=state.workspaces.find(w=>w.id===savedRename.workspaceId);if(!owner)throw new Error('This workspace is no longer available.');const renamed=saveGroupName(owner,savedRename.id,nextName);undo.current=state;setState(s=>({...s,workspaces:s.workspaces.map(w=>w.id===owner.id?renamed:w)}))}setSavedRename(null);setFormError('');setModal(null);notify(translate(captureState.current.locale,'savedShortcutNameUpdated'))}catch(error){setFormError(String((error as Error).message??error))}}
  async function openPreset(workspaceId:string,preset:WidgetPreset,at?:{x:number;y:number},width?:number){
    const before=captureState.current,owner=before.workspaces.find(w=>w.id===workspaceId);if(!owner){notify(translate(captureState.current.locale,'workspaceUnavailable'));return}
    const appInUse=savedAppInUse(before,preset);if(appInUse&&!(preset.type==='apps'&&supportsNewAppWindow(preset.appName))){notify(translate(captureState.current.locale,'appAlreadyOpenInStill'));return}
    if(preset.type==='apps'&&appPanel.available){try{const window=await appPanel.prepareLaunch(preset.appSourceId,!appInUse);const widget=boundNewWidget(managedAppWidget({sourceId:preset.appSourceId,name:preset.appName},preset.name,owner.widgets,at,width,true,checkedAppIconData(preset.iconData)),owner.widgets,width);pendingAppWidgets.current.set(widget.id,{workspaceId,previous:null,name:preset.name});undo.current=before;setAppAttachments(current=>({...current,[widget.id]:{hwnd:window.hwnd,pid:window.pid}}));setState(current=>({...current,workspaces:current.workspaces.map(w=>w.id===workspaceId?{...w,widgets:[...w.widgets,widget]}:w)}));notify(preset.name+' opened in a formā widget.');}catch(error){notify(String(error))}return}
    const app=preset.type==='apps'&&appPanel.available,created=preset.type==='apps'&&appPanel.available?managedAppWidget({sourceId:preset.appSourceId,name:preset.appName},preset.name,owner.widgets,at,width,true,checkedAppIconData(preset.iconData)):createWidgetFromPreset(preset,owner.widgets,at,width),widget=boundNewWidget(created,owner.widgets,width);
    if(app)pendingAppWidgets.current.set(widget.id,{workspaceId,previous:null,name:preset.name});
    undo.current=before;setState(current=>({...current,workspaces:current.workspaces.map(w=>w.id===workspaceId?{...w,widgets:[...w.widgets,widget]}:w)}));notify(preset.name+' added as a new widget.')
  }
  function pickApp(workspaceId:string,widgetId?:string,at?:{x:number;y:number},width?:number){setAppTarget({workspaceId,widgetId,at,width});setModal('apps')}
  function addManagedApp(source:DroppedResource,name:string,save:boolean,window?:AppWindowChoice,icon?:number[]|string,prepared?:AppAttachment){
    const target=appTarget,owner=state.workspaces.find(w=>w.id===target?.workspaceId);if(!target||!owner)throw new Error('Choose a workspace first.');
    const existing=target.widgetId?owner.widgets.find(w=>w.id===target.widgetId&&w.type==='apps'):undefined;
    if(target.widgetId&&!existing)throw new Error('This widget was removed. Open the Apps picker again.');
    const created=managedAppWidget(source,name,owner.widgets,target.at,target.width,true,window?.icon??icon);
     const widget=existing?{...existing,title:created.title,appName:created.appName,appKey:created.appKey,appIconData:created.appIconData,appPanelOpen:true,appReuseExisting:true,appMinWidth:undefined,appMinHeight:undefined,placement:{...existing.placement,width:Math.max(existing.placement.width,created.placement.width),height:Math.max(existing.placement.height,created.placement.height)}}:created;
     const preset=save?presetFromWidget(widget):null;pendingAppWidgets.current.set(widget.id,{workspaceId:owner.id,previous:existing??null,name:widget.title||widget.appName||'App'});undo.current=state;
    const attachment=window?{hwnd:window.hwnd,pid:window.pid}:prepared;if(attachment)setAppAttachments(current=>({...current,[widget.id]:attachment}));
     setState(s=>({...s,presets:preset?upsertSavedPresets(s.presets,[preset]):s.presets,workspaces:s.workspaces.map(w=>w.id!==owner.id?w:{...w,widgets:existing?w.widgets.map(i=>i.id===widget.id?boundNewWidget(widget,w.widgets,target.width):i):[...w.widgets,boundNewWidget(widget,w.widgets,target.width)]})}));
    setModal(null);setAppTarget(null);notify(widget.title+(window?' is attaching.':' is opening in its panel.')+(save?' Saved in Apps.':''));
  }
  async function prepareInstalledAppWidget(workspaceId:string,app:import('./domain/appPicker.ts').InstalledAppChoice,source:DroppedResource,assistantWorkspaceId?:string){
    const before=captureState.current;
    if(!before.workspaces.some(item=>item.id===workspaceId))throw new Error(translate(before.locale,'workspaceUnavailable'));
    if(!source.sourceId)throw new Error(translate(before.locale,'selectAppAgainBeforeOpen'));
    if(assistantWorkspaceId&&before.activeId!==assistantWorkspaceId)throw new Error(translate(before.locale,'activeWorkspaceChanged'));
    const inUse=savedAppInUse(before,{id:'candidate',type:'apps',name:app.name,appName:app.name,appSourceId:source.sourceId});
    if(inUse&&!supportsNewAppWindow(app.name))throw new Error(translate(before.locale,'appAlreadyOpenInStill'));
    const window=await appPanel.prepareLaunch(source.sourceId,!inUse);
    const current=captureState.current,owner=current.workspaces.find(item=>item.id===workspaceId);
    if(!owner)throw new Error(translate(current.locale,'workspaceUnavailable'));
    if(assistantWorkspaceId&&current.activeId!==assistantWorkspaceId)throw new Error(translate(current.locale,'activeWorkspaceChanged'));
    const viewport=current.activeId===owner.id?document.querySelector<HTMLElement>('.workspace-surface:not([hidden]) .canvas-viewport'):null;
    // Keep room for Chrome's native minimum width while the AI sidebar is open.
    const at=assistantWorkspaceId?{x:viewport?.scrollLeft??0,y:(viewport?.scrollTop??0)+20}:undefined;
    const widget=boundNewWidget(managedAppWidget(source,app.name,owner.widgets,at,undefined,true,app.iconData??app.icon),owner.widgets);
    const successMessage=current.locale==='zh-CN'?`${app.name} 已嵌入「${owner.name}」。`:`Embedded ${app.name} in “${owner.name}”.`;
    pendingAppWidgets.current.set(widget.id,{workspaceId,previous:null,name:app.name,...(assistantWorkspaceId?{successMessage}:{})});
    undo.current=current;
    setAppAttachments(value=>({...value,[widget.id]:{hwnd:window.hwnd,pid:window.pid}}));
    setState(value=>({...value,workspaces:value.workspaces.map(item=>item.id===workspaceId?{...item,widgets:[...item.widgets,widget]}:item)}));
    return owner;
  }
  async function launchInstalledApp(workspaceId:string,app:import('./domain/appPicker.ts').InstalledAppChoice,source:DroppedResource){
    try{await prepareInstalledAppWidget(workspaceId,app,source);notify(app.name+' is opening in its panel.')}
    catch(error){notify(error instanceof Error?error.message:String(error))}
  }
  async function embedAssistantChrome(requesterId:string,app:import('./domain/appPicker.ts').InstalledAppChoice,source:DroppedResource){
    const current=captureState.current;
    const canvases=current.workspaces.filter(item=>item.role!=='dashboard'&&item.role!=='library');
    let lastId:string|null=null;
    try{lastId=localStorage.getItem('still-last-workspace-v1')}catch{}
    const target=canvases.find(item=>item.id===requesterId)??canvases.find(item=>item.id===lastId)??canvases[0];
    if(!target)throw new Error(current.locale==='zh-CN'?'请先创建一个工作区来嵌入应用。':'Create a regular workspace to embed an app.');
    const owner=await prepareInstalledAppWidget(target.id,app,source,requesterId);
    if(owner.id!==requesterId)switchWorkspace(owner.id);
    return current.locale==='zh-CN'?`正在「${owner.name}」中嵌入 ${app.name}。`:`Opening ${app.name} in a formā widget in “${owner.name}”.`;
  }
  function finishAppAttachment(id:string,attachment:AppAttachment){if(attachment.capture)captureInFlight.current.delete(`${attachment.hwnd}:${attachment.pid}`);setAppAttachments(current=>{if(current[id]?.hwnd!==attachment.hwnd||current[id]?.pid!==attachment.pid)return current;const next={...current};delete next[id];return next})}
  useEffect(()=>{if(!appCapture.available)return;let disposed=false,unlisten:(()=>void)|undefined;
    const onCapture=async(result:import('./platform/appCapture.ts').AppCaptureResult)=>{
      if(disposed)return;
      if(result.kind==='failure'){notify(`Capture ${result.stage} failed: ${result.message}`);return}
      const key=`${result.hwnd}:${result.pid}`;if(captureInFlight.current.has(key))return;
      captureInFlight.current.add(key);
      const snapshot=captureState.current,owner=snapshot.workspaces.find(item=>item.id===snapshot.activeId);
      if(!owner){captureInFlight.current.delete(key);notify(translate(captureState.current.locale,'appAttachWorkspaceUnavailable'));return}
       try{
        const icon=await appPanel.icon({hwnd:result.hwnd,pid:result.pid}).catch(()=>undefined);
        const title=result.title.trim().slice(0,60)||'Attached app';
         if(disposed){captureInFlight.current.delete(key);return}
         const widget=boundNewWidget(managedAppWidget({sourceId:null,name:title},title,owner.widgets,undefined,undefined,false,icon),owner.widgets);
          pendingAppWidgets.current.set(widget.id,{workspaceId:owner.id,previous:null,name:title});
        undo.current=snapshot;
         setState(current=>({...current,workspaces:current.workspaces.map(item=>item.id===owner.id?{...item,widgets:[...item.widgets,widget]}:item)}));
        setAppAttachments(current=>({...current,[widget.id]:{hwnd:result.hwnd,pid:result.pid,capture:true}}));
         notify(title+' attached. Save it to the Apps tray from its widget when needed.');
       }catch(error){captureInFlight.current.delete(key);notify('Capture widget could not be created: '+String(error))}
    };
    void appCapture.subscribe(onCapture).then(stop=>{if(disposed){stop();return}unlisten=stop;return appCapture.enable()}).catch(error=>notify('Global capture could not start: '+String(error)));
    return()=>{disposed=true;unlisten?.()};
  },[]);
  function saveAppWidget(id:string){const widget=state.workspaces.flatMap(w=>w.widgets).find(w=>w.id===id);if(!widget)return;try{savePresets([presetFromWidget({...widget,title:widget.title.trim()||widget.appName||'App'})])}catch(reason){notify(String(reason))}}
  function openDropped(workspaceId:string,items:WidgetPreset[],at:{x:number;y:number},width:number){
    const checked=items.map(widgetPreset);if(!checked.length)return;undo.current=state;
    setState(s=>({...s,workspaces:s.workspaces.map(w=>{if(w.id!==workspaceId)return w;const widgets=[...w.widgets];for(const [index,preset] of checked.entries()){const created=createWidgetFromPreset(preset,widgets,{x:at.x+index*24,y:at.y+index*24},width);widgets.push(boundNewWidget(created,widgets,width))}return{...w,widgets}})}));
    notify(checked.length===1?checked[0].name+' added as a new widget.':checked.length+' widgets added. Drag them onto their tray buttons to save shortcuts.');
  }
  function openGroupResource(_workspaceId:string,link:WebShortcut,_at?:{x:number;y:number}){void openExternalUrl(link.url).then(()=>notify(translate(captureState.current.locale,'externalLinkOpened').replace('{name}',link.name))).catch(error=>notify(translate(captureState.current.locale,'externalLinkOpenFailed').replace('{name}',link.name).replace('{detail}',String(error))))}

  function bringToFront(id:string){setState(s=>({...s,workspaces:s.workspaces.map(w=>w.id===s.activeId?{...w,widgets:[...w.widgets.filter(i=>i.id!==id),...w.widgets.filter(i=>i.id===id)]}:w)}))}
  function startCreate(){setName('');setChosen(['desmos','notes']);setFormError('');setModal('create')}
  function quickCaptureNote(){setQuickCaptureOpen(true)}
  function selectStudyMode(modeId:string){
    const current=captureState.current,owner=current.workspaces.find(item=>item.id===current.activeId),profile=(current.studyModes??DEFAULT_STUDY_MODES).find(mode=>mode.id===modeId);
    if(!owner||!profile)throw new Error('Choose an existing AI mode.');
    const next=owner.role==='study'||owner.role==='custom'?{...current,courseStudyModeDefaults:{...(current.courseStudyModeDefaults??{}),[owner.id]:modeId}}:{...current,defaultStudyModeId:modeId};
    commitSnapshot(next);undo.current=current;
    return current.locale==='zh-CN'?`已切换到「${profile.name}」模式。`:`Switched to “${profile.name}” mode.`;
  }
  function saveConsoleInstructions(id:string,instructions:string){
    const current=captureState.current,modes=current.studyModes??DEFAULT_STUDY_MODES;
    const mode=modes.find(item=>item.id===id);
    if(!mode)return;
    const updated=checkedStudyMode({...mode,instructions},modes);
    commitSnapshot({...current,studyModes:modes.map(item=>item.id===id?updated:item)});
    notify(current.locale==='zh-CN'?'已保存 AI 指令。':'Agent instructions saved.');
  }
  function requestedStudyMode(prompt:string){
    return prompt.trim().replace(/[.!。！]$/,'').match(/^(?:(?:please\s+)?(?:switch to|use|select)\s+(.+?)\s+mode|(?:请)?(?:切换到|使用|选择)\s*(.+?)\s*(?:模式| mode))$/i)?.slice(1).find(Boolean);
  }
  function isFavoriteCommand(prompt:string){return isClearAllFavoriteItemsCommand(prompt)||(!/^(?:how|what|why|where|when|which)\b|^(?:如何|怎么|为什么|什么)/i.test(prompt.trim())&&!/\b(?:do not|don't|never)\b|不要/i.test(prompt)&&(/\b(?:favorite|favourite)s?\b|常用|收藏/i.test(prompt))&&(/\b(?:add|remove|favorite|favourite|save|unfavorite|unfavourite)\b|添加|加入|移除|取消|收藏/i.test(prompt)))}
  function changeFavoriteFromAssistant(prompt:string,ids:string[]){
    const current=captureState.current,owner=current.workspaces.find(item=>item.id===current.activeId),zh=current.locale==='zh-CN',remove=/\b(?:remove|unfavorite|unfavourite)\b|移除|取消/i.test(prompt),selected=owner?.widgets.filter(widget=>ids.includes(widget.id))??[],lower=prompt.toLocaleLowerCase();
    if(isClearAllFavoriteItemsCommand(prompt)){
      pendingFavoriteClarification.current=false;
      const favoriteTypes=readFavoriteWidgetTypes(),appShortcuts=current.presets.filter(preset=>preset.type==='apps');
      if(!favoriteTypes.length&&!appShortcuts.length)return zh?'常用列表已经是空的。':'Favorites is already empty.';
      clearFavoriteWidgetTypes();
      if(appShortcuts.length)setState({...current,presets:withoutFavoriteAppShortcuts(current.presets)});
      return zh?`已清空常用：移除了 ${favoriteTypes.length} 个组件类型和 ${appShortcuts.length} 个应用。其他已保存的组件快捷方式和插件设置未更改。`:`Cleared Favorites: removed ${favoriteTypes.length} widget types and ${appShortcuts.length} apps. Other saved widget shortcuts and add-on settings were unchanged.`;
    }
    const selectedApp=selected.length===1&&selected[0].type==='apps'?selected[0]:undefined;
    if(selectedApp){
      const matches=current.presets.filter(preset=>preset.type==='apps'&&!!selectedApp.appKey&&preset.appSourceId===selectedApp.appKey);
      if(remove){if(!matches.length)return zh?'该应用不在常用中。':'That app is not in Favorites.';undo.current=current;setState({...current,presets:current.presets.filter(preset=>!matches.some(match=>match.id===preset.id))});return zh?'已从常用移除该应用。':'Removed the app from Favorites.';}
      if(matches.length)return zh?'该应用已经在常用中。':'That app is already in Favorites.';
      if(!selectedApp.appKey||!selectedApp.appName)return zh?'请先在应用组件中选择或保存应用，再加入常用。':'Choose or save the app in its widget before adding it to Favorites.';
      const preset=presetFromWidget(selectedApp);undo.current=current;setState({...current,presets:upsertSavedPresets(current.presets,[preset])});return zh?'已将该应用加入常用。':'Added the app to Favorites.';
    }
    const named=widgetTypes.filter(type=>lower.includes(widgetRegistry[type].name.toLocaleLowerCase())||lower.includes(translate(current.locale,'widget_'+type).toLocaleLowerCase()));
    const candidates=[...new Set(selected.length===1?[selected[0].type]:named)];
    if(candidates.length!==1){pendingFavoriteClarification.current=true;return zh?'请指定要添加或移除的组件类型，也可以回答“全部”仅清空常用。':'Which widget type should I add or remove from Favorites? You can also say “all” to clear Favorites only.'}
    pendingFavoriteClarification.current=false;
    const type=candidates[0],enabled=readFavoriteWidgetTypes().includes(type);if(enabled===remove)toggleFavoriteWidgetType(type);
    return zh?`${translate(current.locale,'widget_'+type)} 已${remove?'从常用移除':'加入常用'}。`:`${widgetRegistry[type].name} ${remove?'removed from':'added to'} Favorites.`;
  }
  async function directModeOrWorkbench(prompt:string,ids:string[]){
    if(pendingFavoriteClarification.current){pendingFavoriteClarification.current=false;if(/^(?:all|everything|all of them|全部|所有|所有项目)$/i.test(prompt.trim()))return {handled:true,receipt:true,message:changeFavoriteFromAssistant('remove all items in Favorites',ids)}}
    if(isFavoriteCommand(prompt)){
      const message=changeFavoriteFromAssistant(prompt,ids);
      if(pendingFavoriteClarification.current)return {handled:true,clarification:true,message:'The Favorites request is ambiguous. Ask which exact widget type should change, or whether all Favorites should be cleared.'};
      return {handled:true,receipt:true,message};
    }
    const groupRequest=resolveAssistantGroupRequest(prompt,captureState.current.workspaces);
    if(groupRequest?.kind==='clarification')return{handled:true,clarification:true,message:groupRequest.message};
    if(groupRequest?.kind==='collect'){
      const owner=captureState.current.workspaces.find(item=>item.id===groupRequest.workspaceId),widget=owner?.widgets.find(item=>item.id===groupRequest.widgetId);
      if(!owner||!widget)return{handled:true,message:'The widget or Group changed before the request ran. Nothing was changed.'};
      const result=await saveWidgetInGroup(owner.id,widget,groupRequest.groupId);return{handled:true,receipt:result.ok,message:result.ok?`${groupRequest.widgetName} moved into ${groupRequest.groupName}.`:result.message};
    }
    if(groupRequest?.kind==='restore'){
      const result=restoreCollectedGroupEntry(groupRequest.workspaceId,groupRequest.entryId);return{handled:true,receipt:result.ok,message:result.ok?`${groupRequest.widgetName} restored from ${groupRequest.groupName}.`:result.message};
    }
    const name=requestedStudyMode(prompt);
    if(!name)return workbench.directWorkbenchRequest(prompt,ids);
    const profile=studyModes.find(mode=>mode.name.toLocaleLowerCase()===name.toLocaleLowerCase());
    const message=profile?selectStudyMode(profile.id):state.locale==='zh-CN'?'没有找到这个模式。可用模式：'+studyModes.map(mode=>mode.name).join('、'):'Choose an existing AI mode. Available modes are '+studyModes.map(mode=>mode.name).join(', ')+'.';
    return {handled:true,message};
  }
  function saveStudyModeSettings(value:{modes:StudyModeProfile[];defaultModeId:string;courseModeId:string}){try{const modes=value.modes.map(item=>checkedStudyMode(item,value.modes));if(!modes.some(item=>item.id===value.defaultModeId)||!modes.some(item=>item.id===value.courseModeId))throw new Error('Choose a mode that still exists.');setState(current=>({...current,studyModes:modes,defaultStudyModeId:value.defaultModeId,courseStudyModeDefaults:{...(current.courseStudyModeDefaults??{}),...(workspace.role==='study'||workspace.role==='custom'?{[workspace.id]:value.courseModeId}:{})}}));setModeEditorOpen(false);notify('AI modes saved.')}catch(error){notify(String(error))}}
  function submitWorkspace(){try{if(modal==='rename'){const valid=workspaceName(name);setState(s=>({...s,workspaces:s.workspaces.map(w=>w.id===s.activeId?{...w,name:valid}:w)}))}else{const created=createWorkspace(name,chosen);setState(s=>({...s,activeId:created.id,workspaces:[...s.workspaces,created]}));}setModal(null);setArrange(false)}catch(error){setFormError(String(error instanceof Error?error.message:error))}}
  function duplicate(){const copy=duplicateWorkspace(workspace,workspace.name.slice(0,55)+' copy');setState(s=>({...s,activeId:copy.id,workspaces:[...s.workspaces,copy]}));notify(translate(captureState.current.locale,'workspaceDuplicated'))}
  function checkWorkspaceRemoval(current:WorkspaceState,workspaceId:string){
    const target=current.workspaces.find(item=>item.id===workspaceId);
    const zh=current.locale==='zh-CN';
    if(!target)throw new Error(zh?'该工作区已不存在。':'This workspace is no longer available.');
    if(target.role==='dashboard'||target.role==='library')throw new Error(translate(current.locale,'builtInWorkspace'));
    if(current.workspaces.length<=1)throw new Error(translate(current.locale,'keepOneWorkspace'));
    const locked=(widget:WidgetInstance)=>widget.lockPluginEnabled&&widget.locked;
    if(current.globalPluginEnabled?.lock!==false&&(target.widgets.some(locked)
      ||target.groups.some(group=>group.widgets.some(entry=>entry.kind==='collected'&&entry.instance&&locked(entry.instance))))){
      throw new Error(translate(current.locale,'unlockWidgetsBeforeDeleteWorkspace'));
    }
    return target;
  }
  function requestWorkspaceRemoval(id:string){
    setWorkspaceRemovalId(id);
    setFormError('');
    setModal('deleteWorkspace');
  }
  function closeWorkspaceRemoval(){
    setWorkspaceRemovalId(null);
    setModal(null);
    setFormError('');
  }
  function removeWorkspace(id:string){
    const previous=captureState.current;
    try{
      const target=checkWorkspaceRemoval(previous,id);
      const appIds=[...target.widgets.filter(widget=>widget.type==='apps').map(widget=>widget.id),
        ...target.groups.flatMap(group=>group.widgets.filter(entry=>entry.kind==='collected'&&entry.type==='apps').map(entry=>entry.id))];
      const next=removeWorkspaceAndUnlinkCourseEnvironments(previous,id);
      commitSnapshot(next);
      undo.current=appPanel.available?markAppPanelsNoLongerOpen(previous,appIds):previous;
      for(const appId of appIds){
        pendingAppWidgets.current.delete(appId);
        if(appPanel.available)void appPanel.release(appId,previous.closeAppOnWidgetClose).catch(error=>{
          notify(previous.locale==='zh-CN'?`工作区已删除，但无法释放应用窗口：${String(error)}`:`Workspace deleted, but an app window could not be released: ${String(error)}`);
        });
      }
      clearReleasedAppAttachments(appIds);
      if(previous.activeId===id){setArrange(false);setLayoutMode(null)}
      closeWorkspaceRemoval();
      const shortcut=shortcutLabel(previous.shortcuts.undo);
      notify(previous.locale==='zh-CN'?`已删除「${target.name}」。按 ${shortcut} 撤销。`:`Deleted “${target.name}”. Press ${shortcut} to undo.`);
    }catch(error){setFormError(error instanceof Error?error.message:String(error))}
  }
  function createWorkspaceTab(){
    const current=captureState.current;
    const base=current.locale==='zh-CN'?'工作区':'Workspace';
    const created=createWorkspace(nextWorkspaceTabName(current.workspaces,base),[]);
    undo.current=current;
    pendingWorkspaceTabReveal.current=created.id;
    setState(s=>({...s,activeId:created.id,workspaces:[...s.workspaces,created]}));
    setModal(null);setArrange(false);
    notify(translate(current.locale,'workspaceTabCreated').replace('{name}',created.name));
  }
  function closeWorkspaceTab(id:string){
    const previous=captureState.current,target=previous.workspaces.find(item=>item.id===id);
    if(!target)return;
    try{checkWorkspaceRemoval(previous,id)}catch(error){notify(error instanceof Error?error.message:String(error));return}
    const index=previous.workspaces.findIndex(item=>item.id===id);
    const tabs=previous.workspaces.filter(item=>item.role!=='dashboard'),position=tabs.findIndex(item=>item.id===id),neighbor=tabs[position+1]??tabs[position-1];
    const appIds=[...target.widgets.filter(widget=>widget.type==='apps').map(widget=>widget.id),
      ...target.groups.flatMap(group=>group.widgets.filter(entry=>entry.kind==='collected'&&entry.type==='apps').map(entry=>entry.id))];
    try{
      const base=removeWorkspaceAndUnlinkCourseEnvironments(previous,id);
      const next=previous.activeId===id&&neighbor&&base.workspaces.some(item=>item.id===neighbor.id)?{...base,activeId:neighbor.id}:base;
      commitSnapshot(next);
      undo.current=appPanel.available?markAppPanelsNoLongerOpen(previous,appIds):previous;
      for(const appId of appIds){
        pendingAppWidgets.current.delete(appId);
        if(appPanel.available)void appPanel.release(appId,previous.closeAppOnWidgetClose).catch(error=>{
          notify(previous.locale==='zh-CN'?`工作区已关闭，但无法释放应用窗口：${String(error)}`:`Workspace closed, but an app window could not be released: ${String(error)}`);
        });
      }
      clearReleasedAppAttachments(appIds);
      closedWorkspaceTabs.current.push({workspace:target,index});
      if(closedWorkspaceTabs.current.length>20)closedWorkspaceTabs.current.shift();
      if(previous.activeId===id){setArrange(false);setLayoutMode(null)}
      setModal(null);
      const shortcut=shortcutLabel({key:'T',ctrl:true,alt:false,shift:true});
      notify(translate(previous.locale,'workspaceTabClosed').replace('{name}',displayWorkspaceName(target,previous.locale)).replace('{shortcut}',shortcut));
    }catch(error){notify(error instanceof Error?error.message:String(error))}
  }
  function reopenClosedWorkspaceTab(){
    const current=captureState.current,record=closedWorkspaceTabs.current.pop();
    if(!record){notify(translate(current.locale,'noClosedWorkspaceTab'));return}
    const existing=current.workspaces.find(item=>item.id===record.workspace.id);
    if(existing){switchWorkspace(existing.id);notify(translate(current.locale,'workspaceTabReopened').replace('{name}',displayWorkspaceName(existing,current.locale)));return}
    const appIds=[...record.workspace.widgets.filter(widget=>widget.type==='apps').map(widget=>widget.id),
      ...record.workspace.groups.flatMap(group=>group.widgets.filter(entry=>entry.kind==='collected'&&entry.type==='apps').map(entry=>entry.id))];
    const restored=markReleasedAppPanels({...current,workspaces:[record.workspace]},appIds).workspaces[0];
    const index=Math.max(0,Math.min(record.index,current.workspaces.length));
    undo.current=current;
    pendingWorkspaceTabReveal.current=restored.id;
    setState(s=>({...s,activeId:restored.id,workspaces:[...s.workspaces.slice(0,index),restored,...s.workspaces.slice(index)]}));
    notify(translate(current.locale,'workspaceTabReopened').replace('{name}',displayWorkspaceName(restored,current.locale)));
  }
  function moveWorkspaceTab(sourceId:string,index:number){
    setState(current=>{
      const workspaces=moveWorkspaceTabToIndex(current.workspaces,sourceId,index);
      return workspaces.every((workspace,position)=>workspace.id===current.workspaces[position]?.id)?current:{...current,workspaces};
    });
  }
  function beginWorkspaceTabDrag(event:ReactPointerEvent<HTMLDivElement>,id:string){
    if(event.button!==0||workspaceTabDrag.current)return;
    if((event.target as HTMLElement|null)?.closest('.workspace-tab-close'))return;
    const rect=event.currentTarget.getBoundingClientRect();
    workspaceTabDrag.current={id,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,offsetX:event.clientX-rect.left,offsetY:event.clientY-rect.top,lastX:event.clientX,dragging:false,frame:null};
    function follow(event:PointerEvent){
      const drag=workspaceTabDrag.current;
      if(!drag||event.pointerId!==drag.pointerId)return;
      drag.lastX=event.clientX;
      if(!drag.dragging){
        if(Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<5)return;
        const source=document.querySelector<HTMLElement>(`.workspace-tab[data-workspace-id="${drag.id}"]`);
        if(!source)return;
        const rect=source.getBoundingClientRect();
        drag.dragging=true;drag.offsetX=event.clientX-rect.left;drag.offsetY=event.clientY-rect.top;
        suppressWorkspaceTabClick.current=true;
        setDraggingTabId(drag.id);
        const ghost=source.cloneNode(true) as HTMLElement;
        ghost.classList.add('workspace-tab-ghost');ghost.removeAttribute('data-workspace-id');ghost.setAttribute('aria-hidden','true');
        ghost.style.width=rect.width+'px';ghost.style.height=rect.height+'px';ghost.style.left=rect.left+'px';ghost.style.top=rect.top+'px';
        (document.querySelector<HTMLElement>('.canvas-app')??document.body).appendChild(ghost);workspaceTabGhost.current=ghost;
        document.body.classList.add('workspace-tab-dragging');
        drag.frame=window.requestAnimationFrame(autoScroll);
      }
      if(workspaceTabGhost.current){workspaceTabGhost.current.style.left=(event.clientX-drag.offsetX)+'px';workspaceTabGhost.current.style.top=(event.clientY-drag.offsetY)+'px'}
      const track=workspaceTabTrack.current;
      if(track){
        const tabs=Array.from(track.querySelectorAll<HTMLElement>('.workspace-tab[data-workspace-id]')).filter(tab=>tab.dataset.workspaceId!==drag.id);
        let index=tabs.length;
        for(let position=0;position<tabs.length;position+=1){
          const rect=tabs[position].getBoundingClientRect();
          if(event.clientX<rect.left+rect.width/2){index=position;break}
        }
        moveWorkspaceTab(drag.id,index);
      }
    }
    function autoScroll(){
      const drag=workspaceTabDrag.current,track=workspaceTabTrack.current;
      if(!drag||!drag.dragging)return;
      if(track){
        const rect=track.getBoundingClientRect();
        if(drag.lastX<rect.left+32)track.scrollLeft-=12;
        else if(drag.lastX>rect.right-32)track.scrollLeft+=12;
      }
      drag.frame=window.requestAnimationFrame(autoScroll);
    }
    function finish(event?:PointerEvent){
      const drag=workspaceTabDrag.current;
      if(!drag||(event&&event.pointerId!==drag.pointerId))return;
      window.removeEventListener('pointermove',follow);window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',finish);window.removeEventListener('blur',cancel);
      if(drag.frame!==null)window.cancelAnimationFrame(drag.frame);
      workspaceTabGhost.current?.remove();workspaceTabGhost.current=null;
      document.body.classList.remove('workspace-tab-dragging');
      workspaceTabDrag.current=null;setDraggingTabId(null);
      window.setTimeout(()=>{suppressWorkspaceTabClick.current=false},0);
    }
    function cancel(){finish()}
    window.addEventListener('pointermove',follow);window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);window.addEventListener('blur',cancel);
  }
  useLayoutEffect(()=>{
    const track=workspaceTabTrack.current;
    if(!track)return;
    const next=new Map<string,{left:number;top:number;width:number;index:number}>();
    Array.from(track.querySelectorAll<HTMLElement>('.workspace-tab[data-workspace-id]')).forEach((element,index)=>{
      const id=element.dataset.workspaceId;
      if(!id)return;
      const rect=element.getBoundingClientRect();
      next.set(id,{left:rect.left,top:rect.top,width:rect.width,index});
      const previous=workspaceTabLayout.current.get(id);
      if(!previous||draggingTabId===id)return;
      if(previous.index!==index){
        const dx=previous.left-rect.left,dy=previous.top-rect.top;
        if(Math.abs(dx)>=0.5||Math.abs(dy)>=0.5)element.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)'});
      }else if(draggingTabId===null&&Math.abs(previous.width-rect.width)>=0.5){
        element.animate([{width:`${previous.width}px`},{width:`${rect.width}px`}],{duration:160,easing:'cubic-bezier(.2,.8,.2,1)'});
      }
    });
    workspaceTabLayout.current=next;
    const revealId=pendingWorkspaceTabReveal.current;
    if(revealId){
      const element=track.querySelector<HTMLElement>(`.workspace-tab[data-workspace-id="${revealId}"]`);
      if(element){
        const trackRect=track.getBoundingClientRect(),rect=element.getBoundingClientRect();
        if(rect.right>trackRect.right+0.5)track.scrollLeft=track.scrollWidth;
        else if(rect.left<trackRect.left-0.5)track.scrollLeft+=trackRect.left-rect.left;
      }
      pendingWorkspaceTabReveal.current=null;
    }
  });
  function assistantDimensions(){
    const viewport=document.querySelector<HTMLElement>('.workspace-surface:not([hidden]) .canvas-viewport');
    const width=canvasExtent(viewport?.clientWidth??1000,[]),height=canvasHeight(viewport?.clientHeight??700,[]);
    const current=captureState.current,active=current.workspaces.find(item=>item.id===current.activeId);
    return active?.extendedCanvas?expandedCanvasDimensions(width,height,active.widgets):{width,height};
  }
  async function moveAssistantFile(workspaceId:string,widgetId:string,sourcePath:string,destinationFolder:string):Promise<string>{
    const current=captureState.current,active=current.workspaces.find(item=>item.id===workspaceId),owner=current.workspaces.find(item=>item.widgets.some(widget=>widget.id===widgetId&&widget.type==='files')),fileWidget=owner?.widgets.find(widget=>widget.id===widgetId&&widget.type==='files'),dashboardLibrary=active?.role==='dashboard'&&owner?.role==='library';
    if(!active||current.activeId!==workspaceId||!owner||owner.id!==workspaceId&&!dashboardLibrary||!fileWidget)throw new Error('The selected Files library changed. Nothing was moved; try again.');
    const result=await localFiles.moveResource(widgetId,sourcePath,destinationFolder);
    if(result.sourcePath!==sourcePath)throw new Error('formā could not verify the filed item path. Check the library before retrying.');
    const latest=captureState.current,latestWidget=latest.workspaces.flatMap(item=>item.widgets).find(widget=>widget.id===widgetId&&widget.type==='files');
    if(latestWidget&&Object.hasOwn(latestWidget.fileNotes,sourcePath)&&!Object.hasOwn(latestWidget.fileNotes,result.destinationPath)){
      const fileNotes={...latestWidget.fileNotes,[result.destinationPath]:latestWidget.fileNotes[sourcePath]};delete fileNotes[sourcePath];updateWidget(widgetId,{fileNotes});
    }
    window.dispatchEvent(new CustomEvent('still-files-resource-moved',{detail:{widgetId,sourcePath,destinationPath:result.destinationPath}}));
    return result.destinationPath;
  }
  async function addAssistantCalendarEvents(workspaceId:string,widgetId:string,drafts:StudyCalendarEventDraft[]):Promise<string>{
    const current=captureState.current,active=current.workspaces.find(item=>item.id===workspaceId),calendar=active?.widgets.find(widget=>widget.id===widgetId&&widget.type==='calendar');
    if(!active||current.activeId!==workspaceId||!calendar)throw new Error(translate(state.locale,'calendarProposalUnavailable'));
    const safeDrafts=checkedStudyCalendarDrafts(drafts),existing=calendar.calendarEvents??[];
    if(existing.length+safeDrafts.length>500)throw new Error(translate(state.locale,'calendarProposalLimit'));
    const merged=checkedCalendarEvents([...existing,...safeDrafts.map(event=>({...event,id:crypto.randomUUID()}))]);
    if(merged.length!==existing.length+safeDrafts.length)throw new Error(translate(state.locale,'calendarProposalUnavailable'));
    undo.current=current;
    setState(value=>({...value,workspaces:value.workspaces.map(item=>item.id!==workspaceId?item:{...item,widgets:item.widgets.map(widget=>widget.id!==widgetId?widget:{...widget,calendarEvents:merged})})}));
    return translate(state.locale,'calendarProposalAdded').replace('{count}',String(safeDrafts.length));
  }
  async function runWorkbenchWidgetAction(action:WidgetWorkbenchAction,_prompt:string):Promise<string>{
    const current=captureState.current,workspace=current.workspaces.find(item=>item.id===current.activeId),widget=workspace?.widgets.find(item=>item.id===action.widgetId);
    if(!workspace||!widget)throw new Error('The selected widget is no longer available. Nothing was changed.');
    switch(action.operation){
      case'widget.aiCommand.edit':{
        if(widget.type!=='aiCommand')throw new Error('Select an AI Command widget. Nothing was changed.');
        if(action.text!==undefined&&action.text.length>8000)throw new Error('AI Command prompts are limited to 8,000 characters. Nothing was changed.');
        updateWidget(widget.id,{...(action.title!==undefined?{title:action.title.trim()}:{}),...(action.text!==undefined?{text:action.text}:{})});return current.locale==='zh-CN'?'已更新 AI 指令组件。':'Updated the AI Command widget.';
      }
      case'widget.taskStatus.set':{
        updateWidget(widget.id,{taskStatus:action.status==='none'?null:action.status});return current.locale==='zh-CN'?`已更新 ${widget.title||translate(current.locale,'widget_'+widget.type)} 的任务状态。`:`Updated the task status for ${widget.title||translate(current.locale,'widget_'+widget.type)}.`;
      }
      case'widget.pin.set':{
        updateWidget(widget.id,{pinPluginEnabled:action.enabled,pinned:action.enabled?(action.pinned??true):false});return action.enabled?(current.locale==='zh-CN'?'已置顶组件。':'Pinned the widget.'):(current.locale==='zh-CN'?'已移除置顶插件。':'Removed the Pin to Front add-on.');
      }
      case'calendar.add':return addAssistantCalendarEvents(workspace.id,widget.id,action.events);
      case'calendar.delete':{
        if(widget.type!=='calendar')throw new Error('Select a Calendar widget. Nothing was changed.');
        const event=widget.calendarEvents.find(item=>item.id===action.eventId);if(!event)throw new Error('That calendar event is no longer available. Nothing was changed.');
        undo.current=current;setState(value=>({...value,workspaces:value.workspaces.map(item=>item.id!==workspace.id?item:{...item,widgets:item.widgets.map(candidate=>candidate.id!==widget.id?candidate:{...candidate,calendarEvents:candidate.calendarEvents.filter(existing=>existing.id!==action.eventId)})})}));
        return current.locale==='zh-CN'?`已从日历移除「${event.title}」。`:`Removed “${event.title}” from the Calendar widget.`;
      }
    }
  }
  function markAppPanelsNoLongerOpen(snapshot:WorkspaceState,ids:readonly string[]):WorkspaceState{
    return markReleasedAppPanels(snapshot,ids);
  }
  function clearReleasedAppAttachments(ids:readonly string[]){if(ids.length){const released=new Set(ids);setAppAttachments(current=>Object.fromEntries(Object.entries(current).filter(([id])=>!released.has(id))))}}
  async function commitAfterNativeAppClose<T>(appIds:string[],build:(current:WorkspaceState,closeRequestedIds:readonly string[])=>{next:WorkspaceState;value:T}):Promise<{value:T;closeRequestedIds:string[]}>{
    const previousUndo=undo.current,nativeIds=appPanel.available?[...new Set(appIds)]:[];
    try{
      const result=await closeNativeAppsBeforeMutation(nativeIds,appPanel,closeRequestedIds=>{
        const current=captureState.current,plan=build(current,closeRequestedIds),closedState=markAppPanelsNoLongerOpen(current,closeRequestedIds);undo.current=closedState;
        try{commitSnapshot(plan.next)}catch(error){undo.current=previousUndo;throw new Error('Could not persist the native app removal.',{cause:error})}
        return plan.value;
      });clearReleasedAppAttachments(result.closeRequestedIds);return result;
    }catch(error){
      const closeRequestedIds=error instanceof NativeAppRemovalError?error.closeRequestedIds:[],desktopReleasedIds=error instanceof NativeAppRemovalError?error.desktopReleasedIds:[],completedIds=[...closeRequestedIds,...desktopReleasedIds];clearReleasedAppAttachments(completedIds);undo.current=previousUndo;
      if(completedIds.length){const latest=captureState.current;try{commitSnapshot(markAppPanelsNoLongerOpen(latest,completedIds))}catch{}const why=error instanceof NativeAppRemovalError&&error.cause instanceof Error?error.cause.message:String(error),closeNote=closeRequestedIds.length?`A normal close request was sent to ${closeRequestedIds.length} app window${closeRequestedIds.length===1?'':'s'}.`:desktopReleasedIds.length?`${desktopReleasedIds.length} app panel${desktopReleasedIds.length===1?' was':'s were'} released to the desktop without an accepted close request.`:'No normal close request was accepted.';throw new Error(`${closeNote} The formā change was not completed: ${why}. Widget data was kept; Undo will not reopen those windows.`)}
      const cause=error instanceof NativeAppRemovalError?error.cause:error;throw cause instanceof Error?cause:new Error(String(cause));
    }
  }
  async function removeAssistantWidgetIds(workspaceId:string,ids:string[],preserveWidgetId?:string,bulk=false):Promise<string>{
    const initial=captureState.current,initialOwner=initial.workspaces.find(item=>item.id===workspaceId);
    if(!initialOwner||initial.activeId!==workspaceId)throw new Error('The active workspace changed. Nothing was removed; try again.');
    if(initialOwner.role==='dashboard'||initialOwner.role==='library')throw new Error(translate(initial.locale,initialOwner.role==='dashboard'?'dashboardModulesFixed':'libraryModulesFixed'));
    const selected=[...new Set(ids)],initialTargets=initialOwner.widgets.filter(widget=>selected.includes(widget.id));
    if(!selected.length||initialTargets.length!==selected.length)throw new Error('One or more selected widgets are no longer available. Nothing was removed.');
    if(preserveWidgetId&&selected.includes(preserveWidgetId))throw new Error(translate(initial.locale,'aiCommandChangedBeforeRun'));
    if(initialTargets.some(widget=>widget.lockPluginEnabled&&widget.locked))throw new Error(translate(initial.locale,'unlockWidgetBeforeRemove'));
    const nativeIds=initialTargets.filter(widget=>widget.type==='apps'&&(widget.appPanelOpen||widget.appWasCollected||!!appAttachments[widget.id])).map(widget=>widget.id);
    const {value}=await commitAfterNativeAppClose(nativeIds,(current,requested)=>{
      const owner=current.workspaces.find(item=>item.id===workspaceId);if(!owner||current.activeId!==workspaceId)throw new Error('The active workspace changed while closing its app. Nothing was removed.');
      const targets=owner.widgets.filter(widget=>selected.includes(widget.id));if(targets.length!==selected.length)throw new Error('The selected widget changed while its app was closing. Nothing was removed.');
      if(preserveWidgetId&&!owner.widgets.some(widget=>widget.id===preserveWidgetId&&widget.type==='aiCommand'))throw new Error(translate(current.locale,'aiCommandChangedBeforeRun'));
      if(targets.some(widget=>widget.lockPluginEnabled&&widget.locked))throw new Error(translate(current.locale,'unlockWidgetBeforeRemove'));
      const next={...current,workspaces:current.workspaces.map(item=>item.id===workspaceId?{...item,widgets:item.widgets.filter(widget=>!selected.includes(widget.id))}:item)};
      const removedNames=targets.map(widget=>widget.title.trim()||translate(current.locale,'widget_'+widget.type)),lockedCount=owner.widgets.filter(widget=>widget.lockPluginEnabled&&widget.locked&&(!preserveWidgetId||widget.id!==preserveWidgetId)).length,lockedNote=bulk&&lockedCount?` Kept ${lockedCount} locked widget${lockedCount===1?'':'s'}.`:'';
      const closeNote=requested.length?` Sent normal close request for ${requested.length} Apps window${requested.length===1?'':'s'}; Undo restores the cards without reopening those windows.`:'';
      return{next,value:`Removed ${removedNames.join(', ')} from ${owner.name}.${lockedNote}${closeNote}`};
    });
    return value;
  }
  async function applyAssistantActions(workspaceId:string,actions:AssistantAction[],prompt:string,selectedIds:string[]):Promise<string>{
    const initial=captureState.current,initialWorkspace=initial.workspaces.find(item=>item.id===workspaceId);
    if(!initialWorkspace||initial.activeId!==workspaceId)throw new Error(translate(captureState.current.locale,'activeWorkspaceChanged'));
    if((initialWorkspace.role==='dashboard'||initialWorkspace.role==='library')&&actions.some(action=>['add_widget','open_saved','remove_widget','minimize','restore'].includes(action.type)))throw new Error(translate(initial.locale,initialWorkspace.role==='dashboard'?'dashboardModulesImmutable':'libraryModulesFixed'));
    const initialTray=assistantTrayItems(initial.presets,initialWorkspace.groups);
    const workspaceChoices=initial.workspaces.map(item=>({id:item.id,name:item.name}));validateAssistantActions(initialWorkspace,actions,initialTray,workspaceChoices);validateAssistantActionIntent(prompt,initialWorkspace,actions,initialTray,workspaceChoices,selectedIds);
    const addonScopeAction=actions.find(action=>action.type==='set_widget_addon_scope');
    if(addonScopeAction){if(actions.length!==1||addonScopeAction.scope!=='all'||addonScopeAction.plugin!=='all'||addonScopeAction.enabled!==false)throw new Error('Remove all widget add-ons as a single operation. Nothing was changed.');let next=initial;for(const addon of widgetTypeAddonCatalog)next=setTypeAddon(next,'all',addon,false);undo.current=initial;setState(next);return initial.locale==='zh-CN'?'已从所有组件类型和工作区移除全部插件；现有组件的锁定状态已保留。':'Removed all add-ons from every widget type across workspaces. Existing widget lock states were preserved.';}
    const removeWidgetAction=actions.find(action=>action.type==='remove_widget');
    if(removeWidgetAction&&actions.length===1)return removeAssistantWidgetIds(workspaceId,removeWidgetAction.ids);
    if(removeWidgetAction&&removeWidgetAction.ids.some(id=>initialWorkspace.widgets.find(widget=>widget.id===id)?.type==='apps'))throw new Error('Removing an Apps widget must be the only action so formā can safely close its native window first. Nothing was changed.');
    const createAction=actions.find(action=>action.type==='create_workspace');
    if(createAction){if(actions.length!==1||initial.workspaces.length>=MAX_ASSISTANT_WORKSPACES)throw new Error(`formā supports up to ${MAX_ASSISTANT_WORKSPACES} workspaces. Nothing was changed.`);const name=workspaceName(createAction.title!.trim()),created=createWorkspace(name,createAction.ids as WidgetType[]);undo.current=initial;setState({...initial,activeId:created.id,workspaces:[...initial.workspaces,created]});return `Created workspace “${name}”.`}
    const switchAction=actions.find(action=>action.type==='switch_workspace');
    if(switchAction){if(actions.length!==1)throw new Error('Switching workspaces must be the only action in that request.');const destination=initial.workspaces.find(item=>item.id===switchAction.ids[0]);if(!destination)throw new Error('That workspace no longer exists. Nothing was changed.');setState(value=>({...value,activeId:destination.id}));setArrange(false);return `Switched to “${destination.name}”.`;}
    const moveAction=actions.find(action=>action.type==='move_widget');
    if(moveAction){if(actions.length!==1||!moveAction.workspaceId)throw new Error('Moving a widget must be the only action in that request.');const source=initialWorkspace.widgets.find(widget=>widget.id===moveAction.ids[0]),destination=initial.workspaces.find(item=>item.id===moveAction.workspaceId);if(!source||!destination)throw new Error('The widget or destination workspace no longer exists. Nothing was changed.');if(initialWorkspace.role==='dashboard'||initialWorkspace.role==='library'||destination.role==='dashboard'||destination.role==='library')throw new Error('Built-in Dashboard and Library widgets cannot be moved between workspaces. Nothing was changed.');if(destination.widgets.length>=MAX_ASSISTANT_WIDGETS)throw new Error(`The destination workspace is limited to ${MAX_ASSISTANT_WIDGETS} widgets. Nothing was changed.`);if(source.lockPluginEnabled&&source.locked)throw new Error('Unlock the widget before moving it. Nothing was changed.');return await transferWidgetSafely(workspaceId,source.id,destination.id);}
    if(actions.some(action=>action.type==='undo')){if(actions.length!==1)throw new Error('Undo must be the only action in that request.');if(!undo.current)throw new Error(translate(initial.locale,'noPreviousLayout'));const previous=undo.current;undo.current=null;setState(previous,false);setArrange(false);return 'Undid the previous formā change.';}
    const tutorialAction=actions.find(action=>action.type==='run_tutorial');
    if(tutorialAction){if(actions.length!==1)throw new Error('Opening the tutorial must be the only action in that request.');setModal('tutorial');return 'Opened the formā tutorial.';}
    const visibilityAction=actions.find(action=>action.type==='set_ui_visibility');
    if(visibilityAction){if(actions.length!==1)throw new Error('Interface visibility must be the only action in that request.');const show=visibilityAction.enabled===true;if(visibilityAction.ids[0]==='sidebar'){if(sidebarCloseTimer.current){clearTimeout(sidebarCloseTimer.current);sidebarCloseTimer.current=null}setSidebarHidden(!show);setSidebarPeek(false);return initial.locale==='zh-CN'?(show?'已显示侧栏。':'已隐藏侧栏。'):(show?'Sidebar shown.':'Sidebar hidden.')}if(visibilityAction.ids[0]==='apps-bar'){setWidgetTrayHidden(!show);return initial.locale==='zh-CN'?(show?'已显示底部应用栏。':'已隐藏底部应用栏。'):(show?'Bottom Apps bar shown.':'Bottom Apps bar hidden.')}throw new Error('Choose the formā sidebar or Apps bar.');}
    const shortcutAction=actions.find(action=>action.type==='set_shortcut');
    if(shortcutAction){if(actions.length!==1||!shortcutAction.shortcut)throw new Error('Changing a shortcut must be the only action in that request.');const next=updateAssistantShortcut(initial.shortcuts,shortcutAction.ids[0],shortcutAction.shortcut);await saveShortcuts(next);return `Changed ${shortcutAction.ids[0]} to ${shortcutLabel(shortcutAction.shortcut)}.`;}
    let nextPresets=initial.presets;const saved:string[]=[],failed:string[]=[];
    for(const action of actions){
      if(action.type!=='save_to_tray')continue;
      for(const id of action.ids){
        const current=captureState.current,owner=current.workspaces.find(item=>item.id===workspaceId),widget=owner?.widgets.find(item=>item.id===id);
        if(!widget||current.activeId!==workspaceId)throw new Error(translate(captureState.current.locale,'workspaceActionChanged'));
        try{
          let reusable=widget;
          if(widget.type==='apps'&&!widget.appKey){
            if(!appPanel.available)throw new Error(translate(captureState.current.locale,'desktopAppsUnavailable'));
            const attachment=appAttachments[widget.id]??await appPanel.identity(widget.id);
            if(!attachment)throw new Error(translate(captureState.current.locale,'appShortcutRequired'));
            const shortcut=await appPanel.prepare(attachment);
            if(shortcut.kind!=='app'||!shortcut.sourceId)throw new Error(translate(captureState.current.locale,'appShortcutCreateError'));
            reusable={...widget,appKey:shortcut.sourceId,appName:shortcut.name};
          }
          const preset=presetFromWidget(reusable);nextPresets=upsertSavedPresets(nextPresets,[preset]);saved.push(widget.title.trim()||translate(current.locale,'widget_'+widget.type));
        }catch(reason){failed.push(`${widget.title.trim()||translate(current.locale,'widget_'+widget.type)}: ${String((reason as Error).message??reason)}`)}
      }
    }
    const current=captureState.current,owner=current.workspaces.find(item=>item.id===workspaceId);
    if(!owner||current.activeId!==workspaceId)throw new Error(translate(captureState.current.locale,'activeWorkspaceChanged'));
    const tray=assistantTrayItems(current.presets,owner.groups);
    if(actions.some(action=>action.type==='open_settings'&&action.ids[0]==='plugins'))throw new Error(current.locale==='zh-CN'?'插件设置页面暂时隐藏。':'The Plugins settings page is temporarily hidden.');
    const currentWorkspaceChoices=current.workspaces.map(item=>({id:item.id,name:item.name}));validateAssistantActions(owner,actions,tray,currentWorkspaceChoices);validateAssistantActionIntent(prompt,owner,actions,tray,currentWorkspaceChoices,selectedIds);
    const size=assistantDimensions();let nextWorkspace=applyAssistantWidgetActions(owner,actions,size.width,size.height,Date.now(),tray);
    let opened=0,alreadyOpen=0;
    const openAction=actions.find(action=>action.type==='open_saved');
    if(openAction){
      if(nextWorkspace.widgets.length+openAction.ids.length>MAX_ASSISTANT_WIDGETS)throw new Error(`This workspace is limited to ${MAX_ASSISTANT_WIDGETS} widgets so it stays responsive. Nothing was changed.`);
      for(const id of openAction.ids){
        const item=tray.find(candidate=>candidate.id===id);
        if(!item)throw new Error('A saved tray item changed before the action could run. Nothing was changed. Try again.');
        if(item.kind==='group'){
          const groupId=id.slice('group-'.length),openedWorkspace=openSavedGroup(nextWorkspace,groupId,undefined,size.width),last=openedWorkspace.widgets.at(-1);
          nextWorkspace=last?{...openedWorkspace,widgets:[...openedWorkspace.widgets.slice(0,-1),boundNewWidget(last,openedWorkspace.widgets.slice(0,-1),size.width)]}:openedWorkspace;
        }else{
          const preset=current.presets.find(candidate=>`preset-${candidate.id}`===id);
          if(!preset)throw new Error('A saved shortcut changed before the action could run. Nothing was changed. Try again.');
          if(preset.type==='apps'&&savedAppInUse({...current,workspaces:current.workspaces.map(workspace=>workspace.id===workspaceId?nextWorkspace:workspace)},preset)){alreadyOpen++;continue}
          const widgets=nextWorkspace.widgets;
          const created=preset.type==='apps'&&appPanel.available?managedAppWidget({sourceId:preset.appSourceId,name:preset.appName},preset.name,widgets,undefined,size.width,true,checkedAppIconData(preset.iconData)):createWidgetFromPreset(preset,widgets,undefined,size.width);
          nextWorkspace={...nextWorkspace,widgets:[...widgets,boundNewWidget(created,widgets,size.width)]};
        }
        opened++;
      }
    }
    const removedIds=[...new Set(actions.filter(action=>action.type==='remove_widget').flatMap(action=>action.ids))];
    const removedWidgets=owner.widgets.filter(widget=>removedIds.includes(widget.id));
    if(removedWidgets.length)nextWorkspace={...nextWorkspace,widgets:nextWorkspace.widgets.filter(widget=>!removedIds.includes(widget.id))};
    if(nextWorkspace.widgets.length>MAX_ASSISTANT_WIDGETS)throw new Error(`This workspace is limited to ${MAX_ASSISTANT_WIDGETS} widgets so it stays responsive. Nothing was changed.`);
    const minimized=actions.filter(action=>action.type==='minimize').flatMap(action=>action.ids).filter(id=>owner.widgets.find(widget=>widget.id===id)?.minimized===false&&nextWorkspace.widgets.find(widget=>widget.id===id)?.minimized===true);
    const restored=actions.filter(action=>action.type==='restore').flatMap(action=>action.ids).filter(id=>owner.widgets.find(widget=>widget.id===id)?.minimized===true&&nextWorkspace.widgets.find(widget=>widget.id===id)?.minimized===false);
    const requestedRename=actions.find(action=>action.type==='rename_workspace')?.title;
    const renamed=requestedRename?workspaceName(requestedRename.trim()):undefined;
    const sidebarActions=actions.filter(action=>action.type==='set_sidebar_plugin');
    const nextSidebarPlugins=[...current.sidebarPlugins];
    const changedSidebarPlugins=new Map<SidebarPlugin,boolean>();
    for(const action of sidebarActions)for(const plugin of action.ids as SidebarPlugin[]){const index=nextSidebarPlugins.indexOf(plugin);const changed=action.enabled?index<0:index>=0;changedSidebarPlugins.set(plugin,changed);if(action.enabled&&index<0)nextSidebarPlugins.push(plugin);if(!action.enabled&&index>=0)nextSidebarPlugins.splice(index,1)}
    const nextWorkspaceRecord=renamed?{...nextWorkspace,name:renamed.trim()}:nextWorkspace;
    const settingActions=actions.filter(action=>action.type==='set_setting'),settingPatch:Partial<WorkspaceState>={},startupResults:string[]=[];
    for(const settingAction of settingActions){const value=settingAction.settingValue!,key=settingAction.ids[0],color=key.split('-').at(-1) as WidgetTagColor;switch(key){
      case'theme':settingPatch.theme=value as WorkspaceState['theme'];break;case'density':settingPatch.density=value as WorkspaceState['density'];break;case'background':settingPatch.background=value as WorkspaceState['background'];break;case'appearance':settingPatch.appearance=value as WorkspaceState['appearance'];break;case'canvasFrameRate':settingPatch.canvasFrameRate=value==='display'?'display':Number(value) as 30|60;break;case'followWidgetToWorkspace':settingPatch.followWidgetToWorkspace=value==='on';break;case'locale':settingPatch.locale=value as WorkspaceState['locale'];break;
      case'glassOpacity':settingPatch.glass={...(settingPatch.glass??current.glass),opacity:Number(value)};break;case'glassBackgroundEffect':settingPatch.glass={...(settingPatch.glass??current.glass),backgroundEffect:value as WorkspaceState['glass']['backgroundEffect']};break;
      case'autoOpenCourseEnvironments':settingPatch.autoOpenCourseEnvironments=value==='on';break;case'assistantFastExecutionEnabled':settingPatch.assistantFastExecutionEnabled=value==='on';break;case'appShutdownBehavior':settingPatch.appShutdownBehavior=value as WorkspaceState['appShutdownBehavior'];break;case'launchAtSignIn':startupResults.push(await setStartupEnabled(value==='on')?'Enabled formā at Windows sign-in.':'Could not change the Windows sign-in setting.');break;case'closeAppOnWidgetClose':settingPatch.closeAppOnWidgetClose=value==='on';break;case'saveAppShortcutsOnAttach':settingPatch.saveAppShortcutsOnAttach=value==='on';break;case'showAppAttachAction':settingPatch.showAppAttachAction=value==='on';break;case'showAppDetachAction':settingPatch.showAppDetachAction=value==='on';break;case'showAppSaveAction':settingPatch.showAppSaveAction=value==='on';break;case'showWidgetExportPngAction':settingPatch.showWidgetExportPngAction=value==='on';break;case'passThroughTransparentBackground':settingPatch.passThroughTransparentBackground=value==='on';break;case'enableWholeWindowClickThrough':settingPatch.enableWholeWindowClickThrough=value==='on';break;
      case'widgetRelaunchMode':settingPatch.widgetRelaunchMode=value as WorkspaceState['widgetRelaunchMode'];break;case'widgetRelaunchPluginStatus':settingPatch.widgetRelaunchPluginStatus=value as WorkspaceState['widgetRelaunchPluginStatus'];break;case'screenshotPluginMode':settingPatch.screenshotPluginMode=value as WorkspaceState['screenshotPluginMode'];break;case'clockPluginMode':settingPatch.clockPluginMode=value as WorkspaceState['clockPluginMode'];break;
      default:if(key.startsWith('widgetRelaunchColor-')){const colors={...settingPatch.widgetRelaunchColors??current.widgetRelaunchColors};if(value==='follow')delete colors[color];else colors[color]=value as WorkspaceState['widgetRelaunchMode'];settingPatch.widgetRelaunchColors=colors}
        else if(key.startsWith('screenshotPluginColor-')){const colors=new Set(settingPatch.screenshotPluginColors??current.screenshotPluginColors);if(value==='on')colors.add(color);else colors.delete(color);settingPatch.screenshotPluginColors=[...colors]}
        else if(key.startsWith('screenshotPluginOverride-')){const overrides={...settingPatch.screenshotPluginColorOverrides??current.screenshotPluginColorOverrides};if(value==='follow')delete overrides[color];else overrides[color]=value==='on';settingPatch.screenshotPluginColorOverrides=overrides}
        else if(key.startsWith('clockPluginColor-')){const colors=new Set(settingPatch.clockPluginColors??current.clockPluginColors);if(value==='on')colors.add(color);else colors.delete(color);settingPatch.clockPluginColors=[...colors]}
        else if(key.startsWith('clockPluginOverride-')){const overrides={...settingPatch.clockPluginColorOverrides??current.clockPluginColorOverrides};if(value==='follow')delete overrides[color];else overrides[color]=value==='on';settingPatch.clockPluginColorOverrides=overrides}
      }}
    const settingsChanged=Object.entries(settingPatch).some(([key,value])=>current[key as keyof WorkspaceState]!==value);
    const stateChanged=nextWorkspaceRecord!==owner||nextPresets!==current.presets||nextSidebarPlugins.length!==current.sidebarPlugins.length||nextSidebarPlugins.some((plugin,index)=>plugin!==current.sidebarPlugins[index]);
    if(stateChanged||settingsChanged){undo.current=current;setState({...current,...settingPatch,presets:nextPresets,sidebarPlugins:nextSidebarPlugins,workspaces:current.workspaces.map(item=>item.id===workspaceId?nextWorkspaceRecord:item)});if(sidebarActions.some(action=>action.enabled===false&&action.ids.includes('layout')))setLayoutMode(null)}
    const settingsAction=actions.find(action=>action.type==='open_settings');
    if(settingsAction){setSettingsTab(settingsAction.ids[0] as 'general'|'appearance'|'plugins');setModal('settings')}
    const removedAppIds=removedWidgets.filter(widget=>widget.type==='apps').map(widget=>widget.id);
    if(removedAppIds.length){setAppAttachments(attachments=>Object.fromEntries(Object.entries(attachments).filter(([id])=>!removedAppIds.includes(id))));for(const id of removedAppIds)if(appPanel.available)void appPanel.release(id,current.closeAppOnWidgetClose).catch(error=>notify('Widget removed, but its attached app could not be released to the desktop: '+String(error)));}
    const result:string[]=[],t=(key:string)=>translate(current.locale,key),joinNames=(names:string[])=>names.join(current.locale==='zh-CN'?'、':', '),describeWidgets=(ids:string[])=>joinNames(ids.map(id=>{const widget=nextWorkspace.widgets.find(item=>item.id===id);return widget?.title||widget&&t('widget_'+widget.type)||t('widget')}));
    if(settingActions.length)result.push(...(startupResults.length?startupResults:['Updated '+settingActions.length+' setting'+(settingActions.length===1?'':'s')+'.']));
    if(settingsAction)result.push(t('settings')+' opened.');
    if(actions.some(action=>action.type==='minimize'))result.push(minimized.length?t(minimized.length===1?'assistantMinimizedOne':'assistantMinimizedMany').replace('{count}',String(minimized.length)) :t('assistantAlreadyMinimized'));
    if(actions.some(action=>action.type==='restore'))result.push(restored.length?t(restored.length===1?'assistantRestoredOne':'assistantRestoredMany').replace('{count}',String(restored.length)):t('assistantAlreadyRestored'));
    const addedCounts=new Map<string,number>();for(const action of actions)if(action.type==='add_widget')for(const id of action.ids)addedCounts.set(id,(addedCounts.get(id)??0)+1);
    if(addedCounts.size){const addedNames=[...addedCounts].map(([id,count])=>`${t('widget_'+id)}${count>1?` × ${count}`:''}`);result.push(t('assistantAddedWidgets').replace('{widgets}',joinNames(addedNames)))}
    const noteDocuments=actions.filter(action=>action.type==='create_note_document');if(noteDocuments.length)result.push(t('assistantNotesCreated').replace('{notes}',joinNames(noteDocuments.map(action=>action.title?.trim()||t('untitledNote')))));
    const openedNotes=actions.filter(action=>action.type==='open_note_document').map(action=>{const widget=owner.widgets.find(item=>item.id===action.ids[0]),document=widget?.type==='notes'?widget.noteDocuments.find(item=>item.id===action.ids[1]):undefined;return document?.title||t('untitledNote')});if(openedNotes.length)result.push(t('assistantNotesOpened').replace('{notes}',joinNames(openedNotes)));
    const closedNotes=actions.filter(action=>action.type==='close_note_document').map(action=>{const widget=owner.widgets.find(item=>item.id===action.ids[0]),document=widget?.type==='notes'?widget.noteDocuments.find(item=>item.id===action.ids[1]):undefined;return document?.title||t('untitledNote')});if(closedNotes.length)result.push(current.locale==='zh-CN'?'已关闭笔记标签：'+joinNames(closedNotes):'Closed note tabs: '+joinNames(closedNotes));
    for(const action of actions.filter(item=>item.type==='set_course_auto_open')){const widget=owner.widgets.find(item=>item.id===action.ids[0]),course=widget?.type==='timetable'?widget.schedule.find(item=>item.id===action.ids[1]):undefined;if(course)result.push(current.locale==='zh-CN'?`${course.title} 的自动打开已${action.enabled?'开启':'关闭'}。`:`Automatic opening ${action.enabled?'enabled':'disabled'} for ${course.title}.`)}
    for(const action of actions.filter(item=>item.type==='set_course_environment')){const widget=owner.widgets.find(item=>item.id===action.ids[0]),course=widget?.type==='timetable'?widget.schedule.find(item=>item.id===action.ids[1]):undefined,destination=current.workspaces.find(item=>item.id===action.workspaceId);if(course)result.push(current.locale==='zh-CN'?(action.enabled&&destination?`已将 ${course.title} 链接到 ${destination.name}。`:`已解除 ${course.title} 的环境链接。`):(action.enabled&&destination?`Linked ${course.title} to ${destination.name}.`:`Unlinked ${course.title} from its environment.`))}
    if(renamed)result.push(t('assistantWorkspaceRenamed').replace('{name}',renamed.trim()));
    for(const action of sidebarActions)for(const plugin of action.ids as SidebarPlugin[]){const name=plugin==='stack'?t('stack'):t('layout'),changed=changedSidebarPlugins.get(plugin as SidebarPlugin);const key=changed?(action.enabled?'assistantSidebarPluginAdded':'assistantSidebarPluginRemoved'):(action.enabled?'assistantSidebarPluginAlreadyAdded':'assistantSidebarPluginAlreadyRemoved');result.push(t(key).replace('{name}',name))}
    for(const action of actions.filter(item=>item.type==='set_widget_plugin')){if(action.plugin==='lock'){const operation=action.enabled?(action.locked===false?t('unlock'):t('lock')):t('remove');result.push(t('plugin_lock_name')+' · '+operation+' · '+describeWidgets(action.ids))}else result.push(t(action.enabled?'assistantClockTimerPluginAdded':'assistantClockTimerPluginRemoved').replace('{widgets}',describeWidgets(action.ids)))}
    for(const action of actions.filter(item=>item.type==='link_widget'))result.push(current.locale==='zh-CN'?`已连接 ${describeWidgets(action.ids)}。`:`Linked ${describeWidgets(action.ids)}.`);
    for(const action of actions.filter(item=>item.type==='unlink_widget'))result.push(current.locale==='zh-CN'?`已解除 ${describeWidgets(action.ids)} 的连接。`:`Unlinked ${describeWidgets(action.ids)}.`);
    for(const action of actions.filter(item=>item.type==='edit_widget'))result.push(t('assistantWidgetsUpdated').replace('{widgets}',describeWidgets(action.ids)));
    if(removedWidgets.length){const names=joinNames(removedWidgets.map(widget=>widget.title.trim()||t('widget_'+widget.type)));result.push(t('assistantWidgetsRemoved').replace('{widgets}',names).replace('{workspace}',owner.name))}
    if(actions.some(action=>action.type==='save_to_tray'))result.push(saved.length?t(saved.length===1?'assistantShortcutSaved':'assistantShortcutsSaved').replace('{count}',String(saved.length)):t('noReusableShortcuts'));
    if(openAction){if(opened){const key=opened===1?'assistantOneSavedItemOpened':'assistantSavedItemsOpened';result.push(t(key).replace('{workspace}',owner.name).replace('{count}',String(opened)))}else result.push(t('assistantNoSavedItemsOpened'));if(alreadyOpen)result.push(t('assistantAppsAlreadyOpen').replace('{count}',String(alreadyOpen)))}
    for(const action of actions.filter(item=>item.type==='set_timer')){const seconds=action.seconds??0,count=seconds%3600===0?seconds/3600:seconds%60===0?seconds/60:seconds,unitKey=seconds%3600===0?(count===1?'durationHour':'durationHours'):seconds%60===0?(count===1?'durationMinute':'durationMinutes'):(count===1?'durationSecond':'durationSeconds'),duration=t(unitKey).replace('{count}',String(count));result.push(t('assistantTimerStarted').replace('{duration}',duration).replace('{widgets}',describeWidgets(action.ids)))}
    for(const action of actions.filter(item=>item.type==='control_timer')){const operation=action.operation??'pause',key=operation==='pause'?'assistantTimerPaused':operation==='resume'?'assistantTimerResumed':'assistantTimerReset';result.push(t(key).replace('{widgets}',describeWidgets(action.ids)))}
    if(failed.length)result.push(t('assistantCouldNotSave').replace('{details}',failed.join('; ')));
    return result.join(current.locale==='zh-CN'?'':' ');
  }
  async function clearAssistantTray(workspaceId:string):Promise<string>{
    const current=captureState.current,owner=current.workspaces.find(item=>item.id===workspaceId);
    if(!owner||current.activeId!==workspaceId)throw new Error('The active workspace changed. Nothing was removed; try again.');
    if(!current.presets.length&&!owner.groups.length)return translate(current.locale,'trayAlreadyEmpty');
    if(owner.groups.some(group=>group.widgets.some(entry=>entry.kind==='collected'&&entry.instance?.lockPluginEnabled&&entry.instance.locked)))throw new Error(translate(current.locale,'unlockGroupedWidgets'));
    const groupIds=new Set(owner.groups.map(group=>group.id));
    undo.current=current;
    setState({...current,presets:[],workspaces:current.workspaces.map(item=>item.id===workspaceId?{...item,groups:[],widgets:item.widgets.filter(widget=>!widget.groupId||!groupIds.has(widget.groupId))}:item)});
    for(const group of owner.groups)for(const entry of group.widgets)if(entry.kind==='collected'&&entry.type==='apps'&&appPanel.available)void appPanel.release(entry.id,current.closeAppOnWidgetClose).catch(error=>notify(translate(current.locale,'trayClearedAppError').replace('{name}',entry.name).replace('{detail}',String(error))));
    return `Removed ${current.presets.length} saved shortcut${current.presets.length===1?'':'s'} from the shared tray and ${owner.groups.length} Group${owner.groups.length===1?'':'s'} from ${owner.name}. Undo change restores the saved tray data.`;
  }
  async function deleteAssistantWidgets(workspaceId:string,preserveWidgetId?:string):Promise<string>{
    const current=captureState.current,owner=current.workspaces.find(item=>item.id===workspaceId);
    if(!owner||current.activeId!==workspaceId)throw new Error('The active workspace changed. Nothing was removed; try again.');
    if(owner.role==='dashboard'||owner.role==='library')throw new Error(translate(current.locale,owner.role==='dashboard'?'dashboardModulesFixed':'libraryModulesFixed'));
    if(!owner.widgets.length)return translate(current.locale,'emptyWorkspaceWidgets').replace('{workspace}',owner.name);
    if(preserveWidgetId&&!owner.widgets.some(widget=>widget.id===preserveWidgetId&&widget.type==='aiCommand'))throw new Error(translate(current.locale,'aiCommandChangedBeforeRun'));
    const selection=assistantBulkRemovalSelection(owner.widgets,preserveWidgetId);
    if(!selection.removed.length)return current.locale==='zh-CN'?'没有可移除的其他组件；锁定组件和 AI 指令组件均已保留。':'There are no other unlocked widgets to remove. Locked widgets and this AI Command were kept.';
    return removeAssistantWidgetIds(workspaceId,selection.removed.map(widget=>widget.id),preserveWidgetId,true);
  }
  async function deleteAssistantWorkspace(workspaceId:string):Promise<string>{
    const initial=captureState.current,owner=initial.workspaces.find(item=>item.id===workspaceId);
    if(!owner||initial.activeId!==workspaceId)throw new Error('The active workspace changed. Nothing was deleted; try again.');
    checkWorkspaceRemoval(initial,workspaceId);
    const attachedAppIds=[...owner.widgets.filter(widget=>widget.type==='apps'&&(widget.appPanelOpen||widget.appWasCollected||!!appAttachments[widget.id])).map(widget=>widget.id),...owner.groups.flatMap(group=>group.widgets.filter(entry=>entry.kind==='collected'&&entry.type==='apps'&&entry.instance&&(entry.instance.appPanelOpen||entry.instance.appWasCollected||!!appAttachments[entry.id])).map(entry=>entry.id))];
    const {value}=await commitAfterNativeAppClose(attachedAppIds,(current,requested)=>{
      if(current.activeId!==workspaceId)throw new Error('The workspace changed while its apps were closing. Nothing was deleted.');
      const live=checkWorkspaceRemoval(current,workspaceId);
      const next=removeWorkspaceAndUnlinkCourseEnvironments(current,workspaceId),destination=next.workspaces.find(item=>item.id===next.activeId);
      const closeNote=requested.length?` Sent normal close request for ${requested.length} Apps window${requested.length===1?'':'s'}; Undo restores the workspace data without reopening those windows.`:'';
      return{next,value:`Deleted ${live.name}. Switched to ${destination?.name??'the next workspace'}.${closeNote}`};
    });
    setArrange(false);setLayoutMode(null);return value;
  }
  async function startAssistantTimer(workspaceId:string,seconds:number):Promise<string>{
    const current=captureState.current,owner=current.workspaces.find(item=>item.id===workspaceId);
    if(!owner||current.activeId!==workspaceId)throw new Error(translate(captureState.current.locale,'activeWorkspaceChanged'));
    const size=assistantDimensions(),next=addFocusForAssistantTimer(owner,size.width,size.height,seconds);
    undo.current=current;setState({...current,workspaces:current.workspaces.map(item=>item.id===workspaceId?next:item)});
    const label=seconds%3600===0?`${seconds/3600} hour${seconds===3600?'':'s'}`:seconds%60===0?`${seconds/60} minute${seconds===60?'':'s'}`:`${seconds} seconds`;
    return `Added a Focus widget and started a ${label} timer.`;
  }
  function applyAssistantLayout(plan:LayoutPlan){const current=captureState.current,owner=current.workspaces.find(w=>w.id===current.activeId)!;if(owner.role==='dashboard'){notify(translate(current.locale,'dashboardLayoutFixed'));return false}const size=assistantDimensions(),next=applyLayoutPlan(owner,plan,size.width,size.height);undo.current=current;setState({...current,workspaces:current.workspaces.map(w=>w.id===owner.id?next:w)});notify(translate(current.locale,'aiLayoutApplied').replace('{shortcut}',shortcutModifier+'+Z'))}
  function undoAssistantLayout(){if(!undo.current){notify(translate(captureState.current.locale,'noPreviousLayout'));return}setState(undo.current,false);undo.current=null;notify(translate(captureState.current.locale,'previousLayoutRestored'))}
  async function saveCapturedPdf(workspaceId:string,file:DroppedResource,captureId:string):Promise<{widgetId:string;name:string;sourceId:string}>{
    const previous=capturedPdfAttempts.current.get(captureId),current=captureState.current;
    if(previous){const present=current.workspaces.flatMap(owner=>owner.widgets).find(widget=>widget.id===previous.widgetId&&widget.type==='files'&&widget.fileKey===previous.sourceId);if(!present)throw new Error('The saved PDF shortcut is no longer available. Start a new capture.');return previous}
    const owner=current.workspaces.find(item=>item.id===workspaceId&&(item.role==='study'||item.role==='custom'));
    if(!owner||file.kind!=='pdf'||!file.sourceId)throw new Error('Choose an available course and a PDF document.');
    const widget=createWidgetFromPreset(presetForDroppedResource(file),owner.widgets),next={...current,workspaces:current.workspaces.map(item=>item.id===owner.id?{...item,widgets:[...item.widgets,widget]}:item)};
    commitSnapshot(next);undo.current=current;
    const result={widgetId:widget.id,name:widget.fileName||file.name,sourceId:file.sourceId,workspaceId};capturedPdfAttempts.current.set(captureId,result);return result;
  }
  function operateInterface(action:import('./domain/workbenchActions.ts').InterfaceAction){
    if(action.panel==='gallery'&&(workspace.role==='dashboard'||workspace.role==='library'))throw new Error('Open a course workspace to use its widget gallery.');
    if(action.panel==='rules'){setAutomationDraft('');setSettingsTab('rules');setModal('settings')}
    else{if(action.panel==='commands')setQuery('');setModal(action.panel)}
    return 'Opened '+({gallery:'the widget gallery',trayEdit:'saved shortcuts',sidebarPlugins:'sidebar plugins','notes-home':'Notes home',settings:'Settings',shortcuts:'keyboard shortcuts',commands:'the command palette',rules:'Rules'}[action.panel])+'.';
  }
  const workbench=useStillWorkbench({interfaceAction:operateInterface,viewport:assistantDimensions,getState:()=>captureState.current,commitState:next=>{const previous=captureState.current;commitSnapshot(next);undo.current=previous},layoutHandlers:{save:saveGlobalLayout,apply:applyGlobalLayout,prepare:(id,target,mode)=>applyGlobalLayout(id,target,mode,{activate:false}),rename:renameGlobalLayout,duplicate:duplicateGlobalLayout,delete:deleteGlobalLayout},deleteNote:deleteWorkbenchNote,widgetAction:runWorkbenchWidgetAction,onRuleModeRequired:text=>{setAutomationDraft(text);setSettingsTab('rules');setModal('settings')}});
  const dashboardPage:DashboardHomeProps|undefined=dashboardWorkspace?{dashboard:dashboardWorkspace,library:libraryWorkspace,allWorkspaces:state.workspaces,update:updateWidget,notify,
    showClock:widget=>widget.clockPluginEnabled&&state.globalPluginEnabled?.['clock-timer']!==false
      &&showClockControl(state.clockPluginMode,state.clockPluginColors,state.globalPluginEnabled?.['color-tag']===false?null:widget.tagColor,state.clockPluginColorOverrides),
    workspaceActive:workspace.id===libraryWorkspace?.id,obscured:!!modal||quickCaptureOpen||modeEditorOpen||modeMenuOpen,workspaceChoices:state.workspaces.filter(item=>item.role!=='dashboard').map(item=>({id:item.id,name:displayWorkspaceName(item,state.locale)})),openWorkspace:switchWorkspace,addCalendarEvent:addDashboardCalendarEvent,askAi:()=>setAssistantOpen(true),workspaceTargets:state.workspaces.filter(item=>item.id!==dashboardWorkspace.id&&item.role!=='library').map(item=>({id:item.id,name:displayWorkspaceName(item,state.locale)})),commitWidgets:(added,patches,dashboardLayout)=>commitDashboardWidgets(dashboardWorkspace.id,added,patches,dashboardLayout),globalLayouts:state.globalLayouts,settings:state,saveGlobalLayout,renameGlobalLayout,duplicateGlobalLayout,deleteGlobalLayout,applyGlobalLayout,undoGlobalLayout}:undefined;
  const commands=[{label:translate(state.locale,'openAiAssistant'),run:()=>setAssistantOpen(true)},{label:translate(state.locale,'quickNote'),run:quickCaptureNote},...navigationWorkspaces.map(w=>({label:translate(state.locale,'switchWorkspaceByName').replace('{workspace}',displayWorkspaceName(w,state.locale)),run:()=>switchWorkspace(w.id)})),{label:translate(state.locale,'createWorkspace'),run:createWorkspaceTab},...(workspace.role==='dashboard'||workspace.role==='library'?[]:[{label:translate(state.locale,'addWidget'),run:()=>setModal('gallery')}]),{label:translate(state.locale,'settings'),run:()=>{setSettingsTab('general');setModal('settings')}},{label:translate(state.locale,'appearance'),run:()=>{setSettingsTab('appearance');setModal('settings')}},{label:translate(state.locale,'keyboardShortcuts'),run:()=>setModal('shortcuts')},...(workspace.role==='dashboard'||workspace.role==='library'?[]:[{label:translate(state.locale,'arrangeWorkspace'),run:()=>setArrange(true)}]),{label:translate(state.locale,sidebarPeek?'hideSidebar':'showSidebar'),run:toggleSidebar},{label:translate(state.locale,widgetTrayHidden?'showBottomAppsBar':'hideBottomAppsBar'),run:toggleWidgetTray}];
  useEffect(()=>{function onKey(event:KeyboardEvent){if(event.isComposing||modal||quickCaptureOpen||modeEditorOpen)return;const tabChord=event.ctrlKey&&!event.altKey&&!event.metaKey;if(tabChord&&event.key.toLocaleLowerCase()==='t'){event.preventDefault();if(!event.repeat)event.shiftKey?reopenClosedWorkspaceTab():createWorkspaceTab();return}if(tabChord&&!event.shiftKey&&event.key.toLocaleLowerCase()==='w'){event.preventDefault();if(!event.repeat)closeWorkspaceTab(captureState.current.activeId);return}const editing=!!(event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable=true],[role=textbox]');const action=shortcutAction(event,state.shortcuts,editing);if(!action)return;if((action==='overview'||action==='undo'||action.startsWith('workspace:'))&&editing)return;if(action==='clickThrough'&&!state.enableWholeWindowClickThrough)return;event.preventDefault();if(!event.repeat)runShortcut(action)}document.addEventListener('keydown',onKey);return()=>document.removeEventListener('keydown',onKey)},[state,modal,quickCaptureOpen,modeEditorOpen]);
  const matches=commands.filter(c=>c.label.toLowerCase().includes(query.toLowerCase()));
  const widgetTrayVisible=!widgetTrayHidden;
  const workspaceTabsElement=<div className="workspace-tabs" role="tablist" aria-label={translate(state.locale,'workspaceTabs')}>
    <div className="workspace-tab-track" ref={workspaceTabTrack}>
      {navigationWorkspaces.map(w=>{
        const active=w.id===state.activeId;
        return <div key={w.id} data-workspace-id={w.id} className={'workspace-tab'+(active?' active':'')+(draggingTabId===w.id?' dragging':'')+(workspaceHasFinishedTimer(w)?' timer-finished':'')} onPointerDown={event=>beginWorkspaceTabDrag(event,w.id)}>
          <button type="button" role="tab" aria-selected={active} className="workspace-tab-main" title={displayWorkspaceName(w,state.locale)} onClick={()=>{if(suppressWorkspaceTabClick.current){suppressWorkspaceTabClick.current=false;return}switchWorkspace(w.id)}} onAuxClick={event=>{if(event.button===1){event.preventDefault();closeWorkspaceTab(w.id)}}}>
            <span className="workspace-tab-label">{displayWorkspaceName(w,state.locale)}</span>
            {workspaceHasFinishedTimer(w)&&<span className="workspace-tab-timer" aria-label={translate(state.locale,'timerFinished')}/>}
          </button>
          {w.role!=='library'&&<button type="button" className="workspace-tab-close" aria-label={translate(state.locale,'closeWorkspaceTab').replace('{workspace}',displayWorkspaceName(w,state.locale))} title={translate(state.locale,'closeWorkspaceTab')} onClick={event=>{event.stopPropagation();closeWorkspaceTab(w.id)}}>×</button>}
        </div>;
      })}
    </div>
    <button type="button" className="workspace-tab-add" aria-label={translate(state.locale,'newWorkspace')} title={translate(state.locale,'newWorkspace')} onClick={createWorkspaceTab}><Icon name="add"/></button>
  </div>;
   return <LocaleContext.Provider value={state.locale}><NotesHomeContent.Provider value={(widgetId,onOpened)=> <NotesHome openNote={entry=>{openNoteFromHistory(entry,widgetId);onOpened()}} entries={allSavedNotes(state)} create={createSharedNote} edit={updateSharedNote} remove={deleteSharedNote}/> }><div lang={state.locale} className={"app canvas-app sidebar-expanded"+(workspaceSwitching?' workspace-switching':'')+(sidebarHidden?' sidebar-hidden':'')+(sidebarPeek?' sidebar-peek-open':'')+(widgetTrayHidden?' widget-tray-hidden':'')+(assistantOpen?' assistant-open':'')}>{state.background!=='transparent'&&<div className={'liquid-chrome-backdrop '+(state.glass.backgroundEffect==='light-wallpaper'?'light-wallpaper-backdrop':'wave-wallpaper-backdrop')} aria-hidden="true"/>}{sidebarAutoCollapse&&<div className="sidebar-reveal-zone" aria-hidden="true" onPointerEnter={openSidebarPeek} onPointerLeave={closeSidebarPeek}/>}<aside id="workspace-sidebar" className="sidebar" onPointerEnter={openSidebarPeek} onPointerLeave={closeSidebarPeek}><div className="brand"><span className="brand-mark"><BrandMark/></span><span className="brand-text">formā</span></div><p className="eyebrow side-label">{translate(state.locale,'workspaces')}</p><nav className="nav" aria-label={translate(state.locale,'workspaces')}>{navigationWorkspaces.map((w,index)=><div className="workspace-nav-row" key={w.id}><button data-workspace-drop-target={w.id} data-drop-active={workspaceDropTarget===w.id||undefined} className={(w.id===state.activeId?'active ':'')+(workspaceDropTarget===w.id?'workspace-drop-active':'')} aria-current={w.id===state.activeId?'page':undefined} title={displayWorkspaceName(w,state.locale)+' '+translate(state.locale,'workspaceSuffix')+(workspaceHasFinishedTimer(w)?' · '+translate(state.locale,'timerFinished'):'')} aria-label={displayWorkspaceName(w,state.locale)+' '+translate(state.locale,'workspaceSuffix')+(workspaceHasFinishedTimer(w)?' · '+translate(state.locale,'timerFinished'):'')} onClick={()=>switchWorkspace(w.id)}><Icon name={w.role==='library'?'files':w.role==='study'?'study':'arrange'}/><span className="nav-name">{displayWorkspaceName(w,state.locale)}</span><span className={'workspace-status-dot '+(workspaceHasFinishedTimer(w)?'timer-finished':'')} aria-hidden="true" title={workspaceHasFinishedTimer(w)?translate(state.locale,'timerFinished'):translate(state.locale,'noCompletedTimer')}/><kbd>{index+1}</kbd></button>{w.role!=='library'&&<button type="button" className="workspace-nav-remove"
       aria-label={(state.locale==='zh-CN'?'删除工作区 ':'Delete workspace ')+w.name}
       title={translate(state.locale,'removeWorkspace')}
       onClick={()=>closeWorkspaceTab(w.id)}>×</button>}</div>)}</nav><button className="new-workspace" onClick={createWorkspaceTab} aria-label={translate(state.locale,'newWorkspace')} title={translate(state.locale,'newWorkspace')}><Icon name="add"/><span className="nav-name">{translate(state.locale,'newWorkspace')}</span></button><div className="sidebar-bottom"><div className="sidebar-plugin-list">{state.sidebarPlugins.map(plugin=>plugin==='stack'?<button key={plugin} title={translate(state.locale,'sidebarStack')} aria-label={translate(state.locale,'sidebarStack')} onClick={stackWidgets}><Icon name="stack"/><span className="nav-name">{translate(state.locale,'stack')}</span></button>:<div className="sidebar-plugin-action" key={plugin}><button title={translate(state.locale,'sidebarLayoutHelp')} aria-label={translate(state.locale,'layout')} aria-pressed={layoutMode!==null} onClick={()=>setLayoutMode(current=>current===null?'picker':null)}><Icon name="arrange"/><span className="nav-name">{translate(state.locale,'layout')}</span></button>{layoutMode!==null&&<button type="button" className="sidebar-plugin-close" title={translate(state.locale,'sidebarExitLayout')} aria-label={translate(state.locale,'sidebarExitLayout')} onClick={()=>setLayoutMode(null)}>×</button>}</div>)}</div><button title={translate(state.locale,'sidebarAddPlugin')} aria-label={translate(state.locale,'sidebarAddPlugin')} onClick={()=>setModal('sidebarPlugins')}><Icon name="add"/><span className="nav-name">{translate(state.locale,'addPlugin')}</span></button><div className="sidebar-study-tools"><button title={translate(state.locale,'aiAssistant')} aria-label={translate(state.locale,'aiAssistant')} aria-expanded={assistantOpen} aria-controls="ai-sidebar" onClick={()=>setAssistantOpen(value=>!value)}><Icon name="ai"/><span className="nav-name">{translate(state.locale,'aiAssistant')}</span></button></div><button title={translate(state.locale,'settings')} aria-label={translate(state.locale,'settings')} onClick={()=>{setAutomationDraft('');setSettingsTab('general');setModal('settings')}}><Icon name="settings"/><span className="nav-name">{translate(state.locale,'settings')}</span></button><div className="profile"><div className="avatar">Y</div><div>{translate(state.locale,'workspaceProfile')}<small>{chromeLauncher.native?translate(state.locale,'desktopLocal'):translate(state.locale,'previewLocal')}</small></div></div></div></aside>
    <main className={"main"+(workspace.role==='dashboard'?' main-dashboard':'')}><header className="topbar"><div className="workspace-heading"><h1 className="topbar-workspace-name" title={displayWorkspaceName(workspace,state.locale)}>{displayWorkspaceName(workspace,state.locale)}</h1>{!sidebarAutoCollapse&&<button type="button" className="workspace-sidebar-toggle" aria-controls="workspace-sidebar" aria-label={translate(state.locale,sidebarPeek?'hideSidebar':'showSidebar')} title={translate(state.locale,sidebarPeek?'hideSidebar':'showSidebar')} aria-expanded={sidebarPeek} aria-pressed={sidebarPinned} onClick={toggleSidebar}><Icon name="sidebar"/></button>}</div><div className="topbar-media"><NowPlayingPill locale={state.locale} notify={notify}/><SystemVolume/></div><div className="workbench-shortcuts"><TopbarActivity workspaces={state.workspaces} clockPluginEnabled={state.globalPluginEnabled?.['clock-timer']!==false} saveStatus={storage} openWorkspace={switchWorkspace} updateWidget={updateWidget} openTimer={openTopbarTimer} inspectSave={notify}/><div className="workbench-layout-tools"><StudyModeMenu modes={studyModes} activeMode={activeStudyMode} onOpenChange={setModeMenuOpen} select={id=>{try{notify(selectStudyMode(id))}catch(error){notify(error instanceof Error?error.message:String(error))}}} edit={()=>setModeEditorOpen(true)}/>{workspace.role!=='dashboard'&&workspace.role!=='library'&&<button type="button" onClick={()=>{setLayoutSaveSourceId(workspace.id);setName('');setFormError('');setModal('saveLayout')}}>{state.locale==='zh-CN'?'保存布局':'Save layout'}</button>}</div><div className="workbench-utility-tools"><button type="button" className="widget-overlap-toggle" aria-pressed={state.preventWidgetOverlap===true} onClick={toggleWidgetOverlap}
      title={state.locale==='zh-CN'?'防止工作区组件重叠':'Keep canvas widgets from overlapping'}><Icon name="arrange"/>{state.locale==='zh-CN'?'防重叠':'No overlap'}</button><TopbarAiButton activity={assistantActivity} open={assistantOpen} toggle={()=>setAssistantOpen(value=>!value)}/><button type="button" className="console-launcher" aria-expanded={consoleOpen} aria-label={state.locale==='zh-CN'?'打开控制台':'Open Console'} onClick={()=>setConsoleOpen(value=>!value)}><Icon name="settings"/>{state.locale==='zh-CN'?'控制台':'Console'}</button></div></div></header>{workspaceTabsElement}<div className="content">
    {arrange&&workspace.role!=='dashboard'&&workspace.role!=='library'&&<div className="workspace-tools"><span className="muted">{translate(state.locale,'makeSpaceYours')}</span><button onClick={()=>{setName(workspace.name);setFormError('');setModal('rename')}}>{translate(state.locale,'rename')}</button><button onClick={duplicate}>{translate(state.locale,'duplicateWorkspace')}</button><button onClick={()=>closeWorkspaceTab(workspace.id)} disabled={state.workspaces.length===1}>{translate(state.locale,'removeWorkspace')}</button></div>}
    {state.workspaces.filter(w=>visited.current.has(w.id)).map(w=><div key={w.id} className="workspace-surface" hidden={w.id!==state.activeId} inert={w.id!==state.activeId}>{w.role==='library'?<LibraryHome dashboardPage={dashboardPage} modeContext={activeModeContext} downloadDirectoryId={activeStudyMode.downloadDirectory?.id} workspace={w} workspaces={state.workspaces} update={updateWidget} notify={notify} workspaceActive={w.id===state.activeId} links={state.workspaces.flatMap(owner=>owner.groups.flatMap(group=>group.shortcuts.map(link=>({...link,workspaceId:owner.id,workspaceName:displayWorkspaceName(owner,state.locale),groupName:group.name||translate(state.locale,'group')}))))} openLink={(workspaceId,link)=>openGroupResource(workspaceId,link)} addFolder={addLibraryFolder} addInbox={ensureLibraryInbox} removeFolder={removeWidget}/>:w.role==='dashboard'?null:<WorkspaceCanvas workspaceId={w.id} preventWidgetOverlap={state.preventWidgetOverlap===true} extendedCanvas={w.extendedCanvas===true} modeContext={studyModeContext(resolveStudyMode(studyModes,state.defaultStudyModeId,state.courseStudyModeDefaults,w.id))} saveDirectory={resolveStudyMode(studyModes,state.defaultStudyModeId,state.courseStudyModeDefaults,w.id).saveDirectory?.id??''} modeDownloadDirectoryId={resolveStudyMode(studyModes,state.defaultStudyModeId,state.courseStudyModeDefaults,w.id).downloadDirectory?.id??''} workspaceChoices={state.workspaces.map(item=>({id:item.id,name:item.name}))} openWorkspace={switchWorkspace} canvasFrameRate={state.canvasFrameRate} minimizeModifiers={state.shortcuts.minimizeModifiers} transferWidget={transferWidget} setWorkspaceDropTarget={setWorkspaceDropTarget} editTray={()=>setModal('trayEdit')} openInstalledApp={(app,source)=>launchInstalledApp(w.id,app,source)} widgetTrayVisible={widgetTrayVisible} toggleWidgetTray={toggleWidgetTray} openAppsDialog={()=>openAppsTrayDialog(w.id)} appAttachments={appAttachments} appOpenResult={appOpenResult} appAttachmentHandled={finishAppAttachment} pickApp={(id,at,width)=>pickApp(w.id,id,at,width)} saveApp={saveAppWidget} presets={state.presets} savePresets={savePresets} openDropped={(items,at,width)=>openDropped(w.id,items,at,width)} openPreset={(preset,at,width)=>openPreset(w.id,preset,at,width)} editPreset={editPreset} removePreset={removePreset} renamePreset={startPresetRename} renameGroup={id=>startGroupRename(w.id,id)} widgets={w.widgets} groups={w.groups} updateGroup={(id,patch)=>changeGroup(w.id,id,patch)} saveToGroup={(widget,groupId,preserveUndo)=>saveWidgetInGroup(w.id,widget,groupId,preserveUndo)} openGroup={(id,at,width)=>showGroup(w.id,id,at,width)} editGroup={editGroup} removeGroup={id=>removeGroup(w.id,id)} openGroupWidget={(entry,at,width)=>openGroupWidget(w.id,entry,at,width)} update={updateWidget} add={addWidget} remove={removeWidget} begin={()=>{undo.current=state}} bringToFront={bringToFront} notify={notify} obscured={!!modal||quickCaptureOpen||modeEditorOpen||modeMenuOpen||consoleOpen} workspaceActive={w.id===state.activeId} openResource={(link,at)=>openGroupResource(w.id,link,at)} startupDeferredIds={startupDeferred} startupRelaunch={startWidget} widgetRelaunchPluginStatus={state.widgetRelaunchPluginStatus} screenshotPluginMode={state.screenshotPluginMode} screenshotPluginColors={state.screenshotPluginColors} screenshotPluginColorOverrides={state.screenshotPluginColorOverrides} clockPluginMode={state.clockPluginMode} clockPluginColors={state.clockPluginColors} clockPluginColorOverrides={state.clockPluginColorOverrides} showAppAttachAction={state.showAppAttachAction} showAppDetachAction={state.showAppDetachAction} showAppSaveAction={state.showAppSaveAction} showWidgetExportPngAction={state.showWidgetExportPngAction} layoutMode={layoutMode} setLayoutMode={setLayoutMode} globalPluginEnabled={state.globalPluginEnabled}/>}</div>)}
    <footer className="footer"><span><i className="dot"/>{storage}</span><span>{chromeLauncher.native?'DESKTOP':'PREVIEW'}</span></footer></div></main>
    <AssistantPanel settingsHost={assistantSettingsHost} onPromptSubmitted={prompt=>{if(pendingFavoriteClarification.current&&!/^(?:all|everything|all of them|全部|所有|所有项目)$/i.test(prompt.trim()))pendingFavoriteClarification.current=false}} onActivityChange={setAssistantActivity} embedChrome={(app,source)=>embedAssistantChrome(workspace.id,app,source)} workspace={workspace} workspaces={state.workspaces.map(item=>({id:item.id,name:item.name}))} canDeleteWorkspace={state.workspaces.length>1} sidebarPlugins={state.sidebarPlugins} trayItems={assistantTrayItems(state.presets,workspace.groups)} open={assistantOpen} close={()=>{pendingFavoriteClarification.current=false;workbench.resetDirectWorkbench();setAssistantOpen(false)}} dimensions={assistantDimensions} apply={applyAssistantLayout} act={applyAssistantActions} moveFile={moveAssistantFile} addCalendarEvents={addAssistantCalendarEvents} startTimer={startAssistantTimer} clearTray={clearAssistantTray} deleteWidgets={deleteAssistantWidgets} deleteWorkspace={deleteAssistantWorkspace} undo={undoAssistantLayout} assistantFastExecutionEnabled={state.assistantFastExecutionEnabled} modeContext={activeModeContext} workbenchContext={workbench.workbenchContext} executeWorkbench={workbench.executeWorkbench} directWorkbenchRequest={directModeOrWorkbench} canHandleDirectWorkbenchRequest={prompt=>isFavoriteCommand(prompt)||pendingFavoriteClarification.current&&/^(?:all|everything|all of them|全部|所有|所有项目)$/i.test(prompt.trim())||resolveAssistantGroupRequest(prompt,captureState.current.workspaces)!==null||state.assistantFastExecutionEnabled&&(!!requestedStudyMode(prompt)||workbench.canHandleDirectWorkbenchRequest(prompt))} canFastExecuteDirectRequest={prompt=>isFavoriteCommand(prompt)||pendingFavoriteClarification.current&&/^(?:all|everything|all of them|全部|所有|所有项目)$/i.test(prompt.trim())||['collect','restore'].includes(resolveAssistantGroupRequest(prompt,captureState.current.workspaces)?.kind??'')} resetDirectWorkbench={()=>{pendingFavoriteClarification.current=false;workbench.resetDirectWorkbench()}}/>
    <StudyModeEditor open={modeEditorOpen} modes={studyModes} defaultModeId={state.defaultStudyModeId??DEFAULT_STUDY_MODE_ID} courseName={workspace.role==='study'||workspace.role==='custom'?workspace.name:''} courseModeId={state.courseStudyModeDefaults?.[workspace.id]??activeStudyMode.id} onClose={()=>setModeEditorOpen(false)} onSave={saveStudyModeSettings}/><QuickCapture open={quickCaptureOpen} workspaces={state.workspaces} onClose={()=>setQuickCaptureOpen(false)} onSaved={notify} onSavePdf={saveCapturedPdf} onCaptureSaved={async(captureId,resource)=>{const result=automationCaptureInbox.recordSavedCapture(captureId,resource);if(!result.ok)throw new Error(result.message)}}/>
    {modal==='saveLayout'&&<Modal title={state.locale==='zh-CN'?'保存布局':'Save layout'} close={()=>setModal(null)}><form onSubmit={event=>{event.preventDefault();try{notify(saveGlobalLayout(name,layoutSaveSourceId));setModal(null)}catch(error){setFormError(String(error))}}}><label className="field-label">{state.locale==='zh-CN'?'布局名称':'Layout name'}<input className="palette-input" aria-label="Layout name" value={name} maxLength={60} autoFocus onChange={event=>setName(event.target.value)}/></label>{formError&&<p role="alert" className="widget-error">{formError}</p>}<button className="primary" type="submit" disabled={!name.trim()}>{state.locale==='zh-CN'?'保存':'Save'}</button></form></Modal>}
    {modal==='trayEdit'&&<Modal title={translate(state.locale,'manageSavedShortcuts')} close={()=>setModal(null)}><TrayEditor widgets={workspace.widgets} groups={workspace.groups} presets={state.presets} add={type=>type==='apps'?openAppsTrayDialog(workspace.id):addWidget(type)} editPreset={editPreset} renamePreset={startPresetRename} removePreset={removePreset} editGroup={editGroup} renameGroup={id=>startGroupRename(workspace.id,id)} openGroup={id=>{showGroup(workspace.id,id);setModal(null)}} removeGroup={id=>removeGroup(workspace.id,id)} removeWidget={removeWidget} hideSidebar={hideSidebar} hideWidgetTray={hideWidgetTray} arrange={()=>{setArrange(value=>!value);setModal(null)}} attach={()=>openAppsTrayDialog(workspace.id)}/></Modal>}
    {modal==='renameSaved'&&savedRename&&<Modal title={translate(state.locale,savedRename.kind==='group'?'renameGroup':'renameSavedShortcut')} close={cancelSavedRename}><form onSubmit={event=>{event.preventDefault();saveSavedRename()}}><label className="field-label">{translate(state.locale,'name')}<input className="palette-input" aria-label={translate(state.locale,'savedItemName')} value={savedRename.name} maxLength={60} autoFocus required onChange={event=>setSavedRename(current=>current?{...current,name:event.target.value}:current)} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();cancelSavedRename()}}}/></label>{formError&&<p className="widget-error" role="alert">{formError}</p>}<div className="tray-editor-actions"><button type="button" onClick={cancelSavedRename}>{translate(state.locale,'cancel')}</button><button className="primary" type="submit">{translate(state.locale,'saveName')}</button></div></form></Modal>}
    {modal==='deleteWorkspace'&&workspaceRemoval&&<Modal
      title={state.locale==='zh-CN'?`删除「${workspaceRemoval.name}」？`:`Delete “${workspaceRemoval.name}”?`}
      close={closeWorkspaceRemoval}>
      <p className="notice">{state.locale==='zh-CN'?'此工作区及其组件将被移除。可以使用撤销恢复。':'This removes the workspace and its widgets. You can undo the change.'}</p>
      {formError&&<p className="notice" role="alert">{formError}</p>}
      <div className="tray-editor-actions">
        <button autoFocus type="button" onClick={closeWorkspaceRemoval}>{translate(state.locale,'cancel')}</button>
        <button type="button" className="danger" onClick={()=>removeWorkspace(workspaceRemoval.id)}>{state.locale==='zh-CN'?'删除工作区':'Delete workspace'}</button>
      </div>
    </Modal>}
    {modal==='delete'&&pendingRemoval&&<Modal title={translate(state.locale,pendingRemoval.kind==='group'?'deleteGroupTitle':'removeItemTitle').replace('{name}',pendingRemoval.name)} close={()=>{setPendingRemoval(null);setModal(null)}}><p className="notice">{translate(state.locale,pendingRemoval.kind==='widget'?'removeGroupCardNote':'deleteGroupContentsNote')}</p><div className="tray-editor-actions"><button autoFocus onClick={()=>{setPendingRemoval(null);setModal(null)}}>{translate(state.locale,'cancel')}</button><button onClick={()=>performRemoval(pendingRemoval)}>{translate(state.locale,pendingRemoval.kind==='group'?'deleteAll':'confirmRemoval')}</button></div></Modal>}
    {modal==='gallery' &&<Modal title={translate(state.locale,'addWidget')} close={()=>setModal(null)}><p className="notice">{translate(state.locale,'widgetBelongsToWorkspace')}</p>{widgetTypes.map(type=><button className="gallery-item" key={type} onClick={()=>addWidget(type)}><Icon name={widgetRegistry[type].icon}/><span>{translate(state.locale,'widget_'+type)}<small>{translate(state.locale,'widgetDesc_'+type)}</small></span><span>+</span></button>)}</Modal>}
    {modal==='sidebarPlugins'&&<Modal title={translate(state.locale,'addSidebarPlugin')} close={()=>setModal(null)}><p className="notice">{translate(state.locale,'addSidebarToolsHelp')}</p><button className="gallery-item" aria-label={translate(state.locale,'addStackPlugin')} disabled={state.sidebarPlugins.includes('stack')} onClick={()=>addSidebarPlugin('stack')}><Icon name="stack"/><span>{translate(state.locale,'stack')}<small>{translate(state.locale,'stackPluginDescription')}</small></span><span>{state.sidebarPlugins.includes('stack')?translate(state.locale,'added'):translate(state.locale,'addPlugin')}</span></button><button className="gallery-item" aria-label={translate(state.locale,'addLayoutPlugin')} disabled={state.sidebarPlugins.includes('layout')} onClick={()=>addSidebarPlugin('layout')}><Icon name="arrange"/><span>{translate(state.locale,'layout')}<small>{translate(state.locale,'layoutPluginDescription')}</small></span><span>{state.sidebarPlugins.includes('layout')?translate(state.locale,'added'):translate(state.locale,'addPlugin')}</span></button></Modal>}{modal==='group'&&selectedGroup&&<Modal title={selectedGroup.name||translate(state.locale,'editGroup')} close={()=>setModal(null)}><GroupEditor key={selectedGroup.id+'-'+groupMode} group={selectedGroup} presets={state.presets} initialMode={groupMode} update={patch=>changeGroup(workspace.id,selectedGroup.id,patch)} openLink={link=>{openGroupResource(workspace.id,link);setModal(null)}} openWidget={entry=>{openGroupWidget(workspace.id,entry);setModal(null)}}/></Modal>}
    {modal==='preset'&&presetDraft&&<Modal title={translate(state.locale,presetDraft.preset?'editCustomPreset':'customPreset')+' '+translate(state.locale,'widget_'+presetDraft.type)} close={()=>setModal(null)}><PresetEditor key={presetDraft.preset?.id??presetDraft.type} type={presetDraft.type} preset={presetDraft.preset} save={savePreset} close={()=>setModal(null)}/></Modal>}
    {modal==='apps'&&appTarget&&<Modal title={translate(state.locale,'attachOpenAppTitle')} close={()=>setModal(null)}><AppWindowPicker saveAppShortcutsOnAttach={state.saveAppShortcutsOnAttach} attach={(window,source,name,save)=>addManagedApp(source,name,save,window)} open={(source,name,save,icon,prepared)=>addManagedApp(source,name,save,undefined,icon,prepared)} close={()=>setModal(null)}/></Modal>}
    {modal==='appsTray'&&appTarget&&<Modal title={translate(state.locale,'apps')} close={()=>setModal(null)}><div className="apps-dialog-tabs" role="tablist" aria-label={translate(state.locale,'appsActions')}><button role="tab" aria-selected={appsDialogMode==='attach'} onClick={()=>setAppsDialogMode('attach')}>{translate(state.locale,'attachOpenApp')}</button><button role="tab" aria-selected={appsDialogMode==='shortcut'} onClick={()=>{setPresetDraft({type:'apps'});setAppsDialogMode('shortcut')}}>{translate(state.locale,'addSavedShortcut')}</button></div>{appsDialogMode==='attach'?<AppWindowPicker saveAppShortcutsOnAttach={state.saveAppShortcutsOnAttach} attach={(window,source,appName,save)=>addManagedApp(source,appName,save,window)} open={(source,appName,save,icon,prepared)=>addManagedApp(source,appName,save,undefined,icon,prepared)} close={()=>setModal(null)}/>:<PresetEditor key={presetDraft?.type+'-'+presetDraft?.preset?.id} type="apps" preset={presetDraft?.preset} save={savePreset} close={()=>setModal(null)}/>}</Modal>}
    {modal==='shortcuts'&&<Modal title={translate(state.locale,'keyboardShortcuts')} close={()=>setModal(null)}><ShortcutSettings shortcuts={state.shortcuts} save={saveShortcuts} close={()=>setModal(null)}/></Modal>}
    {consoleOpen&&<StillConsole open activity={assistantActivity} state={state} workspace={workspace} close={()=>setConsoleOpen(false)} switchWorkspace={switchWorkspace} deleteWorkspace={closeWorkspaceTab} createWorkspace={()=>{setConsoleOpen(false);createWorkspaceTab()}} renameWorkspace={()=>{setConsoleOpen(false);setName(workspace.name);setFormError('');setModal('rename')}} activeMode={activeStudyMode} studyModes={studyModes} selectMode={id=>notify(selectStudyMode(id))} manageModes={()=>setModeEditorOpen(true)} saveInstructions={saveConsoleInstructions} assistantSettingsRef={setAssistantSettingsHost} updateTypeAddon={(type,addon,enabled)=>setState(current=>setTypeAddon(current,type,addon,enabled))} locateWidget={(workspaceId,widgetId)=>{
      if(state.activeId!==workspaceId)switchWorkspace(workspaceId);
      setConsoleOpen(false);
      requestAnimationFrame(()=>{
        const target=document.getElementById('widget-'+widgetId)??document.querySelector<HTMLElement>(`[data-module-id="${widgetId}"]`);
        const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target?.scrollIntoView({behavior:reduceMotion?'instant':'smooth',block:'center'});
        bringToFront(widgetId);
      });
    }} updateWidget={updateWidget} togglePlugin={id=>setState(current=>({...current,globalPluginEnabled:{...current.globalPluginEnabled,[id]:!(current.globalPluginEnabled?.[id]??true)}}))} saveLayout={()=>{setConsoleOpen(false);setLayoutSaveSourceId(workspace.id);setName('');setFormError('');setModal('saveLayout')}} applyLayout={(id,targetId,mode)=>{void applyGlobalLayout(id,targetId,mode).then(notify).catch(error=>notify(String(error)))}} renameLayout={(id,value)=>notify(renameGlobalLayout(id,value))} duplicateLayout={id=>notify(duplicateGlobalLayout(id))} deleteLayout={id=>notify(deleteGlobalLayout(id))}/>}
    {modal==='tutorial'&&<Modal title={translate(state.locale,'welcomeToStill')} close={finishTutorial}><GettingStartedTour shortcuts={state.shortcuts} onFinish={finishTutorial} onOpenAssistant={()=>{finishTutorial();setAssistantOpen(true)}}/></Modal>}
    {modal==='settings'&&<Modal title={translate(state.locale,'settings')} close={()=>setModal(null)}><div className="settings-dialog"><div className="settings-tabs" role="tablist" aria-label={translate(state.locale,'settingsPages')}>{([{id:'general',label:translate(state.locale,'general')},{id:'appearance',label:translate(state.locale,'appearance')},{id:'rules',label:state.locale==='zh-CN'?'自动规则':'Rules'}] as const).map(tab=><button key={tab.id} id={'settings-tab-'+tab.id} type="button" role="tab" aria-selected={settingsTab===tab.id} aria-controls={'settings-'+tab.id} onClick={()=>setSettingsTab(tab.id)}>{tab.label}</button>)}</div>{settingsTab==='general'&&<GeneralSettings locale={state.locale} appShutdownBehavior={state.appShutdownBehavior} closeAppOnWidgetClose={state.closeAppOnWidgetClose} saveAppShortcutsOnAttach={state.saveAppShortcutsOnAttach} showAppAttachAction={state.showAppAttachAction} showAppDetachAction={state.showAppDetachAction} showAppSaveAction={state.showAppSaveAction} showWidgetExportPngAction={state.showWidgetExportPngAction} widgetRelaunchMode={state.widgetRelaunchMode} widgetRelaunchColors={state.widgetRelaunchColors} background={state.background} passThroughTransparentBackground={state.passThroughTransparentBackground} enableWholeWindowClickThrough={state.enableWholeWindowClickThrough} clickThroughActive={clickThroughActive} canvasFrameRate={state.canvasFrameRate} sidebarAutoCollapse={sidebarAutoCollapse} setSidebarAutoCollapse={changeSidebarAutoCollapse} followWidgetToWorkspace={state.followWidgetToWorkspace} autoOpenCourseEnvironments={state.autoOpenCourseEnvironments} assistantFastExecutionEnabled={state.assistantFastExecutionEnabled} startup={startup} startupLoading={startupLoading} setStartupEnabled={enabled=>void setStartupEnabled(enabled)} toggleClickThrough={()=>void toggleClickThrough()} shortcuts={state.shortcuts} openShortcuts={()=>setModal('shortcuts')} runTutorial={()=>setModal('tutorial')} setRelaunchColor={setRelaunchColor} applyRelaunchModeToAll={()=>applyRelaunchMode(state.widgetRelaunchMode)} update={patch=>setState(s=>({...s,...patch}))}/>}{settingsTab==='appearance'&&<section className="settings-page" role="tabpanel" id="settings-appearance" aria-labelledby="settings-tab-appearance"><AppearanceSettings state={state} update={patch=>setState(s=>({...s,...patch}))}/></section>}{settingsTab==='plugins'&&<section className="settings-page" role="tabpanel" id="settings-plugins" aria-labelledby="settings-tab-plugins"><h3>{translate(state.locale,'sidebarPlugins')}</h3>{state.sidebarPlugins.includes('stack')&&<div className="settings-row"><span>{translate(state.locale,'stack')}</span><button type="button" aria-label={translate(state.locale,'removeStackPlugin')} onClick={()=>removeSidebarPlugin('stack')}>{translate(state.locale,'remove')}</button></div>}{state.sidebarPlugins.includes('layout')&&<div className="settings-row"><span>{translate(state.locale,'layout')}<small>{translate(state.locale,'layoutPluginDescription')}</small></span><button type="button" aria-label={translate(state.locale,'removeLayoutPlugin')} onClick={()=>removeSidebarPlugin('layout')}>{translate(state.locale,'remove')}</button></div>}{state.sidebarPlugins.length===0&&<p className="notice">{translate(state.locale,'noSidebarPlugins')}</p>}<WidgetPluginsSettings state={state} update={patch=>setState(s=>({...s,...patch}))} setRelaunchStatus={setRelaunchPluginStatus} setRelaunchColor={setRelaunchColor} setScreenshotColor={setScreenshotColor} setClockColor={setClockColor}/></section>}{settingsTab==='rules'&&<section className="settings-page settings-rules-page" role="tabpanel" id="settings-rules" aria-labelledby="settings-tab-rules"><AutomationPanel runner={workbench.runner} catalog={workbench.catalog} initialDraft={automationDraft} requireLayoutMode={!!automationDraft}/>{isTauri()&&<button type="button" onClick={()=>void workbench.runner.hideToTray().then(result=>{if(!result.ok)notify(result.message)})}>{state.locale==='zh-CN'?'缩到系统托盘':'Keep running in system tray'}</button>}</section>}</div></Modal>}
    {(modal==='create'||modal==='rename')&&<Modal title={translate(state.locale,modal==='create'?'createWorkspaceTitle':'renameWorkspace')} close={()=>setModal(null)}><form onSubmit={e=>{e.preventDefault();submitWorkspace()}}><label className="field-label">{translate(state.locale,'workspaceName')}<input className="palette-input" aria-label={translate(state.locale,'workspaceName')} placeholder={translate(state.locale,'workspaceNamePlaceholder')} value={name} maxLength={60} onChange={e=>setName(e.target.value)} autoFocus/></label>{modal==='create'&&<><p className="notice">{translate(state.locale,'workspaceCreateHelp')}</p><div className="widget-choices">{widgetTypes.map(type=><label key={type}><input type="checkbox" checked={chosen.includes(type)} onChange={e=>setChosen(e.target.checked?[...chosen,type]:chosen.filter(t=>t!==type))}/><Icon name={widgetRegistry[type].icon}/>{translate(state.locale,'widget_'+type)}</label>)}</div></>}{formError&&<p className="widget-error" role="alert">{formError}</p>}<button className="primary full" type="submit">{translate(state.locale,modal==='create'?'createWorkspace':'saveName')}</button></form></Modal>}
    {modal==='course-environments'&&courseEnvironmentOffer&&<Modal title={translate(state.locale,'classesStarting')} close={dismissCourseEnvironmentOffer}><p className="notice">{translate(state.locale,'courseEnvironmentOfferDescription')}</p><p className="notice">{translate(state.locale,'courseEnvironmentRuntimeNote')}</p>{courseEnvironmentOffer.map(group=><div key={group.workspaceId} className="course-environment-offer"><p><strong>{group.workspaceName}</strong><small>{group.occurrences.map(item=>item.courseTitle).join(', ')}</small></p><button className="gallery-item" type="button" onClick={()=>openScheduledCourseEnvironment(group.workspaceId)}>{translate(state.locale,'openCourseEnvironment').replace('{workspace}',group.workspaceName)}</button></div>)}<div className="tray-editor-actions"><button type="button" onClick={dismissCourseEnvironmentOffer}>{translate(state.locale,'dismissCourseEnvironmentOffer')}</button></div></Modal>}    {modal==='commands'&&<Modal title={translate(state.locale,'commandPaletteTitle')} close={()=>setModal(null)}><input className="palette-input" aria-label={translate(state.locale,'searchCommands')} placeholder={translate(state.locale,'searchWorkspaceActions')} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&matches[0]){setModal(null);matches[0].run()}}} autoFocus/>{matches.map((command,i)=><button className="gallery-item" key={i} onClick={()=>{setModal(null);command.run()}}>{command.label}</button>)}{!matches.length&&<p className="notice">{translate(state.locale,'noMatchingActions')}</p>}</Modal>}
    {message&&<div className="toast" role="status">{message}</div>}
  {modal==='notes-home'&&<Modal title={translate(state.locale,'notesHome')} close={()=>setModal(null)}><NotesHome entries={allSavedNotes(state)} create={createSharedNote} edit={updateSharedNote} remove={deleteSharedNote}/></Modal>}
  </div></NotesHomeContent.Provider></LocaleContext.Provider>;
}
