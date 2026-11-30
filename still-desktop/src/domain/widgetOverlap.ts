import type {Placement} from './layout.ts';
import type {WidgetInstance,WorkspaceState} from './workspaces.ts';

const MAX_ORIGIN=20_000;
const GAP=16;

export function placementsOverlap(a:Placement,b:Placement):boolean{
 return a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
}

export function widgetPlacementIsFree(candidate:Placement,widgets:readonly WidgetInstance[],id?:string):boolean{
 return !widgets.some(widget=>widget.id!==id&&placementsOverlap(candidate,widget.placement));
}

function findFreePlacement(preferred:Placement,occupied:readonly WidgetInstance[]):Placement{
 if(widgetPlacementIsFree(preferred,occupied))return preferred;
 const candidates:Placement[]=[];
 // Try keeping the original column or row, skipping directly past blockers.
 for(const axis of ['y','x'] as const){
  const size=axis==='y'?'height':'width';
  const candidate={...preferred};
  while(candidate[axis]<=MAX_ORIGIN){
   const blockers=occupied.filter(widget=>placementsOverlap(candidate,widget.placement));
   if(!blockers.length){candidates.push(candidate);break}
   candidate[axis]=Math.max(...blockers.map(widget=>widget.placement[axis]+widget.placement[size]+GAP));
  }
 }
 if(candidates.length)return candidates.reduce((best,current)=>
  current.x-preferred.x+current.y-preferred.y<best.x-preferred.x+best.y-preferred.y?current:best);
 // Near the saved coordinate limit, look for holes between the other cards.
 const edges=(axis:'x'|'y',size:'width'|'height')=>[0,...new Set(occupied.map(widget=>widget.placement[axis]+widget.placement[size]))].filter(value=>value<=MAX_ORIGIN);
 const xs=edges('x','width');
 for(const y of edges('y','height'))for(const x of xs){
  const candidate={...preferred,x,y};
  if(widgetPlacementIsFree(candidate,occupied))return candidate;
 }
 return preferred;
}

function shiftWidget(widget:WidgetInstance,placement:Placement):WidgetInstance{
 if(placement===widget.placement)return widget;
 const at={x:placement.x,y:placement.y};
 return {...widget,placement,
  ...(widget.minimized&&widget.restorePlacement?{restorePlacement:{...widget.restorePlacement,...at}}:{}),
  ...(widget.groupCollapsed&&widget.groupExpandedPlacement?{groupExpandedPlacement:{...widget.groupExpandedPlacement,...at}}:{}),
 };
}

/** Keep unchanged cards in place and make room for changed or newly added cards. */
export function reconcileWidgetOverlap(previous:WorkspaceState|undefined,next:WorkspaceState):WorkspaceState{
 if(!next.preventWidgetOverlap || previous?.preventWidgetOverlap&&previous.workspaces===next.workspaces)return next;
 const earlier=new Map(previous?.workspaces.map(workspace=>[workspace.id,workspace]));
 let changed=false;
 const workspaces=next.workspaces.map(workspace=>{
  if(workspace.role==='dashboard'||workspace.role==='library')return workspace;
  const before=earlier.get(workspace.id);
  if(previous?.preventWidgetOverlap&&before?.widgets===workspace.widgets&&workspace.extendedCanvas)return workspace;
  const positions=new Map(before?.widgets.map(widget=>[widget.id,widget.placement]));
  const occupied:WidgetInstance[]=[],pending:WidgetInstance[]=[];
  const initiallyEnabling=!previous?.preventWidgetOverlap;
  // Give locked cards priority when cleaning up pre-existing overlap.
  const locked=(widget:WidgetInstance)=>!!(next.globalPluginEnabled?.lock!==false&&widget.lockPluginEnabled&&widget.locked);
  const candidates=initiallyEnabling?[...workspace.widgets].sort((a,b)=>Number(locked(b))-Number(locked(a))):workspace.widgets;
  for(const widget of candidates){
   if(!initiallyEnabling&&positions.get(widget.id)===widget.placement)occupied.push(widget);
   else pending.push(widget);
  }
  const moved=new Map<string,WidgetInstance>();
  for(const widget of pending){
   const resolved=shiftWidget(widget,findFreePlacement(widget.placement,occupied));
   occupied.push(resolved);
   if(resolved!==widget)moved.set(widget.id,resolved);
  }
  if(!moved.size&&workspace.extendedCanvas)return workspace;
  changed=true;
  return {...workspace,extendedCanvas:true,widgets:moved.size?workspace.widgets.map(widget=>moved.get(widget.id)??widget):workspace.widgets};
 });
 return changed?{...next,workspaces}:next;
}

export function expandedCanvasDimensions(width:number,height:number,widgets:readonly {placement:Placement}[]){
 for(const {placement} of widgets){
  width=Math.max(width,placement.x+placement.width+20);
  height=Math.max(height,placement.y+placement.height+20);
 }
 return {width,height};
}
