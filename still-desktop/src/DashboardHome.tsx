import {useEffect,useRef,useState} from 'react';
import type {GlobalWorkspaceLayout,GlobalLayoutCapture,WidgetInstance,Workspace,WorkspaceState} from './domain/workspaces.ts';
import {createWidget,widgetTypes} from './domain/workspaces.ts';
import type {Placement} from './domain/layout.ts';
import {widgetRegistry} from './widgets.tsx';
import {Icon} from './Icon.tsx';
import TimerWidget from './TimerWidget.tsx';
import {useDashboardDrag} from './useDashboardDrag.ts';
import {useLocale,useT} from './localization.tsx';

export interface DashboardHomeProps {
 dashboard:Workspace; library:Workspace|null; allWorkspaces:Workspace[]; update:(id:string,patch:Partial<WidgetInstance>)=>void; notify:(message:string)=>void;
 showClock?:(widget:WidgetInstance)=>boolean; workspaceActive:boolean; obscured:boolean; workspaceChoices:{id:string;name:string}[]; openWorkspace:(id:string)=>void;
 addCalendarEvent:()=>void; askAi:()=>void;
 workspaceTargets:{id:string;name:string}[]; commitWidgets:(widgets:WidgetInstance[],patches:Record<string,Partial<WidgetInstance>>,layout:NonNullable<Workspace['dashboardLayout']>)=>void;
 globalLayouts:GlobalWorkspaceLayout[];settings:Pick<WorkspaceState,'theme'|'density'|'background'|'appearance'|'glass'>;saveGlobalLayout:(name:string,sourceWorkspaceId:string,capture?:GlobalLayoutCapture)=>string;renameGlobalLayout:(id:string,name:string)=>string;duplicateGlobalLayout:(id:string)=>string;deleteGlobalLayout:(id:string)=>string;applyGlobalLayout:(id:string,targetId:string,mode:'append'|'replace')=>string|Promise<string>;undoGlobalLayout:()=>string;
}
const BASE_TYPES:WidgetInstance['type'][]=['calendar','focus','timetable','files'];
function readOrder(key:string,fallback:string[]){try{const value=JSON.parse(localStorage.getItem(key)||'null');return Array.isArray(value)?value.filter((id):id is string=>typeof id==='string'):fallback}catch{return fallback}}
function todayKey(){const date=new Date();return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}
interface TodayItem{id:string;title:string;time:string|null;category:string;workspaceId?:string}
function todayItems(workspaces:Workspace[]):TodayItem[]{const dateKey=todayKey(),weekday=(new Date().getDay()+6)%7,items:TodayItem[]=[];for(const owner of workspaces)for(const widget of owner.widgets){if(widget.type==='calendar')for(const event of widget.calendarEvents)if(event.date===dateKey)items.push({id:`${owner.id}-${widget.id}-${event.id}`,title:event.title,time:event.time,category:event.category});if(widget.type==='timetable')for(const entry of widget.schedule)if(entry.day===weekday)items.push({id:`${owner.id}-${widget.id}-${entry.id}`,title:entry.title,time:entry.time,category:'class',workspaceId:entry.workspaceId})}return items.sort((a,b)=>(a.time??'').localeCompare(b.time??''))}
function readSizes(key:string,widgets:WidgetInstance[]){try{const saved=JSON.parse(localStorage.getItem(key)||'{}') as Record<string,{width:number;height:number}>,mapped={...saved};for(const widget of widgets)if(!mapped[widget.id]&&saved[widget.type])mapped[widget.id]=saved[widget.type];return mapped}catch{return {}}}
export default function DashboardHome({dashboard,library,allWorkspaces,update,notify,showClock,workspaceActive,obscured,workspaceChoices,openWorkspace,addCalendarEvent,askAi,workspaceTargets,commitWidgets,globalLayouts,settings,saveGlobalLayout,renameGlobalLayout,duplicateGlobalLayout,deleteGlobalLayout,applyGlobalLayout,undoGlobalLayout}:DashboardHomeProps){
 const layoutKey='still-dashboard-layout-v2-'+dashboard.id,widgets=dashboard.widgets;
 const initialOrder=()=>dashboard.dashboardLayout?.order??readOrder(layoutKey,widgets.filter(widget=>BASE_TYPES.includes(widget.type)).map(widget=>widget.id));
 const [editing,setEditing]=useState(false),[sizes,setSizes]=useState<Record<string,{width:number;height:number}>>(()=>dashboard.dashboardLayout?.sizes??readSizes('still-dashboard-layout-v1-'+dashboard.id,widgets)),[order,setOrder]=useState<string[]>(initialOrder),[before,setBefore]=useState<{order:string[];sizes:typeof sizes;positions:Record<string,Placement>|null}>({order:[],sizes:{},positions:null}),[draftWidgets,setDraftWidgets]=useState<WidgetInstance[]>(widgets),[draftPatches,setDraftPatches]=useState<Record<string,Partial<WidgetInstance>>>({}),[layouts,setLayouts]=useState<Array<{id:string;name:string;sizes:Record<string,{width:number;height:number}>}>>(()=>{try{return JSON.parse(localStorage.getItem('still-dashboard-layouts-v1')||'[]')}catch{return []}}),[layoutDialog,setLayoutDialog]=useState(false),[layoutName,setLayoutName]=useState(''),[globalName,setGlobalName]=useState(''),[sourceWorkspaceId,setSourceWorkspaceId]=useState(dashboard.id),[applyTargetId,setApplyTargetId]=useState(''),[applyMode,setApplyMode]=useState<'append'|'replace'|''>(''),[selectedLayoutId,setSelectedLayoutId]=useState(''),[canUndoLayout,setCanUndoLayout]=useState(false),[upgradeId,setUpgradeId]=useState(''),[upgradeName,setUpgradeName]=useState(''),[addType,setAddType]=useState<WidgetInstance['type']>('notes');
 const [positions,setPositions]=useState<Record<string,Placement>|null>(()=>dashboard.dashboardLayout?.positioned?dashboard.dashboardLayout.placements??{}:null);
 const [openClockId,setOpenClockId]=useState<string|null>(null);
 const gridRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(editing)return;const available=new Set(widgets.map(widget=>widget.id)),next=dashboard.dashboardLayout?.order??readOrder(layoutKey,widgets.filter(widget=>BASE_TYPES.includes(widget.type)).map(widget=>widget.id));setOrder(next.filter(id=>available.has(id)));setSizes(dashboard.dashboardLayout?.sizes??readSizes('still-dashboard-layout-v1-'+dashboard.id,widgets));setPositions(dashboard.dashboardLayout?.positioned?dashboard.dashboardLayout.placements??{}:null)},[dashboard.id,dashboard.dashboardLayout,widgets,editing,layoutKey]);
 const t=useT(),locale=useLocale(),todayEvents=todayItems(allWorkspaces);
 const date=new Intl.DateTimeFormat(locale==='zh-CN'?'zh-CN':undefined,{weekday:'long',month:'long',day:'numeric'}).format(new Date());
 async function runLayoutAction(action:()=>string|Promise<string>):Promise<boolean>{try{notify(await action());return true}catch(error){notify(error instanceof Error?error.message:String(error));return false}}
 function finishEdit(save:boolean){if(save){const existing=new Set(widgets.map(widget=>widget.id));const nextOrder=order.filter(id=>draftWidgets.some(widget=>widget.id===id)),nextSizes=Object.fromEntries(nextOrder.filter(id=>sizes[id]).map(id=>[id,sizes[id]])),capture=globalCapture(),placements=Object.fromEntries(nextOrder.filter(id=>capture.placements?.[id]).map(id=>[id,capture.placements![id]]));commitWidgets(draftWidgets.filter(widget=>!existing.has(widget.id)),draftPatches,{order:nextOrder,sizes:nextSizes,placements,...(positions?{positioned:true}:{})});setOrder(nextOrder);try{localStorage.setItem(layoutKey,JSON.stringify(order.filter(id=>draftWidgets.some(widget=>widget.id===id))));localStorage.setItem('still-dashboard-layout-v1-'+dashboard.id,JSON.stringify(sizes))}catch{}}else{setOrder(before.order);setSizes(before.sizes);setPositions(before.positions);setDraftWidgets(widgets)}setDraftPatches({});setEditing(false)}
 function beginEdit(){
  setBefore({order:[...order],sizes:{...sizes},positions});
  setDraftWidgets(widgets);
  setEditing(true);
 }
 function addModule(){const existing=widgets.find(widget=>widget.type===addType&&!order.includes(widget.id));const item=existing??createWidget(addType);setDraftWidgets(current=>current.some(widget=>widget.id===item.id)?current:[...current,item]);setOrder(current=>current.includes(item.id)?current:[...current,item.id])}
 function removeModule(id:string){setOrder(current=>current.filter(item=>item!==id))}
 function move(id:string,target:string,after=false){if(id===target)return;setOrder(current=>{const next=current.filter(item=>item!==id),index=next.indexOf(target);next.splice(index<0?next.length:index+(after?1:0),0,id);return next})}
 const beginPointerDrag=useDashboardDrag(editing&&workspaceActive&&!layoutDialog,positions!==null,drop=>{
  if(drop.kind==='reorder')move(drop.id,drop.targetId,drop.after);
  else {
   setPositions(drop.placements);
   setSizes(current=>Object.fromEntries(Object.keys(current).map(id=>{
    const box=drop.placements[id];
    return [id,box?{width:box.width,height:box.height}:current[id]];
   })));
  }
 });
 function moduleContent(widget:WidgetInstance){
  const Renderer=widgetRegistry[widget.type].component;
  const apply=(patch:Partial<WidgetInstance>)=>{
   if(editing&&draftWidgets.some(item=>item.id===widget.id)){
    setDraftWidgets(current=>current.map(item=>item.id===widget.id?{...item,...patch}:item));
    setDraftPatches(current=>({...current,[widget.id]:{...current[widget.id],...patch}}));
   }else update(widget.id,patch);
  };
  return <Renderer widget={widget} update={apply} obscured={editing||layoutDialog||obscured} workspaceActive={workspaceActive} workspaceChoices={workspaceChoices} openWorkspace={openWorkspace} notify={notify}/>;
 }
 function globalCapture(sizeOverride?:Record<string,{width:number;height:number}>):GlobalLayoutCapture{const grid=gridRef.current,gridRect=grid?.getBoundingClientRect(),placements:NonNullable<GlobalLayoutCapture['placements']>={},currentWidgets=editing?draftWidgets:widgets;for(const id of order){const widget=currentWidgets.find(item=>item.id===id),element=grid?.querySelector<HTMLElement>(`[data-module-id="${id}"]`),rect=element?.getBoundingClientRect(),size=sizeOverride?.[id]??sizes[id]??dashboard.dashboardLayout?.sizes[id];if(rect&&gridRect&&rect.width>0&&rect.height>0)placements[id]={x:Math.max(0,Math.round(rect.left-gridRect.left)),y:Math.max(0,Math.round(rect.top-gridRect.top)),width:size?.width??Math.round(rect.width),height:size?.height??Math.round(rect.height)};else if(widget){const fallback=cardPositions[id]??dashboard.dashboardLayout?.placements?.[id]??widget.placement;placements[id]={...fallback,...(size??{})}}}const savedSizes=Object.fromEntries(order.flatMap(id=>{const size=sizeOverride?.[id]??sizes[id]??dashboard.dashboardLayout?.sizes[id];return size?[[id,size]]:[]}));return{widgetIds:order,widgets:currentWidgets.map(widget=>editing?{...widget,...draftPatches[widget.id]}:widget),dashboardLayout:{order:[...order],sizes:savedSizes,placements,...(positions?{positioned:true}:{})},placements}}
 function sizesForLayout(saved:Record<string,{width:number;height:number}>){return Object.fromEntries(widgets.flatMap(widget=>{const value=saved[widget.id]??saved[widget.type];return value?[[widget.id,value]]:[]}))}
 function persistLayouts(next:typeof layouts){setLayouts(next);localStorage.setItem('still-dashboard-layouts-v1',JSON.stringify(next))}
 function captureSize(id:string,event:React.PointerEvent<HTMLElement>){
  const card=event.currentTarget;
  // Native CSS resizing writes pixel dimensions inline. An ordinary click or
  // drag on an auto-sized card should not freeze its responsive dimensions.
  const width=Number.parseFloat(card.style.width),height=Number.parseFloat(card.style.height);
  if(!(width>0&&height>0))return;
  const previous=sizes[id]??cardPositions[id];
  if(previous?.width===width&&previous?.height===height)return;
  setSizes(current=>({...current,[id]:{width,height}}));
 }
 const visibleWidgets=order.map(id=>(editing?draftWidgets:widgets).find(widget=>widget.id===id)).filter((widget):widget is WidgetInstance=>!!widget);
 const cardPositions:Record<string,Placement>={};
 let boardHeight=0,boardWidth=0;
 if(positions)for(const widget of visibleWidgets){
  const original=positions[widget.id]??{...widget.placement,x:0,y:boardHeight?boardHeight+28:0};
  const rect={...original,...sizes[widget.id]};
  cardPositions[widget.id]=rect;
  boardHeight=Math.max(boardHeight,rect.y+rect.height);
  boardWidth=Math.max(boardWidth,rect.x+rect.width);
 }
 return <section className="dashboard-home" data-editing={editing||undefined} aria-label={t('dashboardWorkspace')}>
  <header className="dashboard-hero"><div className="dashboard-hero-copy"><span className="dashboard-eyebrow">{t('dashboardTagline')}</span><h2>{t('dashboardTitle')}</h2><p>{date}</p></div>
   <div className="dashboard-hero-actions"><div className="dashboard-hero-action-set" inert={!editing} aria-hidden={!editing||undefined}><select aria-label="Add module" value={addType} onChange={event=>setAddType(event.target.value as WidgetInstance['type'])}>{widgetTypes.filter(type=>type!=='group').map(type=><option key={type} value={type}>{widgetRegistry[type].name}</option>)}</select><button type="button" onClick={addModule}>Add module</button><button type="button" onClick={()=>finishEdit(false)}>Cancel</button><button type="button" onClick={()=>setLayoutDialog(true)}>Layouts</button><button type="button" className="primary" onClick={()=>finishEdit(true)}>Done</button></div><div className="dashboard-hero-action-set" inert={editing} aria-hidden={editing||undefined}><button type="button" onClick={beginEdit}>Edit Layout</button><button type="button" onClick={()=>setLayoutDialog(true)}>Layouts</button><button type="button" className="primary" onClick={askAi}>{t('askAi')}</button></div></div>
  </header>
  <section className="dashboard-today" aria-label="Today's schedule"><div><strong>Today</strong><span>{todayEvents.length?`${todayEvents.length} scheduled`:t('calendarEmpty')}</span></div>{todayEvents.length?todayEvents.map(event=><button type="button" key={event.id} className="dashboard-today-event" disabled={!event.workspaceId} onClick={()=>event.workspaceId&&openWorkspace(event.workspaceId)}><time>{event.time||'All day'}</time><span>{event.title}</span><small>{event.category}</small></button>):<button type="button" onClick={addCalendarEvent}>{t('addEvent')}</button>}</section>
  <div className={positions?"dashboard-grid-scroll":undefined}><div ref={gridRef} className="dashboard-grid" data-positioned={positions!==null||undefined} style={positions?{minWidth:boardWidth,height:boardHeight+(editing?120:0)}:undefined}>{visibleWidgets.map(widget=><article key={widget.id} data-module-id={widget.id} style={positions?{left:cardPositions[widget.id].x,top:cardPositions[widget.id].y,width:cardPositions[widget.id].width,height:cardPositions[widget.id].height}:sizes[widget.id]} onPointerUp={event=>editing&&captureSize(widget.id,event)} className={'dashboard-module dashboard-'+widget.type+'-module'+(editing?' dashboard-resizable dashboard-layout-item':'')}>
   <header className="dashboard-module-head"><span className="dashboard-module-icon"><Icon name={widgetRegistry[widget.type].icon}/></span><div><h3>{widget.title||t('widget_'+widget.type)}</h3><p>{widgetRegistry[widget.type].description}</p></div>
    {!editing&&widget.type!=='focus'&&showClock?.(widget)&&<>
     <button type="button" className="dashboard-clock-control widget-clock-control" popoverTarget={'dashboard-clock-'+widget.id}
      aria-label={t('openClockForWidget').replace('{title}',widget.title||t('widget_'+widget.type))}><Icon name="clock"/></button>
     <div id={'dashboard-clock-'+widget.id} className="widget-clock-popover dashboard-clock-popover" popover="auto" role="dialog"
      aria-label={t('clockTimerForWidget').replace('{title}',widget.title||t('widget_'+widget.type))}
      onToggle={event=>{if(event.newState==='open')setOpenClockId(widget.id);else setOpenClockId(id=>id===widget.id?null:id)}}>
      {openClockId===widget.id&&<TimerWidget variant="clock" widget={widget} workspaceActive={workspaceActive}
       update={patch=>update(widget.id,patch)} notify={notify}/>}
     </div>
    </>}
    {editing&&<><button type="button" className="dashboard-drag-handle" aria-label={`Drag to move ${widget.title||widgetRegistry[widget.type].name}`} onPointerDown={event=>beginPointerDrag(event,widget.id)}>⠿</button><button type="button" aria-label={'Remove '+(widget.title||widgetRegistry[widget.type].name)} onClick={()=>removeModule(widget.id)}>×</button></>}</header><div className={'dashboard-module-body dashboard-'+widget.type+'-body'}>{moduleContent(widget)}</div>
  </article>)}</div></div>
  {layoutDialog&&<div className="dashboard-layout-dialog" role="dialog" aria-modal="true" aria-label="Layouts"><div className="dashboard-layout-panel"><button className="dashboard-layout-close" onClick={()=>setLayoutDialog(false)}>Close</button><h2>Layouts</h2><section className="global-layout-manager"><h3>Global workspace layouts</h3><p>Saved layouts include widget content, groups, geometry, and appearance settings. Current appearance: {settings.appearance}; {settings.theme} theme; {settings.density} spacing.</p><form className="global-layout-save" onSubmit={event=>{event.preventDefault();const name=globalName.trim();if(name){runLayoutAction(()=>saveGlobalLayout(name,sourceWorkspaceId,sourceWorkspaceId===dashboard.id?globalCapture():undefined));setGlobalName('')}}}><label>Save a complete layout <input aria-label="Global layout name" value={globalName} onChange={event=>setGlobalName(event.target.value)} placeholder="Layout name"/></label><label>From workspace <select aria-label="Source workspace" value={sourceWorkspaceId} onChange={event=>setSourceWorkspaceId(event.target.value)}>{allWorkspaces.filter(item=>item.role!=='library').map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button type="submit" disabled={!globalName.trim()}>Save complete layout</button></form>{globalLayouts.length===0&&<p>No global layouts saved yet.</p>}{globalLayouts.map(layout=><section key={layout.id} className="global-layout-row"><button type="button" className="global-layout-select" aria-pressed={selectedLayoutId===layout.id} onClick={()=>setSelectedLayoutId(layout.id)}>{layout.name}<small>{layout.widgets.length} widgets · appearance included</small></button><button type="button" onClick={()=>{const name=window.prompt('Rename layout',layout.name);if(name?.trim())runLayoutAction(()=>renameGlobalLayout(layout.id,name))}}>Rename</button><button type="button" onClick={()=>runLayoutAction(()=>duplicateGlobalLayout(layout.id))}>Duplicate</button><button type="button" onClick={()=>runLayoutAction(()=>deleteGlobalLayout(layout.id))}>Delete</button></section>)}{selectedLayoutId&&<section className="global-layout-apply"><h4>Apply {globalLayouts.find(item=>item.id===selectedLayoutId)?.name}</h4><label>Target workspace <select aria-label="Apply target workspace" value={applyTargetId} onChange={event=>setApplyTargetId(event.target.value)}><option value="">Choose workspace</option>{workspaceTargets.map(target=><option key={target.id} value={target.id}>{target.name}</option>)}</select></label><label>How to apply <select aria-label="Apply mode" value={applyMode} onChange={event=>setApplyMode(event.target.value as typeof applyMode)}><option value="">Choose every time</option><option value="append">Append to current workspace</option><option value="replace">Replace current workspace</option></select></label><button type="button" disabled={!applyTargetId||!applyMode} onClick={()=>{void runLayoutAction(async()=>{const result=await applyGlobalLayout(selectedLayoutId,applyTargetId,applyMode as 'append'|'replace');setCanUndoLayout(true);return result});setApplyMode('')}}>Apply layout</button><button type="button" disabled={!canUndoLayout} onClick={()=>{void runLayoutAction(()=>{const result=undoGlobalLayout();setCanUndoLayout(false);return result})}}>Undo last layout change</button></section>}</section><form onSubmit={event=>{event.preventDefault();const name=layoutName.trim();if(name){persistLayouts([...layouts,{id:crypto.randomUUID(),name,sizes:{...sizes}}]);setLayoutName('')}}}><label>Save current layout <input aria-label="Layout name" value={layoutName} onChange={event=>setLayoutName(event.target.value)} placeholder="Layout name"/></label><button type="submit" disabled={!layoutName.trim()}>Save</button></form>{layouts.map(layout=><section key={layout.id} className="dashboard-saved-layout"><button type="button" onClick={()=>{const mapped=sizesForLayout(layout.sizes);setSizes(mapped);setUpgradeId(layout.id);setUpgradeName(layout.name+' complete')}}>{layout.name}</button><button type="button" onClick={()=>{const name=window.prompt('Rename layout',layout.name);if(name?.trim())persistLayouts(layouts.map(item=>item.id===layout.id?{...item,name:name.trim()}:item))}}>Rename</button><button type="button" onClick={()=>persistLayouts([...layouts,{...layout,id:crypto.randomUUID(),name:layout.name+' copy',sizes:{...layout.sizes}}])}>Duplicate</button><button type="button" onClick={()=>persistLayouts(layouts.filter(item=>item.id!==layout.id))}>Delete</button></section>)}{upgradeId&&<section className="dashboard-layout-preview"><h3>Upgrade size-only layout</h3><p>This saved preset contains sizes only, so it cannot restore the content that was present when it was saved. The complete template will use today’s visible Dashboard modules and content with this preset’s saved sizes.</p><label>Complete layout name <input aria-label="Complete layout name" value={upgradeName} onChange={event=>setUpgradeName(event.target.value)}/></label><button type="button" disabled={!upgradeName.trim()} onClick={()=>{const saved=layouts.find(item=>item.id===upgradeId);if(!saved)return;const mapped=sizesForLayout(saved.sizes);void runLayoutAction(()=>saveGlobalLayout(upgradeName,dashboard.id,globalCapture(mapped)))}}>Save complete layout</button></section>}</div></div>}
 </section>;
}
