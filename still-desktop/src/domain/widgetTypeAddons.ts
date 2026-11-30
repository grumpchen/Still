import {widgetAddonCatalog,type WidgetAddonDefinition} from './widgetAddons.ts';
import {widgetTypes,type WidgetType} from './widgetCatalog.ts';
import type {WidgetInstance,WorkspaceState} from './workspaces.ts';

export const widgetTypeAddonCatalog:readonly WidgetAddonDefinition[]=[
 ...widgetAddonCatalog,
 {id:'sticky-note',label:'notesStickyMode',addLabel:'notesStickyMode',removeLabel:'notesStickyMode',icon:'notes',
  availableFor:type=>type==='notes',isEnabled:widget=>widget.notesStickyMode===true,
  toggle:widget=>({notesStickyMode:!widget.notesStickyMode})},
];

export type WidgetTypeAddonScope=WidgetType|'all';
export type WidgetTypeAddonDefaults=Partial<Record<WidgetType,string[]>>;

export function parseWidgetTypeAddonDefaults(value:unknown):WidgetTypeAddonDefaults{
 if(!value||typeof value!=='object')return {};
 const input=value as Record<string,unknown>,defaults:WidgetTypeAddonDefaults={};
 for(const type of widgetTypes){
  const ids=input[type];
  if(!Array.isArray(ids))continue;
  const valid=widgetTypeAddonCatalog.filter(addon=>addon.availableFor(type)&&ids.includes(addon.id)).map(addon=>addon.id);
  if(valid.length)defaults[type]=valid;
 }
 return defaults;
}

export function widgetsOfType(state:WorkspaceState,type:WidgetTypeAddonScope):WidgetInstance[]{
 return state.workspaces.flatMap(workspace=>[
  ...workspace.widgets,
  ...workspace.groups.flatMap(group=>group.widgets.flatMap(entry=>entry.kind==='collected'&&entry.instance?[entry.instance]:[])),
 ]).filter(widget=>type==='all'||widget.type===type);
}

export function widgetTypesForAddon(scope:WidgetTypeAddonScope,addon:WidgetAddonDefinition):WidgetType[]{
 return (scope==='all'?widgetTypes:[scope]).filter(addon.availableFor);
}

export function isWidgetAddonEnabled(widget:WidgetInstance,addon:WidgetAddonDefinition):boolean{
 return addon.id==='lock'?widget.lockPluginEnabled&&widget.locked:addon.isEnabled(widget);
}

function widgetAddonMatches(widget:WidgetInstance,addon:WidgetAddonDefinition,enabled:boolean):boolean{
 return addon.id==='lock'?enabled
  ?widget.lockPluginEnabled&&widget.locked
  :!widget.lockPluginEnabled&&!widget.locked
  :addon.isEnabled(widget)===enabled;
}

function setWidgetAddonEnabled(widget:WidgetInstance,addon:WidgetAddonDefinition,enabled:boolean):WidgetInstance{
 if(widgetAddonMatches(widget,addon,enabled))return widget;
 if(addon.id==='lock')return{...widget,lockPluginEnabled:enabled,locked:enabled};
 return{...widget,...addon.toggle(widget)};
}

export function setTypeAddon(state:WorkspaceState,scope:WidgetTypeAddonScope,addon:WidgetAddonDefinition,enabled:boolean):WorkspaceState{
 const types=widgetTypesForAddon(scope,addon);
 if(!types.length)return state;
 const targets=new Set(types);
 const needsDefault=types.some(type=>(state.widgetTypeAddonDefaults?.[type]?.includes(addon.id)??false)!==enabled);
 const needsChange=(widget:WidgetInstance)=>targets.has(widget.type)&&!widgetAddonMatches(widget,addon,enabled);
 if(!needsDefault&&!widgetsOfType(state,scope).some(needsChange))return state;
 const defaults={...state.widgetTypeAddonDefaults};
 for(const type of types){
  const ids=new Set(defaults[type]);
  if(enabled)ids.add(addon.id);else ids.delete(addon.id);
  if(ids.size)defaults[type]=[...ids];else delete defaults[type];
 }
 const update=(widget:WidgetInstance)=>needsChange(widget)?setWidgetAddonEnabled(widget,addon,enabled):widget;
 return {...state,widgetTypeAddonDefaults:defaults,workspaces:state.workspaces.map(workspace=>{
  const widgets=workspace.widgets.map(update);
  const groups=workspace.groups.map(group=>{
   const entries=group.widgets.map(entry=>{
    if(entry.kind!=='collected'||!entry.instance)return entry;
    const instance=update(entry.instance);
    return instance===entry.instance?entry:{...entry,instance};
   });
   return entries.every((entry,index)=>entry===group.widgets[index])?group:{...group,widgets:entries};
  });
  return widgets.every((widget,index)=>widget===workspace.widgets[index])&&groups.every((group,index)=>group===workspace.groups[index])
   ?workspace:{...workspace,widgets,groups};
 })};
}

/** Apply defaults only to new instances. Moving or restoring a collected widget preserves its settings. */
export function applyDefaultsToNewWidgets(previous:WorkspaceState,next:WorkspaceState):WorkspaceState{
 const defaults=next.widgetTypeAddonDefaults;
 if(!defaults||previous.workspaces===next.workspaces||!Object.keys(defaults).length)return next;
 const previousById=new Map(previous.workspaces.map(workspace=>[workspace.id,workspace.widgets]));
 const candidates=next.workspaces.filter(workspace=>{
  const prior=previousById.get(workspace.id);
  return workspace.widgets!==prior&&workspace.widgets.some((widget,index)=>prior?.[index]?.id!==widget.id&&defaults[widget.type]);
 });
 if(!candidates.length)return next;
 const candidateSet=new Set(candidates);
 const known=new Set(previous.workspaces.flatMap(workspace=>[
  ...workspace.widgets.map(widget=>widget.id),
  ...workspace.groups.flatMap(group=>group.widgets.flatMap(entry=>entry.kind==='collected'&&entry.instance?[entry.instance.id]:[])),
 ]));
 let changed=false;
 const workspaces=next.workspaces.map(workspace=>{
  if(!candidateSet.has(workspace))return workspace;
  const widgets=workspace.widgets.map(widget=>{
   if(known.has(widget.id)||!defaults[widget.type])return widget;
   let nextWidget=widget;
   for(const addon of widgetTypeAddonCatalog){
    if(defaults[widget.type]?.includes(addon.id)&&!isWidgetAddonEnabled(nextWidget,addon))nextWidget=setWidgetAddonEnabled(nextWidget,addon,true);
   }
   if(nextWidget!==widget)changed=true;
   return nextWidget;
  });
  return widgets.some((widget,index)=>widget!==workspace.widgets[index])?{...workspace,widgets}:workspace;
 });
 return changed?{...next,workspaces}:next;
}
