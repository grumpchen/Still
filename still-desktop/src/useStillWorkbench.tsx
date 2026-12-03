import {widgetTypeAddonCatalog} from './domain/widgetTypeAddons.ts';
import {widgetCatalog,widgetTypes} from './domain/widgetCatalog.ts';
import {currentFilesView,currentWorkspaceWidget} from './platform/currentFilesView.ts';
import {useEffect,useRef,useState} from 'react';
import type {WorkspaceState} from './domain/workspaces.ts';
import {globalPluginIds,type InterfaceAction,type NoteIdentity,type WorkbenchAction} from './domain/workbenchActions.ts';
import {loadAutomationState,type RuleCatalog} from './domain/automationRules.ts';
import {createWorkbenchService,type WorkbenchLayoutHandlers,type WorkbenchReceipt,type WidgetWorkbenchAction} from './platform/workbenchOperations.ts';
import {configureCollectionOperationHost} from './platform/collectionOperations.ts';
import {automationCaptureInbox} from './platform/automationCaptureInbox.ts';
import {localFiles} from './platform/files.ts';
import {useAutomationRunner,type AutomationRunnerApi} from './useAutomationRunner.ts';
import {boundedWorkbenchContext} from './domain/workbenchContext.ts';

const storage={getItem:(key:string)=>localStorage.getItem(key),setItem:(key:string,value:string)=>localStorage.setItem(key,value)};
export interface StillWorkbenchHost {interfaceAction?:(action:InterfaceAction)=>string;viewport?:()=>{width:number;height:number};deleteNote?:(identity:NoteIdentity,expectedRevision:string)=>void|Promise<void>;getState:()=>WorkspaceState;commitState:(state:WorkspaceState)=>void;layoutHandlers:WorkbenchLayoutHandlers;widgetAction?:(action:WidgetWorkbenchAction,prompt:string)=>Promise<string>}
const RULES_CAPABILITIES='formā Rules can apply a saved layout once, daily, or weekly, and can file matching captured items.';
function describeReceipt(receipt:WorkbenchReceipt):string{
 const heading=receipt.status==='failed'?`Could not complete the action: ${receipt.summary}`:receipt.status==='outcome_unknown'?`The result could not be confirmed: ${receipt.summary}`:receipt.summary;
 if(receipt.status!=='succeeded')return heading;
 const data=receipt.data as {results?:Array<Record<string,unknown>>}|Array<Record<string,unknown>>|undefined;
 const rows=Array.isArray(data)?data:data?.results;
 if(!rows?.length)return heading;
 return heading+'\n'+rows.slice(0,20).map(item=>`• ${String(item.name??item.fileName??item.path??'Item')}${item.workspaceName?` · ${String(item.workspaceName)}`:''}${item.url?` · ${String(item.url)}`:''}`).join('\n');
}
/** App-root wiring; the runner stays mounted independently from the Rules view. */
export function useStillWorkbench(host:StillWorkbenchHost){
 const latest=useRef(host);latest.current=host;
 const runnerRef=useRef<AutomationRunnerApi|null>(null),lastResults=useRef<WorkbenchReceipt[]>([]);
 const getCatalog=():RuleCatalog=>{
  const state=latest.current.getState(),courses=state.workspaces.filter(item=>item.role==='study'||item.role==='custom');
  return{workspaces:state.workspaces.filter(item=>item.role!=='library').map(({id,name})=>({id,name})),courses:courses.map(({id,name})=>({id,title:name,workspaceId:id})),layouts:state.globalLayouts.map(({id,name})=>({id,name}))};
 };
 const [service]=useState(()=>createWorkbenchService({
  interfaceAction:action=>{if(!latest.current.interfaceAction)throw new Error('The workspace window is unavailable.');return latest.current.interfaceAction(action)},
  viewport:()=>{if(!latest.current.viewport)throw new Error('The canvas is unavailable.');return latest.current.viewport()},
  getState:()=>latest.current.getState(),commitState:next=>latest.current.commitState(next),...(latest.current.deleteNote?{deleteNote:(identity:NoteIdentity,revision:string)=>latest.current.deleteNote?.(identity,revision)}:{}),getCourses:()=>getCatalog().courses,
  layoutHandlers:{save:(...args)=>latest.current.layoutHandlers.save(...args),apply:(...args)=>latest.current.layoutHandlers.apply(...args),rename:(...args)=>latest.current.layoutHandlers.rename(...args),duplicate:(...args)=>latest.current.layoutHandlers.duplicate(...args),delete:(...args)=>latest.current.layoutHandlers.delete(...args),prepare:(...args)=>(latest.current.layoutHandlers.prepare??latest.current.layoutHandlers.apply)(...args)},
  saveRule:async (text:string)=>{const runner=runnerRef.current;if(!runner)return{kind:'error' as const,message:'Rules are still starting. Try again.'};return runner.createFromText(text)},
  ruleAdmin:{
   list:()=>{const loaded=loadAutomationState(storage);if(!loaded.ok)return[];return loaded.state.rules.map(rule=>{const latest=loaded.state.receipts.filter(receipt=>receipt.ruleId===rule.id).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];return{id:rule.id,enabled:rule.enabled,sourceText:rule.sourceText,trigger:rule.trigger,action:rule.action,...(latest?{latestReceipt:{status:latest.status,updatedAt:latest.updatedAt,...(latest.message?{message:latest.message}:{})}}:{})}})},
   enable:(id,enabled)=>{const api=runnerRef.current;if(!api)throw new Error('Rules are still starting.');api.setEnabled(id,enabled);const loaded=loadAutomationState(storage);if(!loaded.ok)throw new Error(loaded.message);const rule=loaded.state.rules.find(item=>item.id===id);if(!rule||rule.enabled!==enabled)throw new Error('The rule change could not be saved.');return enabled?'Enabled the automation rule.':'Disabled the automation rule.'},
   setLayoutMode:(id,mode)=>{const api=runnerRef.current;if(!api)throw new Error('Rules are still starting.');api.setLayoutMode(id,mode);const loaded=loadAutomationState(storage);if(!loaded.ok)throw new Error(loaded.message);const rule=loaded.state.rules.find(item=>item.id===id);if(!rule||rule.action.kind!=='prepareWorkspaceLayout'||rule.action.mode!==mode||rule.requiresModeChoice)throw new Error('The layout mode could not be saved.');return`Saved ${mode} mode for the automation rule.`},
   delete:id=>{const api=runnerRef.current;if(!api)throw new Error('Rules are still starting.');api.deleteRule(id);const loaded=loadAutomationState(storage);if(!loaded.ok)throw new Error(loaded.message);if(loaded.state.rules.some(item=>item.id===id))throw new Error('The automation rule could not be deleted.');return'Deleted the automation rule.'},
   runDue:async()=>{const api=runnerRef.current;if(!api)throw new Error('Rules are still starting.');return api.runDueNow()},
  },
  currentFilesTarget:(owner,selectedIds)=>currentFilesView(owner,selectedIds),
  getCaptureEvent:async id=>{const result=automationCaptureInbox.get(id);if(!result.ok)throw new Error(result.message);return result.value},
  searchFiles:async(ids,query)=>{const state=latest.current.getState();await Promise.allSettled(ids.map(async id=>{const widget=state.workspaces.flatMap(w=>w.widgets).find(w=>w.id===id);if(widget?.folderKey&&widget.folderKey!=='still-downloads-inbox')await localFiles.reuse(id,widget.folderKey)}));return localFiles.searchLibrary(ids,query)},
  widgetAction:(action,prompt)=>{if(!latest.current.widgetAction)throw new Error('The widget operation handler is unavailable.');return latest.current.widgetAction(action,prompt)},storage,
 }));
 useEffect(()=>{configureCollectionOperationHost({getState:()=>latest.current.getState(),commitState:next=>latest.current.commitState(next)})},[]);
 const runner=useAutomationRunner({storage,getCatalog,getService:()=>service.automationService});runnerRef.current=runner;
 const executeWorkbench=async(actions:WorkbenchAction[],prompt:string,selectedIds:string[]=[])=>{
  const receipts=await service.executeWorkbenchActions(actions,prompt,selectedIds);
  lastResults.current=receipts;
  return receipts.map(describeReceipt).join('\n\n');
 };
 return{runner,catalog:getCatalog(),service,executeWorkbench,workbenchContext:(prompt:string,selectedIds:string[])=>{
  const state=latest.current.getState(),workspace=state.workspaces.find(item=>item.id===state.activeId);
  const widgetTypeAddons=widgetTypeAddonCatalog.map(addon=>{
   const supported=widgetTypes.filter(type=>addon.availableFor(type));
   return {
    id:addon.id,globalEnabled:state.globalPluginEnabled?.[addon.id]!==false,
    supportedTypes:supported.length===widgetTypes.length?'all':supported,
    defaultOnFor:supported.filter(type=>state.widgetTypeAddonDefaults?.[type]?.includes(addon.id)),
   };
  });
  const snapshot={...boundedWorkbenchContext(service.snapshot(),lastResults.current),rulesCapabilities:RULES_CAPABILITIES,
   globalPlugins:globalPluginIds.map(id=>({id,enabled:state.globalPluginEnabled?.[id]!==false})),
   widgetTypeAddons,widgetTypeNames:{all:'All widgets',...Object.fromEntries(widgetTypes.map(type=>[type,widgetCatalog[type].name]))}};
  const view=workspace&&currentFilesView(workspace,selectedIds);
  const active=workspace&&currentWorkspaceWidget(workspace);
  const focus=active?{focusedWidget:{id:active.id,type:active.type}}:{};
  if(!view)return {...snapshot,...focus};
  // Exact relative paths are available for file operations. Other turns get display names only.
  const referencesFiles=/\b(?:file|files|folder|directory|rename)\b|文件|目录/i.test(prompt);
  const {folder,onlyFile,selectedFile,...visible}=view;
  return {...snapshot,...focus,currentFilesView:referencesFiles?view:{
   ...visible,
   folderName:folder.split('/').at(-1)||visible.folderName,
   selectedFileName:selectedFile?.split('/').at(-1),
  }};
 }};
}
