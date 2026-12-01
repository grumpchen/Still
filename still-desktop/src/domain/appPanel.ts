import {placement} from './layout.ts';
import type {WidgetInstance} from './workspaces.ts';
import {widgetCatalog} from './widgetCatalog.ts';
export interface AppSizeInfo {minWidth:number;minHeight:number;requiredWidth:number|null;requiredHeight:number|null;measured:boolean;probing:boolean}
export function appPanelFit(widget:WidgetInstance,info:AppSizeInfo,frameWidth:number,frameHeight:number):Partial<WidgetInstance>{
 if(!info.measured||info.probing)return {};
 // `measured` means this response contains fresh sizing information. A valid
 // floor replaces the cache; a fresh null clears it. During a probe the result
 // is not settled yet, so callers skip fit until the next native presentation.
 const minimum=(reported:number|null,frame:number,base:number,cached:number|undefined)=>typeof reported==='number'&&Number.isFinite(reported)&&reported>0?Math.min(3000,Math.max(base,Math.ceil(reported+Math.max(0,Number.isFinite(frame)?frame:0)))):info.measured===true?undefined:cached;
 const appMinWidth=minimum(info.requiredWidth,frameWidth,widgetCatalog.apps.minWidth,widget.appMinWidth),appMinHeight=minimum(info.requiredHeight,frameHeight,widgetCatalog.apps.minHeight,widget.appMinHeight);
 // minWidth/minHeight describe the reply's window, which may predate the user's latest drag.
 // Grow the current card only to the required minimum, never back to an earlier requested size.
 const p=widget.placement,width=Math.max(p.width,appMinWidth??0),height=Math.max(p.height,appMinHeight??0);
 const patch:Partial<WidgetInstance>={};if(width>p.width||height>p.height)patch.placement=placement('apps',{...p,width,height});
 if(appMinWidth!==widget.appMinWidth)patch.appMinWidth=appMinWidth;if(appMinHeight!==widget.appMinHeight)patch.appMinHeight=appMinHeight;
 return patch;
}
export interface PanelRect {left:number;top:number;right:number;bottom:number;width:number;height:number}
export interface PanelBounds {x:number;y:number;width:number;height:number}
const MAX_NATIVE_COORDINATE=20000;
function nativePosition(value:number){return Number.isFinite(value)?Math.max(-MAX_NATIVE_COORDINATE,Math.min(MAX_NATIVE_COORDINATE,value)):0}
function nativeSize(value:number){return Number.isFinite(value)?Math.max(1,Math.min(MAX_NATIVE_COORDINATE,value)):1}
export function appPanelGeometry(rect:PanelRect,viewport:PanelRect,active:boolean,obscured:boolean,resizeGrip:PanelRect|null=null,covered:PanelRect[]=[],viewportRight=viewport.right,viewportLeft=Number.NEGATIVE_INFINITY,reserved:PanelRect[]=[]):{bounds:PanelBounds;clip:PanelBounds;grip:PanelBounds|null;occlusions?:PanelBounds[];visible:boolean;viewportRight:number}{
 const left=Math.max(rect.left,viewport.left,0),top=Math.max(rect.top,viewport.top,0);
 const width=Math.max(0,Math.min(rect.right,viewport.right)-left),height=Math.max(0,Math.min(rect.bottom,viewport.bottom)-top);
 const boundsAreValid=[rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)&&Math.abs(rect.left)<=MAX_NATIVE_COORDINATE&&Math.abs(rect.top)<=MAX_NATIVE_COORDINATE&&rect.width>=1&&rect.height>=1&&rect.width<=MAX_NATIVE_COORDINATE&&rect.height<=MAX_NATIVE_COORDINATE;
 const bounds={x:nativePosition(rect.left),y:nativePosition(rect.top),width:nativeSize(rect.width),height:nativeSize(rect.height)};
 const clip={x:nativePosition(left),y:nativePosition(top),width:nativeSize(width),height:nativeSize(height)};
 // Hidden workspace DOM has zero-sized rectangles. A missing grip is valid;
 // a zero-sized grip rejects the native presentation before it can hide the app.
 const grip=resizeGrip&&resizeGrip.width>=1&&resizeGrip.height>=1&&[resizeGrip.left,resizeGrip.top,resizeGrip.width,resizeGrip.height].every(Number.isFinite)&&Math.abs(resizeGrip.left)<=MAX_NATIVE_COORDINATE&&Math.abs(resizeGrip.top)<=MAX_NATIVE_COORDINATE&&resizeGrip.width<=MAX_NATIVE_COORDINATE&&resizeGrip.height<=MAX_NATIVE_COORDINATE?{x:resizeGrip.left,y:resizeGrip.top,width:resizeGrip.width,height:resizeGrip.height}:null;
 const intersects=(items:PanelRect[])=>items.flatMap(item=>{const x=Math.max(left,item.left),y=Math.max(top,item.top),right=Math.min(left+width,item.right),bottom=Math.min(top+height,item.bottom);return right>x&&bottom>y?[{x,y,width:right-x,height:bottom-y}]:[]});
 const higherOcclusions=intersects(covered),reservedOcclusions=intersects(reserved),occlusions=[...higherOcclusions,...reservedOcclusions];
 // Attached HWNDs sit above the webview, so clipping at a horizontal edge can
 // leak pixels into the sidebar. Hide the native surface until it is clear.
 const crossesHorizontalEdge=rect.left<viewportLeft||rect.right>viewportRight;
 return{bounds,clip,grip,...(boundsAreValid&&occlusions.length?{occlusions}:{}),visible:active&&!obscured&&boundsAreValid&&width>1&&height>1&&!crossesHorizontalEdge&&higherOcclusions.length===0,viewportRight};
}

/** Hide an attached native window while the expanded overlay sidebar covers it. */
export function appCoveredBySidebar(app:PanelRect,sidebar:PanelRect|null):boolean{
 return !!sidebar&&app.left<sidebar.right&&app.right>sidebar.left&&app.top<sidebar.bottom&&app.bottom>sidebar.top;
}
