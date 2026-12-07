import {parseWidgetTypeAddonDefaults,type WidgetTypeAddonDefaults} from './widgetTypeAddons.ts';
import { defaultShortcuts, parseShortcuts, type WorkspaceShortcuts } from './shortcuts.ts';
import { defaultGlass, parseGlass, type Appearance, type GlassSettings } from './appearance.ts';
import {parseAppShutdownBehavior,type AppShutdownBehavior} from './appSettings.ts';
import {type WidgetRelaunchMode,type WidgetRelaunchOverride,type WidgetRelaunchPluginStatus} from './widgetRelaunch.ts';
import {widgetCatalog,widgetTypes, type WidgetType} from './widgetCatalog.ts';
import {placement, nextPlacement,constrainPlacement,type Placement} from './layout.ts';
import {parseWebShortcuts, type WebShortcut} from './webShortcuts.ts';
import {widgetPreset,parsePresets,fileKind,fileName,type FileKind,type WidgetPreset} from './presets.ts';
import {detachNoteLibraryDocuments} from './noteDocuments.ts';
import {type ScreenshotColorOverrides,type ScreenshotPluginMode} from './screenshotPlugin.ts';
import {type ClockPluginColorOverrides,type ClockPluginMode} from './clockPlugin.ts';
import {widgetTagColors,type WidgetTagColor} from './widgetTags.ts';
import {type CanvasFrameRate} from './performance.ts';
import {checkedFileNotes} from './fileNotes.ts';
import {checkedFileReadingStatus} from './fileStudy.ts';
import {checkedNoteDocuments,createNoteDocument,noteDocument,type NoteDocument} from './noteDocuments.ts';
import {parseNoteHistory,type NoteHistoryEntry} from './noteHistory.ts';
import {checkedCalendarEvents,type StudyCalendarEvent} from './studyCalendar.ts';
import {checkedFlashcardDecks,type FlashcardDeck} from './flashcards.ts';
import {checkedWidgetTaskStatus,type WidgetTaskStatus} from './widgetTaskStatus.ts';
import {checkedDeepTutorUrl,DEFAULT_DEEP_TUTOR_URL} from './deepTutor.ts';
import {normalizeUrl,GOOGLE_URL} from './browser.ts';
import {type Locale} from '../localization.tsx';
import {DEFAULT_STUDY_MODE_ID,parseStudyModes,parseCourseModeDefaults,type StudyModeProfile} from './studyModes.ts';
export {widgetTypes, type WidgetType} from './widgetCatalog.ts';
export {widgetTagColors,type WidgetTagColor} from './widgetTags.ts';
export const DESMOS_URL = 'https://www.desmos.com/scientific';
export interface ScheduleEntry {id:string; day:number; time:string; title:string; location:string; workspaceId?:string; autoOpen?:boolean}
export interface GroupWidgetEntry {id:string;type:Exclude<WidgetType,'group'>;name:string;icon:string;iconData?:string;appSourceId?:string;kind?:'shortcut'|'collected';instance?:WidgetInstance}
export interface SavedGroup {id:string;name:string;shortcuts:WebShortcut[];widgets:GroupWidgetEntry[];expanded:boolean}
export function collectedWidgetCount(group:SavedGroup|undefined):number{return group?.widgets.filter(entry=>entry.kind==='collected').length??0}
export function savedGroupHasContents(group:SavedGroup|undefined):boolean{return !!group&&(group.shortcuts.length>0||group.widgets.length>0)}
/** Delete a Group collection and its canvas cards as one state transition. */
export function deleteSavedGroup(workspace:Workspace,id:string):Workspace{
 if(!workspace.groups.some(group=>group.id===id))return workspace;
 return{...workspace,groups:workspace.groups.filter(group=>group.id!==id),widgets:workspace.widgets.filter(widget=>widget.groupId!==id)};
}
export interface WidgetInstance {
  id: string; type: WidgetType; span: 1 | 2 | 3; instanceNumber:number; title:string;
  browserUrl:string;
  tagColor:WidgetTagColor|null;
  taskStatus:WidgetTaskStatus|null;
  relaunchOverride:WidgetRelaunchOverride;
  clockPluginEnabled:boolean;aiPluginEnabled:boolean;linkedWidgetId?:string|null;linkedWidgetSide?:'left'|'right'|'top'|'bottom'|null;linkedWidgetOffset?:number;
  pinPluginEnabled:boolean;pinned:boolean;
  lockPluginEnabled:boolean;locked:boolean;
  noteFont:'sans'|'serif'|'mono';noteFontSize:number;notesStickyMode?:boolean;
  noteDocuments:NoteDocument[];activeNoteDocumentId:string;
  flashcardDecks:FlashcardDeck[];
  notesLibraryKey:string|null;notesLibraryName?:string;
  fileNotes:Record<string,string>;
  fileReadingStatus?:Record<string,'unread'|'in-progress'|'done'>;
  deepTutorUrl:string;
  aiCommandFastExecutionEnabled?:boolean;
  text: string;
  remaining: number; end: number | null; alarmEnd?: number | null;
  clockStopwatchElapsed?: number; clockStopwatchStartedAt?: number | null;
   homeVersion?: number; folderName?: string;folderKey:string|null;fileKey:string|null;fileName?:string;fileKind?:FileKind;appKey:string|null;appName?:string;appIconData?:string;appPanelOpen:boolean;appWasCollected?:boolean;appReuseExisting:boolean;appMinWidth?:number;appMinHeight?:number;
  placement:Placement; minimized:boolean; restorePlacement:Placement|null; groupCollapsed:boolean;groupExpandedPlacement:Placement|null;shortcuts:WebShortcut[]; schedule:ScheduleEntry[];calendarEvents:StudyCalendarEvent[]; groupId:string|null;
}
export type WorkspaceRole='dashboard'|'study'|'library'|'custom';
export interface DashboardLayoutSnapshot {order:string[];sizes:Record<string,{width:number;height:number}>;placements?:Record<string,Placement>;positioned?:boolean}
export interface Workspace { id: string; name: string; widgets: WidgetInstance[]; groups:SavedGroup[]; layout: 'canvas';role:WorkspaceRole;extendedCanvas?:boolean;dashboardLayout?:DashboardLayoutSnapshot }
export interface GlobalWorkspaceLayout {id:string;name:string;createdAt:number;widgets:WidgetInstance[];groups:SavedGroup[];dashboardLayout?:DashboardLayoutSnapshot;settings:{theme:'light'|'dark';density:'comfortable'|'compact';background:'solid'|'dots'|'transparent';appearance:Appearance;glass:GlassSettings}}
/** True when a Focus or Clock add-on timer in this workspace has reached zero. */
export function workspaceHasFinishedTimer(workspace:Pick<Workspace,'widgets'>,now=Date.now()):boolean{
 return workspace.widgets.some(widget=>(widget.type==='focus'||widget.clockPluginEnabled)&&(widget.end===null?widget.remaining===0:widget.end<=now));
}
export type SidebarPlugin='stack'|'layout';
export interface WorkspaceState {
  preventWidgetOverlap?:boolean;
  noteHistory?:NoteHistoryEntry[];
  studyModes?:StudyModeProfile[];defaultStudyModeId?:string;courseStudyModeDefaults?:Record<string,string>;
  version: 10; activeId: string; workspaces: Workspace[]; globalLayouts:GlobalWorkspaceLayout[]; sidebarCollapsed:boolean;sidebarPlugins:SidebarPlugin[];presets:WidgetPreset[];locale:Locale;
  /** Global switches hide plugin behavior without deleting per-widget plugin data. */
  globalPluginEnabled?:Record<string,boolean>;
  widgetTypeAddonDefaults?:WidgetTypeAddonDefaults;
  theme: 'light' | 'dark'; density: 'comfortable' | 'compact'; background: 'solid' | 'dots' | 'transparent';
  shortcuts: WorkspaceShortcuts;
  appearance: Appearance; glass: GlassSettings;
  saveAppShortcutsOnAttach:boolean;appShutdownBehavior:AppShutdownBehavior;closeAppOnWidgetClose:boolean;
  showAppAttachAction:boolean;showAppDetachAction:boolean;showAppSaveAction:boolean;
  showWidgetRelaunchAction:boolean;showWidgetExportPngAction:boolean;
  widgetRelaunchMode:WidgetRelaunchMode;widgetRelaunchPluginStatus:WidgetRelaunchPluginStatus;widgetRelaunchColors:Partial<Record<WidgetTagColor,WidgetRelaunchMode>>;
  screenshotPluginMode:ScreenshotPluginMode;screenshotPluginColors:WidgetTagColor[];screenshotPluginColorOverrides:ScreenshotColorOverrides;
  clockPluginMode:ClockPluginMode;clockPluginColors:WidgetTagColor[];clockPluginColorOverrides:ClockPluginColorOverrides;
  passThroughTransparentBackground:boolean;enableWholeWindowClickThrough:boolean;
  sidebarAutoCollapse?:boolean;
  workspaceTabsOnDesktop?:boolean;
  canvasFrameRate:CanvasFrameRate;
  followWidgetToWorkspace:boolean;
  autoOpenCourseEnvironments:boolean;
  assistantFastExecutionEnabled:boolean;
}
export function createWidget(type: WidgetType): WidgetInstance {
  const id=crypto.randomUUID(),initialNote=createNoteDocument();
  return { id, type, instanceNumber:1, title:'', tagColor:null,taskStatus:null, relaunchOverride:'follow', span: type === 'ai' ? 2 : 1,
    clockPluginEnabled:false,aiPluginEnabled:false,pinPluginEnabled:false,pinned:false,lockPluginEnabled:false,locked:false,noteFont:'sans',noteFontSize:14,noteDocuments:type==='notes'?[initialNote]:[],activeNoteDocumentId:type==='notes'?initialNote.id:'',flashcardDecks:[],notesLibraryKey:null,fileNotes:{},fileReadingStatus:{},text:'',
    remaining: 1500, end: null, placement:placement(type,null), shortcuts:[], schedule:[],groupId:null,folderKey:null,fileKey:null,appKey:null,appPanelOpen:false,appReuseExisting:false,deepTutorUrl:DEFAULT_DEEP_TUTOR_URL,browserUrl:GOOGLE_URL,
    minimized:false,restorePlacement:null,groupCollapsed:false,groupExpandedPlacement:null,calendarEvents:[],aiCommandFastExecutionEnabled:false };
}
const MINIMIZED_WIDTH=136,MINIMIZED_HEIGHT=42;
const GROUP_COLLAPSED_WIDTH=MINIMIZED_WIDTH*2,GROUP_COLLAPSED_HEIGHT=43;
function compactPlacement(value:unknown,canvasWidth=20020,canvasHeight=20020,compactWidth=MINIMIZED_WIDTH):Placement{
 const p=value&&typeof value==='object'?value as Partial<Placement>:{};
 const savedWidth=Number.isFinite(p.width)?Math.round(p.width!):compactWidth;
 const width=Math.max(1,Math.min(compactWidth===MINIMIZED_WIDTH?Math.min(compactWidth,savedWidth):compactWidth,Math.floor(canvasWidth)-20));
 const height=Math.max(1,Math.min(MINIMIZED_HEIGHT,Math.floor(canvasHeight)-20,Number.isFinite(p.height)?Math.round(p.height!):MINIMIZED_HEIGHT));
 return{x:Math.max(0,Math.min(Math.floor(canvasWidth)-width-20,Number.isFinite(p.x)?Math.round(p.x!):0)),y:Math.max(0,Math.min(Math.floor(canvasHeight)-height-20,Number.isFinite(p.y)?Math.round(p.y!):0)),width,height};
}
export function minimizeWidgetInstance(widget:WidgetInstance,canvasWidth:number,canvasHeight:number):WidgetInstance{
 const restore=widget.minimized?widget.restorePlacement:widget.placement;
 return{...widget,minimized:true,restorePlacement:placement(widget.type,restore),placement:compactPlacement(widget.placement,canvasWidth,canvasHeight,widget.type==='group'?GROUP_COLLAPSED_WIDTH:MINIMIZED_WIDTH)};
}
export function moveMinimizedWidgetInstance(widget:WidgetInstance,at:{x:number;y:number},canvasWidth:number,canvasHeight:number):WidgetInstance{
 if(!widget.minimized)return widget;
 const moved=compactPlacement({...widget.placement,...at},canvasWidth,canvasHeight,widget.type==='group'?GROUP_COLLAPSED_WIDTH:MINIMIZED_WIDTH),restore=widget.restorePlacement??widget.placement;
 return{...widget,placement:moved,restorePlacement:{...restore,x:moved.x,y:moved.y}};
}
/** Arrange ordinary open widgets and compact/Group widgets in separate cascades. */
export function stackWorkspaceWidgets(widgets:WidgetInstance[],canvasWidth:number,canvasHeight:number):WidgetInstance[]{
 const open=widgets.filter(widget=>!widget.minimized&&widget.type!=='group'),special=widgets.filter(widget=>widget.minimized||widget.type==='group');
 const stepX=28,stepY=34,originY=16;
 const openRight=Math.max(16,...open.map((widget,index)=>16+index*stepX+widget.placement.width));
 const specialWidth=Math.max(1,...special.map(widget=>widget.minimized?MINIMIZED_WIDTH:widget.placement.width));
 const specialMaxX=Math.max(16,Math.floor(canvasWidth)-specialWidth-(special.length-1)*stepX-20);
 const specialX=special.length&&open.length?Math.min(openRight+48,specialMaxX):16;
 const stack=(items:WidgetInstance[],originX:number)=>items.map((widget,index)=>{
  if(widget.lockPluginEnabled&&widget.locked)return widget;
  const at={x:originX+index*stepX,y:originY+index*stepY};
  if(widget.minimized){
   const moved=moveMinimizedWidgetInstance(widget,at,canvasWidth,canvasHeight);
   return widget.type==='group'&&widget.groupExpandedPlacement?{...moved,groupExpandedPlacement:{...widget.groupExpandedPlacement,x:moved.placement.x,y:moved.placement.y}}:moved;
  }
  if(widget.type==='group'&&widget.groupCollapsed){
   const next=constrainGroupCollapsedPlacement({...widget.placement,...at},canvasWidth,canvasHeight);
   const expanded=widget.groupExpandedPlacement??widget.placement;
   return{...widget,placement:next,groupExpandedPlacement:{...expanded,x:next.x,y:next.y}};
  }
  return{...widget,placement:constrainPlacement(widget.type,{...widget.placement,...at},canvasWidth,{width:widget.appPanelOpen?widget.appMinWidth:undefined,height:widget.appPanelOpen?widget.appMinHeight:undefined},canvasHeight)};
 });
 const positions=new Map([...stack(open,16),...stack(special,specialX)].map(widget=>[widget.id,widget]));
 return widgets.map(widget=>positions.get(widget.id)??widget);
}
function checkedRestorePlacement(type:WidgetType,value:unknown):Placement|null{
 if(!value||typeof value!=='object')return null;
 const p=value as Partial<Placement>,meta=widgetCatalog[type];
 if([p.x,p.y,p.width,p.height].some(item=>typeof item!=='number'||!Number.isFinite(item))||p.x!<0||p.y!<0||p.width!<meta.minWidth||p.height!<meta.minHeight||p.width!>3000||p.height!>3000)return null;
 return placement(type,p);
}
export function restoreWidgetInstance(widget:WidgetInstance,canvasWidth:number,canvasHeight:number):WidgetInstance{
 if(!widget.minimized)return widget;
 const saved=widget.restorePlacement??widget.placement,candidate={...saved,x:widget.placement.x,y:widget.placement.y};
 const minimum=widget.type==='apps'&&widget.appPanelOpen?{width:widget.appMinWidth,height:widget.appMinHeight}:{};
 return{...widget,minimized:false,restorePlacement:null,placement:constrainPlacement(widget.type,candidate,canvasWidth,minimum,canvasHeight)};
}
export function constrainGroupCollapsedPlacement(value:Placement,canvasWidth:number,canvasHeight:number):Placement{
 const p=value&&typeof value==='object'?value as Partial<Placement>:{},widthLimit=Math.max(1,Math.min(3000,Math.floor(canvasWidth)-20)),heightLimit=Math.max(1,Math.min(3000,Math.floor(canvasHeight)-20));
 const width=Math.min(widthLimit,GROUP_COLLAPSED_WIDTH),height=Math.min(heightLimit,GROUP_COLLAPSED_HEIGHT);
 const x=Math.max(0,Math.min(Math.max(0,Math.floor(canvasWidth)-width-20),Number.isFinite(p.x)?Math.round(p.x!):0)),y=Math.max(0,Math.min(Math.max(0,Math.floor(canvasHeight)-height-20),Number.isFinite(p.y)?Math.round(p.y!):0));
 return{x,y,width,height};
}
export function toggleGroupCollapsed(widget:WidgetInstance,canvasWidth:number,canvasHeight:number):WidgetInstance{
 if(widget.type!=='group')return widget;
 if(!widget.groupCollapsed){
  const expanded=placement('group',widget.placement),candidate={...widget.placement,width:GROUP_COLLAPSED_WIDTH,height:GROUP_COLLAPSED_HEIGHT};
  return{...widget,groupCollapsed:true,groupExpandedPlacement:expanded,placement:constrainGroupCollapsedPlacement(candidate,canvasWidth,canvasHeight)};
 }
 const saved=checkedRestorePlacement('group',widget.groupExpandedPlacement)??placement('group',null),candidate={...saved,x:widget.placement.x,y:widget.placement.y};
 return{...widget,groupCollapsed:false,groupExpandedPlacement:null,placement:constrainPlacement('group',candidate,canvasWidth,{},canvasHeight)};
}
export function workspaceName(value: string): string {
  const name = value.trim(); if (!name || name.length > 60) throw new Error('Use a workspace name from 1 to 60 characters'); return name;
}
export function nextWorkspaceTabName(workspaces:readonly Workspace[],base:string):string {
 const clean=workspaceName(base),used=new Set(workspaces.map(workspace=>workspace.name.trim().toLocaleLowerCase()));
 if(!used.has(clean.toLocaleLowerCase()))return clean;
 let suffix=2;while(used.has(`${clean} ${suffix}`.toLocaleLowerCase()))suffix+=1;
 return `${clean} ${suffix}`;
}
/** Reorder visible workspace tabs while keeping the dashboard in its stored position. */
export function moveWorkspaceTabToIndex(items:readonly Workspace[],sourceId:string,index:number):Workspace[] {
 const tabs=items.filter(item=>item.role!=='dashboard'),sourceIndex=tabs.findIndex(item=>item.id===sourceId);
 if(sourceIndex<0)return [...items];
 const reordered=[...tabs],[moved]=reordered.splice(sourceIndex,1);
 reordered.splice(Math.max(0,Math.min(index,reordered.length)),0,moved!);
 if(reordered.every((item,position)=>item.id===tabs[position]?.id))return [...items];
 let cursor=0;return items.map(item=>item.role==='dashboard'?item:reordered[cursor++]!);
}
/** One shared state transition for the sidebar toggle button and the command-palette action. */
export function toggleSidebarCollapsed(collapsed: boolean): boolean {
  return !collapsed;
}
/** Accessible name and tooltip for the toggle, matching the visible next action. */
export function sidebarToggleLabel(collapsed: boolean): string {
  return collapsed ? 'Expand sidebar' : 'Collapse sidebar';
}
/** Short name-derived badge for collapsed workspace buttons (for example CH, ST). */
export function workspaceInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'WS';
  const letters = parts.length > 1 ? parts.map(part => part[0]).join('') : parts[0].slice(0, 2);
  return letters.toUpperCase().slice(0, 2);
}
/** Badges for every workspace; matching initials gain the 1-based sidebar order number (C1, C2). */
export function sidebarBadges(names: string[]): string[] {
  const letters = names.map(workspaceInitials);
  const counts = new Map<string, number>();
  for (const letter of letters) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  return letters.map((letter, index) => counts.get(letter)! > 1 ? letter + (index + 1) : letter);
}
export function createWorkspace(name: string, types: WidgetType[],role:WorkspaceRole='custom'): Workspace {
  const widgets:WidgetInstance[]=[];
  for(const type of types){const widget=createWidget(type);widget.instanceNumber=nextInstanceNumber(type,widgets);widget.placement=nextPlacement(type,widgets);widgets.push(widget)}
  const groups=widgets.filter(w=>w.type==='group').map(w=>{w.groupId=crypto.randomUUID();return{id:w.groupId,name:'',shortcuts:[],widgets:[],expanded:false}});
  if(role==='library')for(const widget of widgets)if(widget.type==='files'){widget.title='Downloads Inbox';widget.folderKey='still-downloads-inbox'}
  return { id: crypto.randomUUID(), name: workspaceName(name), widgets, groups, layout:'canvas',role };
}
export function duplicateWorkspace(original: Workspace, name: string): Workspace {
  const target=createWorkspace(name,[]);
  return cloneGlobalWorkspaceLayout(original,target,'replace');
}
export function transferWidgetInstance(source:Workspace,destination:Workspace,widgetId:string,canvasWidth:number,canvasHeight:number):{source:Workspace;destination:Workspace}|null{
 if(source.id===destination.id)return null;
 const widget=source.widgets.find(item=>item.id===widgetId);if(!widget||widget.lockPluginEnabled&&widget.locked||widget.linkedWidgetId&&source.widgets.some(peer=>peer.id===widget.linkedWidgetId&&peer.linkedWidgetId===widget.id))return null;
 let moved=widget.minimized?moveMinimizedWidgetInstance(widget,widget.placement,canvasWidth,canvasHeight):{...widget,placement:constrainPlacement(widget.type,widget.placement,canvasWidth,{},canvasHeight)},groups=destination.groups;
 const linked=widget.type==='group'&&widget.groupId?source.groups.find(group=>group.id===widget.groupId):undefined;
 if(linked){let id=linked.id;if(groups.some(group=>group.id===id))id=crypto.randomUUID();const collectedIds=new Map(linked.widgets.filter(entry=>entry.kind==='collected').map(entry=>[entry.id,crypto.randomUUID()]));groups=[...groups,{...structuredClone(linked),id,widgets:linked.widgets.map(entry=>{if(entry.kind!=='collected'||!entry.instance)return structuredClone(entry);const instanceId=collectedIds.get(entry.id)!;return{...structuredClone(entry),id:instanceId,instance:{...structuredClone(entry.instance),id:instanceId}}})}];if(id!==widget.groupId)moved={...moved,groupId:id}}
 return{source:{...source,widgets:source.widgets.filter(item=>item.id!==widgetId)},destination:{...destination,widgets:[...destination.widgets,moved],groups}};
}
export function nextInstanceNumber(type:WidgetType,widgets:WidgetInstance[]):number {return Math.max(0,...widgets.filter(w=>w.type===type).map(w=>w.instanceNumber))+1}
export function cloneGlobalWorkspaceLayout(layout:Pick<GlobalWorkspaceLayout,'widgets'|'groups'|'dashboardLayout'>,target:Workspace,mode:'append'|'replace',canvasWidth=20000,canvasHeight=20000):Workspace{
 const widgetIds=new Map(layout.widgets.map(widget=>[widget.id,crypto.randomUUID()])),groupIds=new Map(layout.groups.map(group=>[group.id,crypto.randomUUID()])),noteIds=new Map<string,string>();
 const sources=[...layout.widgets,...layout.groups.flatMap(group=>group.widgets.flatMap(entry=>entry.instance?[entry.instance]:[]))];
 for(const widget of sources)for(const note of widget.noteDocuments)noteIds.set(note.id,crypto.randomUUID());
 for(const group of layout.groups)for(const entry of group.widgets)if(entry.kind==='collected')widgetIds.set(entry.id,crypto.randomUUID());
 const existing=mode==='append'?[...target.widgets]:[],offset=mode==='append'?24+target.widgets.length*18:0;
 const copyWidget=(source:WidgetInstance):WidgetInstance=>{
  const id=widgetIds.get(source.id)??crypto.randomUUID();widgetIds.set(source.id,id);
  const noteDocuments=detachNoteLibraryDocuments(source.noteDocuments).map(note=>({...structuredClone(note),id:noteIds.get(note.id)??crypto.randomUUID(),sources:note.sources?.map(citation=>({...citation,widgetId:widgetIds.get(citation.widgetId)??citation.widgetId}))}));
  const flashcardDecks=(source.flashcardDecks??[]).map(deck=>({
   ...deck,
   id:crypto.randomUUID(),
   noteId:noteIds.get(deck.noteId)??deck.noteId,
   cards:deck.cards.map(card=>({...card,id:crypto.randomUUID()})),
  }));
  const folderKey=source.type==='files'&&!source.folderKey&&source.folderName&&source.folderName!=='formā Downloads'?source.id:source.folderKey;
  const remaining=source.end===null?source.remaining:Math.max(0,Math.ceil((source.end-Date.now())/1000));
  const geometry=mode==='append'?{...source.placement,x:source.placement.x+offset,y:source.placement.y+offset}:source.placement;
  const copy:WidgetInstance={...structuredClone(source),id,type:source.type,instanceNumber:nextInstanceNumber(source.type,existing),placement:source.minimized?compactPlacement(geometry,canvasWidth,canvasHeight,source.type==='group'?GROUP_COLLAPSED_WIDTH:MINIMIZED_WIDTH):source.type==='group'&&source.groupCollapsed?constrainGroupCollapsedPlacement(geometry,canvasWidth,canvasHeight):constrainPlacement(source.type,geometry,canvasWidth,{},canvasHeight),groupId:source.groupId?groupIds.get(source.groupId)??null:null,linkedWidgetId:source.linkedWidgetId?widgetIds.get(source.linkedWidgetId)??null:null,folderKey,notesLibraryKey:null,notesLibraryName:undefined,noteDocuments,flashcardDecks,activeNoteDocumentId:noteIds.get(source.activeNoteDocumentId)??noteDocuments[0]?.id??'',remaining,end:null,appPanelOpen:false,appWasCollected:false};existing.push(copy);
  return copy;
 };
 const widgets=layout.widgets.map(copyWidget),groups=layout.groups.map(group=>({...structuredClone(group),id:groupIds.get(group.id)!,widgets:group.widgets.map(entry=>{
   if(entry.kind!=='collected'||!entry.instance)return{...structuredClone(entry),id:crypto.randomUUID()};
   const id=widgetIds.get(entry.id)!,instance=copyWidget(entry.instance);return{...structuredClone(entry),id,instance:{...instance,id}};
  })}));
 const mergedGroups=target.role==='dashboard'?[...target.groups,...groups]:mode==='replace'?groups:[...target.groups,...groups];
 if(target.role==='dashboard'){
  const prior=mode==='append'?(target.dashboardLayout?.order??[]):[],order=[...prior,...widgets.map(widget=>widget.id)],sizes=mode==='append'?{...(target.dashboardLayout?.sizes??{})}:{},placements=mode==='append'?{...(target.dashboardLayout?.placements??{})}:{};
  const positioned=mode==='append'?!!target.dashboardLayout?.positioned:!!layout.dashboardLayout?.positioned;
  const appendY=positioned&&mode==='append'&&prior.length
   ?Math.max(0,...prior.map(id=>placements[id]?placements[id].y+placements[id].height:0))+28:0;
  for(const [index,widget] of widgets.entries()){
   const source=layout.widgets[index],sourceBox=layout.dashboardLayout?.placements?.[source.id]??source.placement;
   const box=positioned?{...sourceBox,y:sourceBox.y+appendY}:widget.placement;
   sizes[widget.id]={width:box.width,height:box.height};placements[widget.id]=box;
  }
  return{...target,widgets:[...target.widgets,...widgets],groups:mergedGroups,dashboardLayout:{order,sizes,placements,...(positioned?{positioned:true}:{})}};
 }
 return{...target,widgets:mode==='replace'?widgets:[...target.widgets,...widgets],groups:mergedGroups};
}
const GROUP_ICON_LIMIT=384*1024,GROUP_ICON_BUDGET=1024*1024;
export function checkedAppIconData(value:unknown):string|undefined {
 return typeof value==='string'&&value.length<=GROUP_ICON_LIMIT&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(value)?value:undefined;
}
function groupEntryIconData(entry:GroupWidgetEntry):string|undefined{return entry.kind==='collected'?entry.instance?.appIconData:entry.iconData}
export function groupIconBudget(groups:SavedGroup[],candidate?:GroupWidgetEntry):boolean {
 const total=groups.reduce((sum,group)=>sum+group.widgets.reduce((amount,item)=>amount+(groupEntryIconData(item)?.length??0),0),0)+(candidate?groupEntryIconData(candidate)?.length??0:0);
 return total<=GROUP_ICON_BUDGET;
}
export function groupWidgetEntry(value:{id?:string;type:WidgetType;name?:string;icon?:string;iconData?:string;appSourceId?:string}):GroupWidgetEntry {
 if(!widgetTypes.includes(value.type)||value.type==='group')throw new Error('Choose a widget type for this group.');
 const name=value.name===undefined?widgetCatalog[value.type].name:value.name.trim();
 if(!name||name.length>60)throw new Error('Use a name from 1 to 60 characters.');
 const iconData=checkedAppIconData(value.iconData);
 return{id:value.id??crypto.randomUUID(),type:value.type,name,icon:(value.icon?.trim()||name.slice(0,2).toUpperCase()).slice(0,8),kind:'shortcut',...(value.type==='apps'&&iconData?{iconData}:{}),...(value.type==='apps'&&typeof value.appSourceId==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(value.appSourceId)?{appSourceId:value.appSourceId}:{})};
}
export function saveWidgetToGroup(workspace:Workspace,widget:WidgetInstance,groupId?:string):Workspace {
 let entry=groupWidgetEntry({type:widget.type,name:widget.title.trim()||widgetCatalog[widget.type].name,iconData:widget.type==='apps'?widget.appIconData:undefined,appSourceId:widget.type==='apps'?(widget.appKey??undefined):undefined});
 if(!groupIconBudget(workspace.groups,entry)){const {iconData:_ignored,...fallback}=entry;entry=fallback}
 if(groupId){
  const group=workspace.groups.find(item=>item.id===groupId);
  if(!group)throw new Error('This group is no longer available.');
  if(group.widgets.length>=200)throw new Error('This group has reached its widget limit.');
  return updateSavedGroup(workspace,groupId,{widgets:[...group.widgets,entry],expanded:true});
 }
 if(workspace.groups.length>=200)throw new Error('This workspace has reached its group limit.');
 return{...workspace,groups:[...workspace.groups,{id:crypto.randomUUID(),name:'',shortcuts:[],widgets:[entry],expanded:true}]};
}
export function collectWidgetIntoGroup(workspace:Workspace,widgetId:string,groupId?:string,originalPlacement?:Placement):Workspace {
 const source=workspace.widgets.find(item=>item.id===widgetId);
 if(!source)throw new Error('This widget is no longer on the workspace.');
 const peer=workspace.widgets.find(item=>item.id===source.linkedWidgetId&&item.linkedWidgetId===source.id),sources=peer?[source,peer]:[source];
 if(sources.some(item=>item.lockPluginEnabled&&item.locked))throw new Error('Unlock both widgets before moving them into a Group.');
 if(sources.some(item=>item.type==='group'))throw new Error('Groups cannot be collected inside another Group.');
 if(workspace.groups.some(group=>group.widgets.some(item=>item.kind==='collected'&&sources.some(source=>source.id===item.id))))throw new Error('This widget is already collected.');
 const target=groupId?workspace.groups.find(item=>item.id===groupId):undefined;
 if(groupId&&!target)throw new Error('This group is no longer available.');
 if(target&&target.widgets.length+sources.length>200)throw new Error('This group has reached its widget limit.');
 if(!target&&workspace.groups.length>=200)throw new Error('This workspace has reached its group limit.');
 const entries=sources.map(item=>{const snapshot=persistentWidgetSnapshot({...item,...(item.id===widgetId&&originalPlacement?{placement:placement(item.type,originalPlacement)}:{})});let entry:GroupWidgetEntry={id:snapshot.id,type:snapshot.type as Exclude<WidgetType,'group'>,name:snapshot.title.trim()||widgetCatalog[snapshot.type].name,icon:widgetCatalog[snapshot.type].name.slice(0,2).toUpperCase(),kind:'collected',instance:snapshot};if(!groupIconBudget(workspace.groups,entry)){const {appIconData:_ignored,...instance}=snapshot;entry={...entry,instance}}return entry});
 const groups=target?updateSavedGroup(workspace,target.id,{widgets:[...target.widgets,...entries],expanded:true}).groups:[...workspace.groups,{id:crypto.randomUUID(),name:'',shortcuts:[],widgets:entries,expanded:true}];
 return{...workspace,groups,widgets:workspace.widgets.filter(item=>!sources.some(source=>source.id===item.id))};
}
export function restoreCollectedWidget(workspace:Workspace,entryId:string,canvasWidth=20000,canvasHeight=20000):Workspace {
 const group=workspace.groups.find(item=>item.widgets.some(entry=>entry.id===entryId&&entry.kind==='collected'));
 const entry=group?.widgets.find(item=>item.id===entryId&&item.kind==='collected');
 if(!group||!entry?.instance)throw new Error('This collected widget is no longer available.');
 const peer=group.widgets.find(item=>item.kind==='collected'&&item.id===entry.instance?.linkedWidgetId&&item.instance?.linkedWidgetId===entry.id),entries=peer?[entry,peer]:[entry];
 if(entries.some(saved=>workspace.widgets.some(item=>item.id===saved.id)))throw new Error('This widget is already on the workspace.');
 const restored=entries.map(saved=>{let widget=structuredClone(saved.instance!);if(widget.minimized)widget=moveMinimizedWidgetInstance(widget,{x:widget.placement.x,y:widget.placement.y},canvasWidth,canvasHeight);else widget={...widget,placement:constrainPlacement(widget.type,widget.placement,canvasWidth,{width:widget.type==='apps'&&widget.appPanelOpen?widget.appMinWidth:undefined,height:widget.type==='apps'&&widget.appPanelOpen?widget.appMinHeight:undefined},canvasHeight)};return widget});
 if(restored.length===2&&restored[0].linkedWidgetSide){const first=restored[0],second=restored[1],side=first.linkedWidgetSide,offset=first.linkedWidgetOffset??0,p=first.placement,q=second.placement;const desired={...q,x:side==='left'?p.x-q.width:side==='right'?p.x+p.width:p.x+offset,y:side==='top'?p.y-q.height:side==='bottom'?p.y+p.height:p.y+offset};const adjusted=second.minimized?moveMinimizedWidgetInstance(second,desired,canvasWidth,canvasHeight):{...second,placement:constrainPlacement(second.type,desired,canvasWidth,{width:second.type==='apps'&&second.appPanelOpen?second.appMinWidth:undefined,height:second.type==='apps'&&second.appPanelOpen?second.appMinHeight:undefined},canvasHeight)};if(adjusted.placement.x!==desired.x||adjusted.placement.y!==desired.y)throw new Error('Not enough room to restore both linked widgets.');restored[1]=adjusted}
 return{...workspace,widgets:[...workspace.widgets,...restored],groups:workspace.groups.map(item=>item.id===group.id?{...item,widgets:item.widgets.filter(saved=>!entries.some(entry=>entry.id===saved.id))}:item)};
}
function parseGroupEntries(value:unknown):GroupWidgetEntry[]{
 if(!Array.isArray(value))return [];const ids=new Set<string>();
 return value.slice(0,200).flatMap(v=>{try{
  if(!v||typeof v.type!=='string'||(v.name!==undefined&&typeof v.name!=='string'))return [];
  if(v.kind==='collected'){
   if(typeof v.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(v.id)||ids.has(v.id))return [];
   const instance=persistentWidgetSnapshot(v.instance);
   if(instance.type==='group'||instance.id!==v.id||instance.type!==v.type)return [];
   const name=typeof v.name==='string'?v.name.trim().slice(0,60):'';
   const item:GroupWidgetEntry={id:instance.id,type:instance.type,name:name||instance.title||widgetCatalog[instance.type].name,icon:typeof v.icon==='string'?v.icon.slice(0,8):widgetCatalog[instance.type].name.slice(0,2).toUpperCase(),kind:'collected',instance};
   ids.add(item.id);return[item];
  }
  if(v.kind!==undefined&&v.kind!=='shortcut')return [];
  const item=groupWidgetEntry({id:typeof v.id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(v.id)&&!ids.has(v.id)?v.id:undefined,type:v.type,name:v.name,icon:typeof v.icon==='string'?v.icon:undefined,iconData:typeof v.iconData==='string'?v.iconData:undefined,appSourceId:typeof v.appSourceId==='string'?v.appSourceId:undefined});ids.add(item.id);return[item];
 }catch{return []}});
}
const PERSISTED_WIDGET_FIELDS:(keyof WidgetInstance)[]=['id','type','span','instanceNumber','title','tagColor','taskStatus','relaunchOverride','clockPluginEnabled','aiPluginEnabled','linkedWidgetId','linkedWidgetSide','linkedWidgetOffset','pinPluginEnabled','pinned','lockPluginEnabled','locked','noteFont','noteFontSize','notesStickyMode','noteDocuments','activeNoteDocumentId','flashcardDecks','notesLibraryKey','notesLibraryName','fileNotes','fileReadingStatus','deepTutorUrl','browserUrl','text','remaining','end','folderName','folderKey','fileKey','fileName','fileKind','appKey','appName','appIconData','appPanelOpen','appWasCollected','appReuseExisting','appMinWidth','appMinHeight','placement','minimized','restorePlacement','shortcuts','schedule','calendarEvents','groupId'];
function persistentWidgetSnapshot(value:unknown):WidgetInstance {
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid collected widget.');
 const source=value as Record<string,unknown>,filtered=Object.fromEntries(PERSISTED_WIDGET_FIELDS.filter(key=>key in source).map(key=>[key,source[key]]));
 const checked=checkedWidget(filtered);
 // Open-app identity is held in native process state only; the collected
 // snapshot keeps its safe app configuration but never auto-launches it later.
 return checked.type==='apps'?{...checked,appPanelOpen:false,appWasCollected:source.appPanelOpen===true||source.appWasCollected===true}:checked;
}
function persistentLayoutWidgetSnapshot(value:unknown):WidgetInstance{const checked=persistentWidgetSnapshot(value);return checked.type==='notes'?{...checked,noteDocuments:detachNoteLibraryDocuments(checked.noteDocuments),notesLibraryKey:null,notesLibraryName:undefined}:checked}
function parseGroups(value:unknown):SavedGroup[]{
 if(!Array.isArray(value))return [];const ids=new Set<string>(),browsers:unknown[]=[];
 const groups=value.slice(0,200).flatMap(v=>{
  if(!v||typeof v.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(v.id)||ids.has(v.id))return [];ids.add(v.id);
  for(const entry of Array.isArray(v.widgets)?v.widgets.slice(0,200):[]){
   if(entry?.type==='browser')browsers.push(entry.kind==='collected'?entry.instance:entry);
  }
  return[{id:v.id,name:typeof v.name==='string'?v.name.trim().slice(0,60):'',shortcuts:parseWebShortcuts(v.shortcuts,[]),widgets:parseGroupEntries(v.widgets),expanded:v.expanded===true}];
 });
 return migrateLegacyBrowserGroups(browsers,groups);
}
export const MAX_GLOBAL_LAYOUTS=24;
export interface GlobalLayoutCapture {createdAt?:number;dashboardLayout?:DashboardLayoutSnapshot;widgetIds?:string[];widgets?:WidgetInstance[];placements?:Record<string,Placement>}
export function createGlobalWorkspaceLayout(name:string,source:Workspace,state:Pick<WorkspaceState,'theme'|'density'|'background'|'appearance'|'glass'>,capture:GlobalLayoutCapture={}):GlobalWorkspaceLayout{
 const clean=name.trim().replace(/\s+/g,' ').slice(0,60);if(!clean)throw new Error('Enter a layout name.');
 const layout=capture.dashboardLayout??source.dashboardLayout,visibleIds=capture.widgetIds??(source.role==='dashboard'?layout?.order??source.widgets.filter(widget=>['calendar','focus','timetable','files'].includes(widget.type)).map(widget=>widget.id):undefined),captureWidgets=capture.widgets??source.widgets,sourceWidgets=visibleIds?visibleIds.map(id=>captureWidgets.find(widget=>widget.id===id)).filter((widget):widget is WidgetInstance=>!!widget):captureWidgets;
 const widgets=sourceWidgets.map(widget=>{const saved=persistentLayoutWidgetSnapshot({...widget,placement:capture.placements?.[widget.id]??layout?.placements?.[widget.id]??{...widget.placement,...(layout?.sizes[widget.id]??{})}});if(saved.end!==null){saved.remaining=Math.max(0,Math.ceil((saved.end-Date.now())/1000));saved.end=null}return saved});
 const groups=source.groups.map(group=>({...structuredClone(group),widgets:group.widgets.map(entry=>{if(entry.kind!=='collected'||!entry.instance)return structuredClone(entry);return{...structuredClone(entry),instance:persistentLayoutWidgetSnapshot(entry.instance)}})}));
 const dashboardLayout=source.role==='dashboard'?{...(layout?.positioned?{positioned:true}:{}),order:visibleIds??widgets.map(widget=>widget.id),sizes:Object.fromEntries(widgets.map(widget=>[widget.id,{width:widget.placement.width,height:widget.placement.height}])),placements:Object.fromEntries(widgets.map(widget=>[widget.id,widget.placement]))}:undefined;
 return{id:crypto.randomUUID(),name:clean,createdAt:capture.createdAt??Date.now(),widgets,groups,...(dashboardLayout?{dashboardLayout}:{}),settings:{theme:state.theme,density:state.density,background:state.background,appearance:state.appearance,glass:structuredClone(state.glass)}};
}
function checkedDashboardLayout(value:unknown,widgets:WidgetInstance[]):DashboardLayoutSnapshot|undefined{
 if(!value||typeof value!=='object'||Array.isArray(value))return undefined;const raw=value as Partial<DashboardLayoutSnapshot>,widgetIds=new Set(widgets.map(widget=>widget.id));if(!Array.isArray(raw.order))return undefined;
 const order=[...new Set(raw.order.filter((id):id is string=>typeof id==='string'&&widgetIds.has(id)))].slice(0,100),sizes:DashboardLayoutSnapshot['sizes']={},placements:NonNullable<DashboardLayoutSnapshot['placements']>={};
 if(raw.sizes&&typeof raw.sizes==='object')for(const [id,value] of Object.entries(raw.sizes))if(widgetIds.has(id)&&value&&typeof value==='object'&&Number.isFinite(value.width)&&Number.isFinite(value.height)){const width=Math.max(220,Math.min(2000,Math.round(value.width))),height=Math.max(180,Math.min(1600,Math.round(value.height)));sizes[id]={width,height}}
 if(raw.placements&&typeof raw.placements==='object')for(const [id,value] of Object.entries(raw.placements))if(widgetIds.has(id)&&value&&typeof value==='object'&&Number.isFinite(value.x)&&Number.isFinite(value.y)&&Number.isFinite(value.width)&&Number.isFinite(value.height)){placements[id]={x:Math.max(0,Math.round(value.x)),y:Math.max(0,Math.round(value.y)),width:Math.max(220,Math.min(2000,Math.round(value.width))),height:Math.max(180,Math.min(1600,Math.round(value.height)))}}
 return{order,sizes,placements,...(raw.positioned===true?{positioned:true}:{})};
}
export function parseGlobalWorkspaceLayouts(value:unknown):GlobalWorkspaceLayout[]{
 if(!Array.isArray(value))return[];const ids=new Set<string>(),result:GlobalWorkspaceLayout[]=[];
 for(const raw of value.slice(0,200))try{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))continue;const item=raw as Partial<GlobalWorkspaceLayout>;
  if(typeof item.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(item.id)||ids.has(item.id)||typeof item.name!=='string'||!item.name.trim()||!Array.isArray(item.widgets)||item.widgets.length>100)continue;
  const widgets:WidgetInstance[]=[],widgetIds=new Set<string>();for(const source of item.widgets){if(source&&typeof source.type==='string'&&!widgetTypes.includes(source.type))continue;const widget=checkedWidget(source);if(widgetIds.has(widget.id))throw new Error('Duplicate layout widget.');widgetIds.add(widget.id);widgets.push(widget.type==='apps'?{...widget,appPanelOpen:false}:widget)}
  const settings=item.settings;if(!settings||!['light','dark'].includes(settings.theme)||!['comfortable','compact'].includes(settings.density)||!['solid','dots','transparent'].includes(settings.background)||!['minimal','liquid-glass'].includes(settings.appearance))continue;
  ids.add(item.id);result.push({id:item.id,name:item.name.trim().replace(/\s+/g,' ').slice(0,60),createdAt:typeof item.createdAt==='number'&&Number.isFinite(item.createdAt)?item.createdAt:0,widgets,groups:migrateLegacyBrowserGroups(item.widgets,parseGroups(item.groups)),...(checkedDashboardLayout(item.dashboardLayout,widgets)?{dashboardLayout:checkedDashboardLayout(item.dashboardLayout,widgets)}:{}),settings:{theme:settings.theme,density:settings.density,background:settings.background,appearance:settings.appearance,glass:parseGlass(settings.glass)}});
 }catch{}
 return result;
}
function legacyBrowserLinks(value:unknown):WebShortcut[]{
 if(!value||typeof value!=='object'||Array.isArray(value))return [];
 const browser=value as Record<string,unknown>;
 if(browser.type!=='browser')return [];
 const rawLinks=[
  ...(Array.isArray(browser.bookmarks)?browser.bookmarks.slice(0,100):[]),
  ...(Array.isArray(browser.shortcuts)?browser.shortcuts.slice(0,200):[]),
 ];
 const url=typeof browser.browserUrl==='string'?browser.browserUrl:browser.url;
 const title=browser.title??browser.name;
 if(typeof url==='string'&&url.trim())rawLinks.push({name:typeof title==='string'&&title.trim()?title:'Last open page',url});
 const shortcuts:WebShortcut[]=[],urls=new Set<string>();
 for(const rawLink of rawLinks){
  const parsed=parseWebShortcuts([rawLink],[])[0];
  if(!parsed||urls.has(parsed.url))continue;
  urls.add(parsed.url);shortcuts.push(parsed);
 }
 return shortcuts;
}
function migrateLegacyBrowserGroups(widgets:unknown[],existing:SavedGroup[]):SavedGroup[]{
 const groups=[...existing],ids=new Set(groups.map(group=>group.id));
 for(const [index,value] of widgets.entries()){
  const shortcuts=legacyBrowserLinks(value);
  if(!shortcuts.length||groups.length>=200)continue;
  const browser=value as Record<string,unknown>;
  const sourceId=typeof browser.id==='string'?browser.id:`${index}`;
  const baseId=('legacy-browser-'+sourceId.replace(/[^a-zA-Z0-9-]/g,'-')).slice(0,80)||`legacy-browser-${index}`;
  const title=browser.title??browser.name;
  const name=(typeof title==='string'?title.trim().slice(0,60):'')||'Imported browser links';
  for(let start=0;start<shortcuts.length&&groups.length<200;start+=200){
   let id=baseId,suffix=2;
   while(ids.has(id)){const tail=`-${suffix++}`;id=baseId.slice(0,80-tail.length)+tail}
   ids.add(id);
   const label=start===0?name:`${name.slice(0,56)} (${start/200+1})`;
   groups.push({id,name:label,shortcuts:parseWebShortcuts(shortcuts.slice(start,start+200),[]),widgets:[],expanded:false});
  }
 }
 return groups;
}
export function createWidgetFromGroupEntry(entry:GroupWidgetEntry,widgets:WidgetInstance[],at?:{x:number;y:number},width?:number):WidgetInstance {
 if(entry.kind==='collected')throw new Error('Collected widgets must be restored as the same instance.');
 const checked=groupWidgetEntry(entry),widget=createWidget(checked.type);widget.title=checked.name;widget.instanceNumber=nextInstanceNumber(checked.type,widgets);if(checked.type==='apps'){widget.appIconData=checked.iconData;if(checked.appSourceId){widget.appKey=checked.appSourceId;widget.appName=checked.name;widget.appPanelOpen=true}}
 widget.placement=at?placement(checked.type,{...widget.placement,...at}):nextPlacement(checked.type,widgets,width);return widget;
}
export function createWidgetFromPreset(preset:WidgetPreset,widgets:WidgetInstance[],at?:{x:number;y:number},width?:number):WidgetInstance {
 const checked=widgetPreset(preset),widget=createWidget(checked.type);widget.title=checked.name;widget.instanceNumber=nextInstanceNumber(checked.type,widgets);widget.clockPluginEnabled=checked.clockPluginEnabled===true;widget.aiPluginEnabled=checked.aiPluginEnabled===true;if(checked.remaining!==undefined)widget.remaining=checked.remaining;
 if(checked.type==='files'&&checked.resourceKind==='document'){widget.fileKey=checked.fileSourceId;widget.fileName=checked.fileName;widget.fileKind=checked.fileKind;widget.fileNotes=checked.fileNotes??{}}
 else if(checked.type==='files'){widget.folderName=checked.folderName;widget.folderKey=checked.folderSourceId;widget.fileNotes=checked.fileNotes??{}}
  else if(checked.type==='apps'){widget.appKey=checked.appSourceId;widget.appName=checked.appName;widget.appIconData=checked.iconData}
  else if(checked.type==='notes'||checked.type==='ai')widget.text=checked.text??widget.text;
  if(checked.type==='notes'&&checked.noteDocuments){widget.noteDocuments=structuredClone(checked.noteDocuments);const active=noteDocument(widget.noteDocuments,checked.activeNoteDocumentId);widget.activeNoteDocumentId=active.id;widget.title=active.title;widget.text=active.text}
  if(checked.type==='notes'){widget.noteFont=checked.noteFont??widget.noteFont;widget.noteFontSize=checked.noteFontSize??widget.noteFontSize}
 else if(checked.type==='focus')widget.remaining=checked.remaining??widget.remaining;
 else if(checked.type==='timetable')widget.schedule=structuredClone(checked.schedule??[]);
 else if(checked.type==='calendar')widget.calendarEvents=structuredClone(checked.calendarEvents??[]);
 widget.placement=at?placement(checked.type,{...widget.placement,...at}):nextPlacement(checked.type,widgets,width);return widget;
}
export function openSavedGroup(workspace:Workspace,id:string,at?:{x:number;y:number},width?:number):Workspace {
 const group=workspace.groups.find(g=>g.id===id);if(!group)throw new Error('This group is no longer available.');
 const widget=createWidget('group');widget.groupId=id;widget.title=group.name;widget.shortcuts=structuredClone(group.shortcuts);widget.instanceNumber=nextInstanceNumber('group',workspace.widgets);
 widget.placement=at?placement('group',{...widget.placement,...at}):nextPlacement('group',workspace.widgets,width);
 return{...workspace,widgets:[...workspace.widgets,widget]};
}
export function updateSavedGroup(workspace:Workspace,id:string,patch:Partial<Omit<SavedGroup,'id'>>):Workspace {
 const groups=workspace.groups.map(g=>g.id===id?{...g,...patch,id:g.id}:g),group=groups.find(g=>g.id===id);
 if(!group)return workspace;
 return{...workspace,groups,widgets:workspace.widgets.map(w=>w.type==='group'&&w.groupId===id?{...w,title:group.name,shortcuts:structuredClone(group.shortcuts)}:w)};
}
export function saveGroupName(workspace:Workspace,id:string,value:string):Workspace {
 if(typeof value!=='string'||value.length>60)throw new Error('Use a group name up to 60 characters long.');
 return updateSavedGroup(workspace,id,{name:value.trim()});
}
export function createInitialState(): WorkspaceState {
  const workspaces = [createWorkspace('Dashboard',['calendar','focus','notes','timetable'],'dashboard'),createWorkspace('Study',['desmos','notes','focus'],'study'), createWorkspace('Design',['notes','ai','files']), createWorkspace('Daily',['notes','focus']), createWorkspace('Minimal',['desmos','notes'])];
  return { version:10,activeId:workspaces[0].id,workspaces,preventWidgetOverlap:false,globalLayouts:[],studyModes:parseStudyModes(undefined),defaultStudyModeId:DEFAULT_STUDY_MODE_ID,courseStudyModeDefaults:{},sidebarCollapsed:false,sidebarPlugins:[],presets:[],locale:'en',globalPluginEnabled:defaultGlobalPluginEnabled(),theme:'light',density:'comfortable',background:'solid',shortcuts:defaultShortcuts(),appearance:'liquid-glass',glass:defaultGlass(),saveAppShortcutsOnAttach:true,appShutdownBehavior:'leaveOpen',closeAppOnWidgetClose:true,showAppAttachAction:false,showAppDetachAction:false,showAppSaveAction:false,showWidgetRelaunchAction:true,showWidgetExportPngAction:true,widgetRelaunchMode:'automatic',widgetRelaunchPluginStatus:'enabled',widgetRelaunchColors:{},screenshotPluginMode:'global',screenshotPluginColors:[],screenshotPluginColorOverrides:{},clockPluginMode:'global',clockPluginColors:[],clockPluginColorOverrides:{},passThroughTransparentBackground:false,enableWholeWindowClickThrough:false,sidebarAutoCollapse:true,workspaceTabsOnDesktop:false,canvasFrameRate:'display',followWidgetToWorkspace:true,autoOpenCourseEnvironments:true,assistantFastExecutionEnabled:false };
}
const GLOBAL_PLUGIN_DEFAULTS:Record<string,boolean>={'color-tag':true,'task-status':false,'clock-timer':true,'sticky-note':true,screenshot:true,lock:true,'pin-to-front':true};
function defaultGlobalPluginEnabled():Record<string,boolean>{return{...GLOBAL_PLUGIN_DEFAULTS}}
function parseGlobalPluginEnabled(value:unknown):Record<string,boolean>{const source=value&&typeof value==='object'?value as Record<string,unknown>:{};return Object.fromEntries(Object.entries(GLOBAL_PLUGIN_DEFAULTS).map(([id,enabled])=>[id,typeof source[id]==='boolean'?source[id]:enabled]))}
function parseSidebarPlugins(value:unknown):SidebarPlugin[]{
 if(!Array.isArray(value))return[];
 return [...new Set(value.filter((plugin):plugin is SidebarPlugin=>plugin==='stack'||plugin==='layout'))].slice(0,12);
}
function parseWidgetRelaunchMode(value:unknown):WidgetRelaunchMode{return value==='manual'?'manual':'automatic'}
function parseWidgetRelaunchPluginStatus(value:unknown):WidgetRelaunchPluginStatus{return value==='disabled'||value==='removed'?value:'enabled'}
function parseWidgetRelaunchColors(value:unknown):Partial<Record<WidgetTagColor,WidgetRelaunchMode>>{
 if(!value||typeof value!=='object'||Array.isArray(value))return{};
 return Object.fromEntries(widgetTagColors.flatMap(color=>{const mode=(value as Record<string,unknown>)[color];return mode==='automatic'||mode==='manual'?[[color,mode]]:[]})) as Partial<Record<WidgetTagColor,WidgetRelaunchMode>>;
}
function parseScreenshotPluginMode(value:unknown):ScreenshotPluginMode{return value==='tag-colors'||value==='off'?value:'global'}
function parseScreenshotPluginColors(value:unknown):WidgetTagColor[]{return Array.isArray(value)?[...new Set(value.filter((color):color is WidgetTagColor=>widgetTagColors.includes(color as WidgetTagColor)))]:[]}
function parseScreenshotPluginColorOverrides(value:unknown):ScreenshotColorOverrides{
 if(!value||typeof value!=='object'||Array.isArray(value))return{};
 const entries=Object.entries(value as Record<string,unknown>).filter((entry):entry is [WidgetTagColor,boolean]=>widgetTagColors.includes(entry[0] as WidgetTagColor)&&typeof entry[1]==='boolean');
 return Object.fromEntries(entries);
}
function parseClockPluginMode(value:unknown):ClockPluginMode{return value==='tag-colors'||value==='off'?value:'global'}
function parseClockPluginColors(value:unknown):WidgetTagColor[]{return Array.isArray(value)?[...new Set(value.filter((color):color is WidgetTagColor=>widgetTagColors.includes(color as WidgetTagColor)))]:[]}
function parseClockPluginColorOverrides(value:unknown):ClockPluginColorOverrides{
 if(!value||typeof value!=='object'||Array.isArray(value))return{};
 const entries=Object.entries(value as Record<string,unknown>).filter((entry):entry is [WidgetTagColor,boolean]=>widgetTagColors.includes(entry[0] as WidgetTagColor)&&typeof entry[1]==='boolean');
 return Object.fromEntries(entries);
}
function checkedWidget(value: unknown): WidgetInstance {
  const item = value as Partial<WidgetInstance>;
  if (!item || typeof item.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(item.id) || !widgetTypes.includes(item.type as WidgetType)) throw new Error('Invalid widget');
  const defaults = createWidget(item.type as WidgetType);
  const checkedFileKey=item.type==='files'&&typeof item.fileKey==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(item.fileKey)?item.fileKey:null;
  const checkedAppKey=item.type==='apps'&&typeof item.appKey==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(item.appKey)?item.appKey:null;
  // HWND ownership is process-local, but this flag is durable open intent. The
  // Apps widget resolves that intent by reusing or launching its saved shortcut.
  const checkedAppPanelOpen=!!checkedAppKey&&item.appPanelOpen===true;
  const checkedAppMinSize=(size:unknown,minimum:number):number|undefined=>item.type==='apps'&&checkedAppKey&&typeof size==='number'&&Number.isFinite(size)&&size>=minimum&&size<=3000?Math.ceil(size):undefined;
  const appMinWidth=checkedAppMinSize(item.appMinWidth,widgetCatalog.apps.minWidth),appMinHeight=checkedAppMinSize(item.appMinHeight,widgetCatalog.apps.minHeight);
  const restorePlacement=item.minimized===true?checkedRestorePlacement(item.type as WidgetType,item.restorePlacement):null;
  const legacyMinimizedGroup=item.type==='group'&&item.minimized===true&&restorePlacement!==null;
  const minimized=item.minimized===true&&restorePlacement!==null&&!legacyMinimizedGroup;
  const groupCollapsed=item.type==='group'&&(item.groupCollapsed===true||legacyMinimizedGroup);
  const groupExpandedPlacement=item.type==='group'?(checkedRestorePlacement('group',legacyMinimizedGroup?restorePlacement:item.groupExpandedPlacement)??(groupCollapsed?placement('group',{x:(item.placement as Placement|undefined)?.x,y:(item.placement as Placement|undefined)?.y}):null)):null;
  const checkedPlacement=minimized?compactPlacement(item.placement,20000,20000,item.type==='group'?GROUP_COLLAPSED_WIDTH:MINIMIZED_WIDTH):groupCollapsed?constrainGroupCollapsedPlacement({...item.placement as Placement,width:groupExpandedPlacement?.width??widgetCatalog.group.width},20000,20000):item.type==='group'?constrainPlacement('group',placement('group',item.placement),20000,{},20000):placement(item.type as WidgetType,item.placement);
  if(checkedAppPanelOpen&&!minimized){if(appMinWidth!==undefined)checkedPlacement.width=Math.max(checkedPlacement.width,appMinWidth);if(appMinHeight!==undefined)checkedPlacement.height=Math.max(checkedPlacement.height,appMinHeight)}
  if (item.text !== undefined && typeof item.text !== 'string') throw new Error('Invalid note');
  const noteDocuments=item.type==='notes'?checkedNoteDocuments(item.noteDocuments,{id:`legacy-${item.id.slice(0,70)}`,title:typeof item.title==='string'?item.title:'',text:typeof item.text==='string'?item.text:defaults.text}):[];
  const activeNote=noteDocument(noteDocuments,typeof item.activeNoteDocumentId==='string'?item.activeNoteDocumentId:undefined);
  return {...defaults,...item,type:item.type as WidgetType,span:item.span===2?2:item.span===3?3:1,
    title:item.type==='notes'?activeNote.title:typeof item.title==='string'?item.title.trim().slice(0,60):'',
    text:item.type==='notes'?activeNote.text:item.type==='aiCommand'&&typeof item.text==='string'?item.text.slice(0,8000):typeof item.text==='string'?item.text:defaults.text,
    tagColor:widgetTagColors.includes(item.tagColor as WidgetTagColor)?item.tagColor as WidgetTagColor:null,
    taskStatus:checkedWidgetTaskStatus(item.taskStatus),deepTutorUrl:(()=>{try{return checkedDeepTutorUrl(item.deepTutorUrl??defaults.deepTutorUrl)}catch{return defaults.deepTutorUrl}})(),browserUrl:item.type==='browser'&&typeof item.browserUrl==='string'?(()=>{try{return normalizeUrl(item.browserUrl)}catch{return defaults.browserUrl}})():defaults.browserUrl,
    relaunchOverride:item.relaunchOverride==='automatic'||item.relaunchOverride==='manual'?item.relaunchOverride:'follow',
    clockPluginEnabled:item.clockPluginEnabled===true,aiPluginEnabled:item.aiPluginEnabled===true,aiCommandFastExecutionEnabled:item.type==='aiCommand'&&item.aiCommandFastExecutionEnabled===true,linkedWidgetId:typeof item.linkedWidgetId==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(item.linkedWidgetId)&&item.linkedWidgetId!==item.id?item.linkedWidgetId:null,
    linkedWidgetSide:item.linkedWidgetSide==='left'||item.linkedWidgetSide==='right'||item.linkedWidgetSide==='top'||item.linkedWidgetSide==='bottom'?item.linkedWidgetSide:null,
    linkedWidgetOffset:typeof item.linkedWidgetOffset==='number'&&Number.isFinite(item.linkedWidgetOffset)?Math.max(-3000,Math.min(3000,Math.round(item.linkedWidgetOffset))):0,
    pinPluginEnabled:item.pinPluginEnabled===true,pinned:item.pinPluginEnabled===true&&item.pinned===true,
    lockPluginEnabled:item.lockPluginEnabled===true,locked:item.lockPluginEnabled===true&&item.locked===true,
    notesStickyMode:item.type==='notes'&&item.notesStickyMode===true,
    noteFont:item.noteFont==='serif'||item.noteFont==='mono'?item.noteFont:'sans',noteFontSize:typeof item.noteFontSize==='number'&&Number.isFinite(item.noteFontSize)?Math.max(12,Math.min(28,Math.round(item.noteFontSize/2)*2)):14,
    noteDocuments,activeNoteDocumentId:item.type==='notes'?activeNote.id:'',flashcardDecks:item.type==='notes'?checkedFlashcardDecks(item.flashcardDecks):[],notesLibraryKey:item.type==='notes'&&typeof item.notesLibraryKey==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(item.notesLibraryKey)?item.notesLibraryKey:null,notesLibraryName:item.type==='notes'&&typeof item.notesLibraryName==='string'?item.notesLibraryName.slice(0,255):undefined,
    fileNotes:checkedFileNotes(item.fileNotes),
    fileReadingStatus:item.type==='files'?checkedFileReadingStatus(item.fileReadingStatus):{},
    groupId:item.type==='group'&&typeof item.groupId==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(item.groupId)?item.groupId:null,
    folderName:typeof item.folderName==='string'?item.folderName:undefined,
    folderKey:!checkedFileKey&&item.type==='files'&&typeof item.folderKey==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(item.folderKey)?item.folderKey:null,
    fileKey:checkedFileKey,fileName:checkedFileKey&&fileName(item.fileName)?item.fileName:undefined,fileKind:checkedFileKey&&fileKind(item.fileKind)?item.fileKind:undefined,
    appKey:checkedAppKey,
    appName:item.type==='apps'&&fileName(item.appName)?item.appName:undefined,appIconData:item.type==='apps'?checkedAppIconData(item.appIconData):undefined,
    appPanelOpen:checkedAppPanelOpen,...(item.type==='apps'&&item.appWasCollected===true?{appWasCollected:true}:{}),appMinWidth,appMinHeight,
    appReuseExisting:!!checkedAppKey&&item.appReuseExisting===true,
    instanceNumber:typeof item.instanceNumber==='number'&&Number.isSafeInteger(item.instanceNumber)&&item.instanceNumber>0&&item.instanceNumber<1000000?item.instanceNumber:1,
    placement:checkedPlacement,minimized,restorePlacement:minimized?restorePlacement:null,groupCollapsed,groupExpandedPlacement,
    shortcuts:parseWebShortcuts(item.shortcuts,defaults.shortcuts),
    schedule:Array.isArray(item.schedule)?item.schedule.filter(e=>e && typeof e.id==='string' && typeof e.title==='string' && typeof e.location==='string' && Number.isInteger(e.day) && e.day>=0 && e.day<7 && /^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)).slice(0,500).map(e=>({...e,...(typeof e.workspaceId==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(e.workspaceId)?{workspaceId:e.workspaceId}:{}),autoOpen:e.autoOpen!==false})):[],
    calendarEvents:item.type==='calendar'?checkedCalendarEvents(item.calendarEvents):[],
    remaining:typeof item.remaining==='number'&&Number.isFinite(item.remaining)&&item.remaining>=0?item.remaining:1500,
    end:typeof item.end==='number'&&Number.isFinite(item.end)?item.end:null,
    alarmEnd:item.type==='focus'&&typeof item.alarmEnd==='number'&&Number.isFinite(item.alarmEnd)&&item.alarmEnd===item.end?item.alarmEnd:null,
    clockStopwatchElapsed:typeof item.clockStopwatchElapsed==='number'&&Number.isFinite(item.clockStopwatchElapsed)&&item.clockStopwatchElapsed>=0?Math.floor(item.clockStopwatchElapsed):0,
    clockStopwatchStartedAt:typeof item.clockStopwatchStartedAt==='number'&&Number.isFinite(item.clockStopwatchStartedAt)?item.clockStopwatchStartedAt:null,
    };
}
export function parseState(source: unknown): WorkspaceState {
  const value = (typeof source==='string'?JSON.parse(source):source) as Omit<WorkspaceState,'version'> & {version:number};
  if (!value || ![2,3,4,5,6,7,8,9,10].includes(value.version) || !Array.isArray(value.workspaces) || !value.workspaces.length) throw new Error('Unsupported workspace data');
  const ids = new Set<string>();
  const widgetIds = new Set<string>();
  const workspaces = value.workspaces.map(workspace=>{
    if (!workspace || typeof workspace.id!=='string' || ids.has(workspace.id) || !Array.isArray(workspace.widgets)) throw new Error('Invalid workspace');
    ids.add(workspace.id);
    const widgets:WidgetInstance[]=[];
    for(const raw of workspace.widgets){if(raw&&typeof raw==='object'&&!widgetTypes.includes((raw as {type?:unknown}).type as WidgetType))continue;const widget=checkedWidget(raw);if(!(raw as WidgetInstance).placement)widget.placement=nextPlacement(widget.type,widgets);if(!(raw as WidgetInstance).instanceNumber || widgets.some(w=>w.type===widget.type&&w.instanceNumber===widget.instanceNumber))widget.instanceNumber=nextInstanceNumber(widget.type,widgets);widgets.push(widget)}
    for (const widget of widgets) {if(widget.linkedWidgetId&&!widgets.some(other=>other.id===widget.linkedWidgetId&&other.linkedWidgetId===widget.id)){widget.linkedWidgetId=null;widget.linkedWidgetSide=null;}}
    for (const widget of widgets) { if (widgetIds.has(widget.id)) throw new Error('Duplicate widget instance'); widgetIds.add(widget.id); }
    const groups=migrateLegacyBrowserGroups(workspace.widgets,parseGroups(workspace.groups)),collectedIds=new Set(widgets.map(item=>item.id));let iconBytes=0;
    for(const group of groups){
      group.widgets=group.widgets.filter(item=>{if(item.kind!=='collected')return true;if(collectedIds.has(item.id))return false;collectedIds.add(item.id);return true});
      group.widgets=group.widgets.map(item=>{const iconData=groupEntryIconData(item);if(!iconData)return item;if(iconBytes+iconData.length>GROUP_ICON_BUDGET){if(item.kind==='collected'&&item.instance){const {appIconData:_ignored,...instance}=item.instance;return{...item,instance}}const {iconData:_ignored,...fallback}=item;return fallback}iconBytes+=iconData.length;return item});
    }
    // Older Group cards become reusable tray collections, without changing their links or geometry.
    for(const widget of widgets)if(widget.type==='group'){
      if(!widget.groupId||!groups.some(g=>g.id===widget.groupId)){
        const id=widget.groupId??widget.id;groups.push({id,name:widget.title,shortcuts:structuredClone(widget.shortcuts),widgets:[],expanded:false});widget.groupId=id;
      }
    }
    const role:WorkspaceRole=workspace.role==='dashboard'||workspace.role==='study'||workspace.role==='library'?workspace.role:workspace.name==='Study'?'study':'custom';
    return {id:workspace.id,name:workspaceName(workspace.name),widgets,groups,layout:'canvas' as const,role,...(workspace.extendedCanvas===true?{extendedCanvas:true}:{}),...(checkedDashboardLayout(workspace.dashboardLayout,widgets)?{dashboardLayout:checkedDashboardLayout(workspace.dashboardLayout,widgets)}:{})};
  });
  for(const workspace of workspaces)for(const widget of workspace.widgets)if(widget.type==='timetable')widget.schedule=widget.schedule.map(entry=>{if(!entry.workspaceId||ids.has(entry.workspaceId))return entry;const {workspaceId:_stale,...unlinked}=entry;return unlinked});
  let activeId=value.activeId;
  if(!workspaces.some(workspace=>workspace.role==='dashboard')){const dashboard=createWorkspace('Dashboard',['calendar','focus','notes','timetable'],'dashboard');workspaces.unshift(dashboard);ids.add(dashboard.id);if(value.version<8)activeId=dashboard.id;}
  const library=workspaces.find(workspace=>workspace.role==='library');
  if(library&&Array.isArray(value.presets))library.groups=migrateLegacyBrowserGroups(value.presets,library.groups);
  const dashboard=workspaces.find(workspace=>workspace.role==='dashboard');
  if(dashboard)for(const type of ['calendar','focus','notes','timetable'] as WidgetType[]){const existing=dashboard.widgets.find(widget=>widget.type===type);if(existing){existing.minimized=false;existing.restorePlacement=null;continue}const widget=createWidget(type);widget.instanceNumber=nextInstanceNumber(type,dashboard.widgets);widget.placement=nextPlacement(type,dashboard.widgets);dashboard.widgets.push(widget);}
  if (!ids.has(activeId)) throw new Error('Missing active workspace');
  const studyModes=parseStudyModes(value.studyModes),modeIds=new Set(studyModes.map(mode=>mode.id)),defaultStudyModeId=typeof value.defaultStudyModeId==='string'&&modeIds.has(value.defaultStudyModeId)?value.defaultStudyModeId:studyModes[0].id;
  return {version:10,activeId,workspaces,preventWidgetOverlap:value.preventWidgetOverlap===true,noteHistory:parseNoteHistory(value.noteHistory),studyModes,defaultStudyModeId,courseStudyModeDefaults:parseCourseModeDefaults(value.courseStudyModeDefaults,new Set(workspaces.map(item=>item.id)),studyModes),globalLayouts:parseGlobalWorkspaceLayouts(value.globalLayouts),sidebarCollapsed:value.sidebarCollapsed===true,sidebarPlugins:parseSidebarPlugins(value.sidebarPlugins),presets:parsePresets(value.presets),locale:value.locale==='zh-CN'?'zh-CN':'en',globalPluginEnabled:parseGlobalPluginEnabled(value.globalPluginEnabled),widgetTypeAddonDefaults:parseWidgetTypeAddonDefaults(value.widgetTypeAddonDefaults),theme:value.theme==='dark'?'dark':'light',density:value.density==='compact'?'compact':'comfortable',background:value.background==='transparent'?'transparent':'solid',shortcuts:parseShortcuts(value.shortcuts),appearance:value.appearance==='minimal'?'minimal':'liquid-glass',glass:parseGlass(value.glass),saveAppShortcutsOnAttach:value.saveAppShortcutsOnAttach!==false,appShutdownBehavior:parseAppShutdownBehavior(value.appShutdownBehavior),closeAppOnWidgetClose:value.closeAppOnWidgetClose!==false,showAppAttachAction:value.showAppAttachAction===true,showAppDetachAction:value.showAppDetachAction===true,showAppSaveAction:value.showAppSaveAction===true,showWidgetRelaunchAction:value.showWidgetRelaunchAction!==false,showWidgetExportPngAction:value.showWidgetExportPngAction!==false,widgetRelaunchMode:parseWidgetRelaunchMode(value.widgetRelaunchMode),widgetRelaunchPluginStatus:parseWidgetRelaunchPluginStatus(value.widgetRelaunchPluginStatus),widgetRelaunchColors:parseWidgetRelaunchColors(value.widgetRelaunchColors),screenshotPluginMode:parseScreenshotPluginMode(value.screenshotPluginMode),screenshotPluginColors:parseScreenshotPluginColors(value.screenshotPluginColors),screenshotPluginColorOverrides:parseScreenshotPluginColorOverrides(value.screenshotPluginColorOverrides),clockPluginMode:parseClockPluginMode(value.clockPluginMode),clockPluginColors:parseClockPluginColors(value.clockPluginColors),clockPluginColorOverrides:parseClockPluginColorOverrides(value.clockPluginColorOverrides),passThroughTransparentBackground:value.passThroughTransparentBackground===true,enableWholeWindowClickThrough:value.enableWholeWindowClickThrough===true,sidebarAutoCollapse:value.sidebarAutoCollapse!==false,workspaceTabsOnDesktop:value.workspaceTabsOnDesktop===true,canvasFrameRate:value.canvasFrameRate===30||value.canvasFrameRate===60?value.canvasFrameRate:'display',followWidgetToWorkspace:value.followWidgetToWorkspace!==false,autoOpenCourseEnvironments:value.autoOpenCourseEnvironments!==false,assistantFastExecutionEnabled:value.assistantFastExecutionEnabled===true};
}
export function migratePreview(value: unknown): WorkspaceState {
  const legacy = value as {active:string;theme:string;density:string;background:string;workspaces:Record<string,Array<Record<string,unknown>>>};
  if (!legacy || !legacy.workspaces || typeof legacy.workspaces!=='object') throw new Error('Invalid original preview');
  const workspaces = Object.entries(legacy.workspaces).map(([name,items])=>{
    if (!Array.isArray(items)) throw new Error('Invalid original preview');
    const workspace = createWorkspace(name,[]);
    for(const item of items){if(item.type==='browser'||item.type==='tagStatus')continue;const widget=checkedWidget({...item,type:item.type==='calculator'?'desmos':item.type,span:item.wide?2:1});widget.placement=nextPlacement(widget.type,workspace.widgets);workspace.widgets.push(widget)}
    workspace.groups=migrateLegacyBrowserGroups(items,workspace.groups);
    return workspace;
  });
  return parseState(JSON.stringify({version:2,workspaces,activeId:workspaces.find(w=>w.name===legacy.active)?.id??workspaces[0]?.id,theme:legacy.theme,density:legacy.density,background:legacy.background}));
}
