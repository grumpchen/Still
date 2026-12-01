import {minimizeWidgetInstance,restoreWidgetInstance,moveMinimizedWidgetInstance,toggleGroupCollapsed,constrainGroupCollapsedPlacement,type WidgetInstance} from './workspaces.ts';
import {constrainPlacement,type Placement} from './layout.ts';
import {widgetPlacementIsFree} from './widgetOverlap.ts';
export type LinkSide='left'|'right'|'top'|'bottom';
export function adjacentWidget(anchor:Placement,other:Placement,side:LinkSide,offset=0):Placement{
 return {...other,x:side==='left'?anchor.x-other.width:side==='right'?anchor.x+anchor.width:anchor.x+offset,y:side==='top'?anchor.y-other.height:side==='bottom'?anchor.y+anchor.height:anchor.y+offset};
}
export function setLinkedWidgetCompact(widgets:WidgetInstance[],id:string,open:boolean,width:number,height:number,preventOverlap=false):WidgetInstance[]{
 const anchor=widgets.find(item=>item.id===id);if(!anchor)return widgets;
 const peer=widgets.find(item=>item.id===anchor.linkedWidgetId&&item.linkedWidgetId===anchor.id);
 const compact=(w:WidgetInstance)=>w.type==='group'&&w.groupId?(w.groupCollapsed===!open?w:toggleGroupCollapsed(w,width,height)):open?restoreWidgetInstance(w,width,height):minimizeWidgetInstance(w,width,height);
 const first=compact(anchor);let second=peer?compact(peer):undefined;
 if(second&&anchor.linkedWidgetSide){
  const desired=adjacentWidget(first.placement,second.placement,anchor.linkedWidgetSide,anchor.linkedWidgetOffset??0);
  const placed=second.minimized?moveMinimizedWidgetInstance(second,desired,width,height).placement:second.type==='group'&&second.groupCollapsed?constrainGroupCollapsedPlacement(desired,width,height):constrainPlacement(second.type,desired,width,{width:second.appPanelOpen?second.appMinWidth:undefined,height:second.appPanelOpen?second.appMinHeight:undefined},height);
  const others=widgets.filter(item=>item.id!==anchor.id&&item.id!==peer!.id);
  if(placed.x!==desired.x||placed.y!==desired.y||preventOverlap&&!widgetPlacementIsFree(placed,others))throw new Error('Not enough space to change both linked widgets.');
  second=second.minimized?moveMinimizedWidgetInstance(second,placed,width,height):{...second,placement:placed};
  if(second.groupExpandedPlacement)second={...second,groupExpandedPlacement:{...second.groupExpandedPlacement,x:placed.x,y:placed.y}};
 }
 return widgets.map(item=>item.id===anchor.id?first:item.id===peer?.id&&second?second:item);
}

/** Snap a dragged widget to a nearby unlinked widget, choosing the nearest edge. */
export function findWidgetLinkSnap(moving:Placement,targets:readonly WidgetInstance[],threshold=24):{id:string;side:LinkSide;placement:Placement}|null{
 let best:{id:string;side:LinkSide;placement:Placement;distance:number}|null=null;
 for(const target of targets){const p=target.placement;
  const xOverlap=Math.min(moving.x+moving.width,p.x+p.width)-Math.max(moving.x,p.x);
  const yOverlap=Math.min(moving.y+moving.height,p.y+p.height)-Math.max(moving.y,p.y);
  const choices:[LinkSide,number,boolean][]=[['left',Math.abs(moving.x+moving.width-p.x),yOverlap>0],['right',Math.abs(moving.x-(p.x+p.width)),yOverlap>0],['top',Math.abs(moving.y+moving.height-p.y),xOverlap>0],['bottom',Math.abs(moving.y-(p.y+p.height)),xOverlap>0]];
  for(const [side,distance,overlaps] of choices){if(!overlaps||distance>threshold||best&&best.distance<=distance)continue;best={id:target.id,side,placement:adjacentWidget(p,moving,side,side==='left'||side==='right'?moving.y-p.y:moving.x-p.x),distance}}
 }
 return best?{id:best.id,side:best.side,placement:best.placement}:null;
}
