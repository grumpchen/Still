import {minimizeWidgetInstance,restoreWidgetInstance,moveMinimizedWidgetInstance,toggleGroupCollapsed,constrainGroupCollapsedPlacement,type WidgetInstance} from './workspaces.ts';
import {constrainPlacement,type Placement} from './layout.ts';
import {widgetPlacementIsFree} from './widgetOverlap.ts';
export type LinkSide='left'|'right'|'top'|'bottom';
const oppositeSide:Record<LinkSide,LinkSide>={left:'right',right:'left',top:'bottom',bottom:'top'};
export function adjacentWidget(anchor:Placement,other:Placement,side:LinkSide,offset=0):Placement{
 return {...other,x:side==='left'?anchor.x-other.width:side==='right'?anchor.x+anchor.width:anchor.x+offset,y:side==='top'?anchor.y-other.height:side==='bottom'?anchor.y+anchor.height:anchor.y+offset};
}
/** Connect two workspace widgets with the same reciprocal metadata used by drag snapping. */
export function linkWidgetPair(widgets:WidgetInstance[],anchorId:string,peerId:string,side:LinkSide,width:number,height:number):WidgetInstance[]{
 const anchor=widgets.find(item=>item.id===anchorId),peer=widgets.find(item=>item.id===peerId);
 if(!anchor||!peer||anchor.id===peer.id)throw new Error('Choose two different existing widgets to link.');
 const anchorPeer=widgets.find(item=>item.id===anchor.linkedWidgetId&&item.linkedWidgetId===anchor.id),peerPeer=widgets.find(item=>item.id===peer.linkedWidgetId&&item.linkedWidgetId===peer.id);
 if(anchorPeer&&anchorPeer.id!==peer.id||peerPeer&&peerPeer.id!==anchor.id)throw new Error('Unlink each widget from its current partner before linking it to another widget.');
 if(anchor.lockPluginEnabled&&anchor.locked||peer.lockPluginEnabled&&peer.locked)throw new Error('Unlock both widgets before linking them.');
 const offset=side==='left'||side==='right'?peer.placement.y-anchor.placement.y:peer.placement.x-anchor.placement.x;
 const desired=adjacentWidget(anchor.placement,peer.placement,side,offset),placement=peer.type==='group'&&peer.groupCollapsed
  ?constrainGroupCollapsedPlacement(desired,width,height)
  :constrainPlacement(peer.type,desired,width,{width:peer.type==='apps'&&peer.appPanelOpen?peer.appMinWidth:undefined,height:peer.type==='apps'&&peer.appPanelOpen?peer.appMinHeight:undefined},height);
 if(placement.x!==desired.x||placement.y!==desired.y)throw new Error('There is not enough canvas space to place the linked widgets together.');
 const dx=placement.x-peer.placement.x,dy=placement.y-peer.placement.y,shiftedPeer=peer.minimized?moveMinimizedWidgetInstance(peer,placement,width,height):{...peer,placement,...(peer.groupExpandedPlacement?{groupExpandedPlacement:{...peer.groupExpandedPlacement,x:peer.groupExpandedPlacement.x+dx,y:peer.groupExpandedPlacement.y+dy}}:{})};
 return widgets.map(item=>item.id===anchor.id?{...item,linkedWidgetId:peer.id,linkedWidgetSide:side,linkedWidgetOffset:offset}:item.id===peer.id?{...shiftedPeer,linkedWidgetId:anchor.id,linkedWidgetSide:oppositeSide[side],linkedWidgetOffset:-offset}:item);
}
export function unlinkWidgetPair(widgets:WidgetInstance[],ids:readonly string[]):WidgetInstance[]{
 const selected=new Set(ids),expanded=new Set(selected);
 for(const widget of widgets)if(selected.has(widget.id)&&widget.linkedWidgetId)expanded.add(widget.linkedWidgetId);
 return widgets.map(widget=>expanded.has(widget.id)&&widget.linkedWidgetId?{...widget,linkedWidgetId:null,linkedWidgetSide:null,linkedWidgetOffset:0}:widget);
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
