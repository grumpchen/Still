import {useRef,useState} from 'react';
import {useLocale,useT} from './localization.tsx';
import {Icon} from './Icon.tsx';
import {availableWidgetAddons} from './domain/widgetAddons.ts';
import {widgetTagColors,type GlobalWorkspaceLayout,type Workspace,type WorkspaceState,type WidgetInstance,type WidgetTagColor} from './domain/workspaces.ts';
import type {WidgetRelaunchOverride} from './domain/widgetRelaunch.ts';
import './stillConsole.css';

type Plugin={id:string;name:string;description:string;addon?:boolean};
const plugins:Plugin[]=[
 {id:'color-tag',name:'Color Tags',description:'Color label widgets so related work is easy to spot.',addon:true},
 {id:'task-status',name:'Task Status',description:'Mark widgets as To do, In progress, or Done.',addon:true},
 {id:'clock-timer',name:'Clock Timer',description:'Add a focus timer directly to supported widgets.',addon:true},
 {id:'sticky-note',name:'Sticky Note',description:'Use a Notes widget as a clean, text-only note.'},
 {id:'screenshot',name:'Screenshots',description:'Capture a widget or workspace region from its actions.'},
 {id:'lock',name:'Lock',description:'Prevent widgets from moving or closing.'},
 {id:'pin-to-front',name:'Pin to Front',description:'Keep selected widgets above other cards.'},
];
type Tab='widgets'|'ai'|'workspaces'|'plugins';
interface Props{
 open:boolean;close:()=>void;state:WorkspaceState;workspace:Workspace;switchWorkspace:(id:string)=>void;createWorkspace:()=>void;renameWorkspace:()=>void;
 activity:{busy:boolean;repeating:boolean;watching:boolean;stop:()=>void};
 openAi:()=>void;locateWidget:(workspaceId:string,widgetId:string)=>void;updateWidget:(id:string,patch:Partial<WidgetInstance>)=>void;
 togglePlugin:(id:string)=>void;saveLayout:()=>void;applyLayout:(id:string,targetId:string,mode:'append'|'replace')=>void;
 renameLayout:(id:string,name:string)=>void;duplicateLayout:(id:string)=>void;deleteLayout:(id:string)=>void;
}
const words=(locale:string,en:string,zh:string)=>locale==='zh-CN'?zh:en;
function colorName(color:WidgetTagColor,locale:string){const zh:Record<WidgetTagColor,string>={red:'红色',orange:'橙色',yellow:'黄色',green:'绿色',blue:'蓝色',purple:'紫色',gray:'灰色'};return locale==='zh-CN'?zh[color]:color[0].toUpperCase()+color.slice(1)}
function pluginName(id:string,locale:string){const cn:Record<string,string>={'color-tag':'颜色标签','task-status':'任务状态','clock-timer':'时钟计时器',screenshot:'截图',lock:'锁定','pin-to-front':'置顶','widget-relaunch':'启动时恢复'};return locale==='zh-CN'?cn[id]??id:plugins.find(item=>item.id===id)?.name??id}

export default function StillConsole(props:Props){
 const locale=useLocale(),t=useT();
 const [tab,setTab]=useState<Tab>('widgets'),[targetId,setTargetId]=useState(props.workspace.id),[layoutMode,setLayoutMode]=useState<'append'|'replace'>('append'),[renameId,setRenameId]=useState(''),[renameValue,setRenameValue]=useState(''),[selectedWidgetId,setSelectedWidgetId]=useState(''),[taggedOnly,setTaggedOnly]=useState(false);
 const panel=useRef<HTMLElement>(null);
 const drag=useRef<{x:number;y:number;left:number;top:number}|null>(null);
 const [position,setPosition]=useState<{left:number;top:number}|null>(null);
 if(!props.open)return null;
 const enabled=props.state.globalPluginEnabled??{};
 const visibleWidgets=props.workspace.widgets.filter(item=>!taggedOnly||!!item.tagColor);
 const selectedWidget=visibleWidgets.find(item=>item.id===selectedWidgetId)??visibleWidgets[0];
 const tabs:[Tab,string,string][]=[['widgets','Widgets','组件'],['ai','AI','AI'],['workspaces','Workspaces','工作区'],['plugins','Plugins','插件']];
 return <section ref={panel} className="still-console" role="dialog" aria-label="Console"
   style={position?{left:position.left,top:position.top,right:'auto'}:undefined}
   onKeyDown={event=>{if(event.key==='Escape'&&!event.defaultPrevented){event.stopPropagation();props.close()}}}>
  <header className="still-console-head"
    onPointerDown={event=>{
      if(event.button!==0||(event.target as Element).closest('button')||!panel.current)return;
      const {left,top}=panel.current.getBoundingClientRect();
      drag.current={left,top,x:event.clientX,y:event.clientY};
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event=>{
      if(!drag.current||!panel.current)return;
      const {left,top,x,y}=drag.current;
      const {width,height}=panel.current.getBoundingClientRect();
      setPosition({
        left:Math.max(0,Math.min(window.innerWidth-width,left+event.clientX-x)),
        top:Math.max(0,Math.min(window.innerHeight-height,top+event.clientY-y)),
      });
    }} onLostPointerCapture={()=>{drag.current=null}}>
    <h2>{words(locale,'Console','控制台')}</h2>
    <button type="button" className="still-console-close" aria-label={t('closeDialog')} onClick={props.close}>×</button>
  </header>
   <div className="still-console-layout"><nav className="still-console-tabs" role="tablist" aria-label="Console sections">{tabs.map(([id,en,zh])=><button key={id} type="button" role="tab" aria-label={words(locale,en,zh)} title={words(locale,en,zh)} aria-selected={tab===id} onClick={()=>setTab(id)}><Icon name={id==='widgets'?'arrange':id==='ai'?'ai':id==='workspaces'?'sidebar':'settings'}/><span>{words(locale,en,zh)}</span></button>)}</nav>
   <div className="still-console-content">
    {tab==='widgets'&&<section role="tabpanel" aria-label="Widgets">
     <div className="still-console-section-title"><div><h3>{words(locale,'Widget controls','组件控制')}</h3><p>{words(locale,'Manage add-ons and startup behavior for this workspace.','管理此工作区的组件插件和启动行为。')}</p></div><span className="still-console-context">{props.workspace.name}</span></div>
     {taggedOnly&&<div className="still-console-filter"><span>{words(locale,'Widgets with a color tag','带颜色标签的组件')}</span><button type="button" onClick={()=>setTaggedOnly(false)}>×</button></div>}
     <div className="still-console-widget-manager"><div className="still-console-widget-list" role="listbox" aria-label={words(locale,'Widgets','组件')}>{visibleWidgets.map(widget=><button key={widget.id} type="button" role="option" aria-selected={selectedWidget?.id===widget.id} className="still-console-widget-choice" onClick={()=>setSelectedWidgetId(widget.id)}><span className="still-console-widget-icon"><Icon name={widget.type==='notes'?'notes':widget.type==='files'?'files':widget.type==='ai'||widget.type==='aiCommand'?'ai':'arrange'}/></span><span><b>{widget.title||t('widget_'+widget.type)}</b><small>{t('widget_'+widget.type)}</small></span>{widget.tagColor&&<i className="still-console-color-dot" data-tag-color={widget.tagColor}/>}</button>)}</div>
      {selectedWidget?<WidgetInspector widget={selectedWidget} locale={locale} global={enabled} update={props.updateWidget} locate={()=>props.locateWidget(props.workspace.id,selectedWidget.id)} openPlugins={()=>setTab('plugins')}/>:props.workspace.widgets.length>0?<div className="still-console-empty">{words(locale,'No tagged widgets here.','此工作区没有带标签的组件。')}</div>:null}
     </div>
     {props.workspace.widgets.length===0&&<div className="still-console-empty">{words(locale,'No widgets in this workspace yet.','此工作区还没有组件。')}</div>}
    </section>}
    {tab==='ai'&&<section role="tabpanel" aria-label="AI" className="still-console-ai"><div className="still-console-icon"><Icon name="ai"/></div><h3>{words(locale,'One Still AI conversation','一个 Still AI 对话')}</h3><p>{words(locale,'Your conversation follows you between workspaces. Open it to ask questions, inspect context, or make changes.','Still AI 对话会随你切换工作区。打开后可以提问、查看上下文或执行操作。')}</p>{(props.activity.repeating||props.activity.busy)&&<div className="still-console-ai-status"><span className={'still-console-live-dot'+(props.activity.busy?' is-busy':'')}/><span>{props.activity.busy?words(locale,'Still AI is working…','Still AI 正在工作…'):props.activity.watching?words(locale,'Watching for changes','正在监视变化'):words(locale,'Automatic check is running','自动检查正在运行')}</span>{props.activity.repeating&&<button type="button" onClick={props.activity.stop}>{words(locale,'Stop','停止')}</button>}</div>}<button type="button" className="primary" onClick={()=>{props.close();props.openAi()}}>{words(locale,'Open Still AI','打开 Still AI')}</button></section>}
    {tab==='workspaces'&&<section role="tabpanel" aria-label="Workspaces">
     <div className="still-console-section-title"><div><h3>{words(locale,'Workspaces','工作区')}</h3><p>{words(locale,'Switch spaces and reuse saved layouts.','切换工作区并复用已保存布局。')}</p></div><button type="button" onClick={props.createWorkspace}>＋ {words(locale,'New','新建')}</button></div>
     <div className="still-console-workspaces">{props.state.workspaces.map(item=><div key={item.id} className="still-console-workspace-row"><span><b>{item.name}</b><small>{item.role==='dashboard'?words(locale,'Dashboard','仪表板'):item.role==='library'?words(locale,'Library','资料库'):words(locale,'Workspace','工作区')}</small></span><div>{item.id===props.workspace.id?<em>{words(locale,'Current','当前')}</em>:<button type="button" onClick={()=>props.switchWorkspace(item.id)}>{words(locale,'Switch','切换')}</button>}{item.role!=='dashboard'&&item.role!=='library'&&item.id===props.workspace.id&&<button type="button" onClick={props.renameWorkspace}>{words(locale,'Rename','重命名')}</button>}</div></div>)}</div>
     <div className="still-console-layouts"><div className="still-console-section-title"><div><h3>{words(locale,'Saved layouts','已保存布局')}</h3><p>{words(locale,'Apply a layout as an addition or replace this workspace.','选择追加布局或替换当前工作区。')}</p></div><button type="button" disabled={props.workspace.role==='library'} onClick={props.saveLayout}>{words(locale,'Save current','保存当前布局')}</button></div>
      <div className="still-console-layout-options"><label><input type="radio" name="console-layout-mode" checked={layoutMode==='append'} onChange={()=>setLayoutMode('append')}/>{words(locale,'Add to workspace','追加到工作区')}</label><label><input type="radio" name="console-layout-mode" checked={layoutMode==='replace'} onChange={()=>setLayoutMode('replace')}/>{words(locale,'Replace workspace','替换工作区')}</label><label>{words(locale,'Apply to','应用到')}<select value={targetId} onChange={event=>setTargetId(event.target.value)}>{props.state.workspaces.filter(item=>item.role!=='library').map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
      {props.state.globalLayouts.map(layout=><LayoutRow key={layout.id} layout={layout} locale={locale} rename={renameId===layout.id} renameValue={renameValue} setRenameValue={setRenameValue} onStartRename={()=>{setRenameId(layout.id);setRenameValue(layout.name)}} onSaveRename={()=>{props.renameLayout(layout.id,renameValue);setRenameId('')}} onCancelRename={()=>setRenameId('')} onApply={()=>props.applyLayout(layout.id,targetId,layoutMode)} onDuplicate={()=>props.duplicateLayout(layout.id)} onDelete={()=>props.deleteLayout(layout.id)}/>)}
      {!props.state.globalLayouts.length&&<div className="still-console-empty">{words(locale,'Save a layout from any workspace to reuse it here.','从任意工作区保存布局，即可在此重复使用。')}</div>}
     </div>
    </section>}
    {tab==='plugins'&&<section role="tabpanel" aria-label="Plugins"><div className="still-console-section-title"><div><h3>{words(locale,'Plugins','插件')}</h3><p>{words(locale,'Turn features on or off globally. Off plugins keep their saved settings and per-widget data.','全局开启或关闭功能。关闭时仍保留设置和组件数据。')}</p></div></div><div className="still-console-plugin-list">{plugins.map(plugin=><label key={plugin.id} className="still-console-plugin-row"><span className="still-console-plugin-icon"><Icon name={plugin.id==='color-tag'?'stack':plugin.id==='task-status'?'study':plugin.id==='clock-timer'?'clock':plugin.id==='sticky-note'?'notes':plugin.id==='screenshot'?'camera':plugin.id==='lock'?'lock':'pin'}/></span><span className="still-console-plugin-copy"><b>{pluginName(plugin.id,locale)}</b><small>{words(locale,plugin.description,plugin.id==='color-tag'?'为相关组件添加颜色标签。':plugin.id==='task-status'?'标记为待办、进行中或已完成。':plugin.id==='clock-timer'?'在支持的组件上添加专注计时器。':plugin.id==='sticky-note'?'将 Notes 组件切换为纯文本便签。':plugin.id==='screenshot'?'通过组件操作截取组件或工作区区域。':plugin.id==='lock'?'防止组件移动或关闭。':'将选中的组件置于其他卡片上方。')}</small></span><span className="still-console-switch"><input type="checkbox" checked={enabled[plugin.id]!==false} onChange={()=>props.togglePlugin(plugin.id)} aria-label={`${pluginName(plugin.id,locale)} ${words(locale,'enabled','已启用')}`}/></span></label>)}</div><div className="still-console-color-management"><div><b>{words(locale,'Color Tag management','颜色标签管理')}</b><small>{words(locale,'Keep labels on widgets, even while this plugin is off.','关闭插件时也会保留组件的标签。')}</small></div><div className="still-console-tag-counts">{widgetTagColors.map(color=>{const count=props.state.workspaces.flatMap(item=>item.widgets).filter(widget=>widget.tagColor===color).length;return <span key={color}><i className="still-console-color-dot" data-tag-color={color}/>{colorName(color,locale)} <b>{count}</b></span>})}</div><button type="button" disabled={!props.workspace.widgets.some(widget=>widget.tagColor)} onClick={()=>{setTaggedOnly(true);setTab('widgets');setSelectedWidgetId(props.workspace.widgets.find(widget=>widget.tagColor)?.id??'')}}>{words(locale,'Browse tagged widgets','查看已标记组件')}</button></div></section>}
   </div>
  </div>
 </section>
}

function WidgetInspector({widget,locale,global,update,locate,openPlugins}:{widget:WidgetInstance;locale:string;global:Record<string,boolean>;update:(id:string,patch:Partial<WidgetInstance>)=>void;locate:()=>void;openPlugins:()=>void}){
 const t=useT(),addons=availableWidgetAddons(widget);
 return <article className="still-console-inspector"><div className="still-console-widget-top"><span className="still-console-widget-icon"><Icon name={widget.type==='notes'?'notes':widget.type==='files'?'files':widget.type==='ai'||widget.type==='aiCommand'?'ai':'arrange'}/></span><div className="still-console-widget-name"><b>{widget.title||t('widget_'+widget.type)}</b><small>{t('widget_'+widget.type)}</small></div><button type="button" className="still-console-locate" onClick={locate}>{words(locale,'Locate','定位')}</button></div>
  <section className="still-console-inspector-section"><h4>{words(locale,'Add-ons','插件')}</h4><div className="still-console-addons">{addons.map(addon=>{const active=addon.isEnabled(widget),available=global[addon.id]!==false;return <label key={addon.id} className={!available?'is-unavailable':''}><input type="checkbox" checked={active} disabled={!available} onChange={()=>update(widget.id,addon.toggle(widget))}/><span>{t(addon.label)}</span>{!available&&<button type="button" onClick={openPlugins}>{words(locale,'Enable','启用')}</button>}</label>})}</div>
   {global['color-tag']!==false&&<label className="still-console-inspector-row"><span>{words(locale,'Color Tag','颜色标签')}</span><select value={widget.tagColor??''} onChange={event=>update(widget.id,{tagColor:(event.target.value||null) as WidgetTagColor|null})}><option value="">{words(locale,'No tag','无标签')}</option>{widgetTagColors.map(color=><option key={color} value={color}>{colorName(color,locale)}</option>)}</select></label>}
   {global['task-status']!==false&&<label className="still-console-inspector-row"><span>{words(locale,'Task status','任务状态')}</span><select value={widget.taskStatus??''} onChange={event=>update(widget.id,{taskStatus:(event.target.value||null) as WidgetInstance['taskStatus']})}><option value="">{words(locale,'Off for this widget','此组件关闭')}</option><option value="todo">{words(locale,'To do','待办')}</option><option value="in-progress">{words(locale,'In progress','进行中')}</option><option value="done">{words(locale,'Done','已完成')}</option></select></label>}
  </section>
  <section className="still-console-inspector-section"><h4>{words(locale,'Behavior','行为')}</h4><label className="still-console-behavior"><span>{words(locale,'On startup','启动时')}</span><select value={widget.relaunchOverride} onChange={event=>update(widget.id,{relaunchOverride:event.target.value as WidgetRelaunchOverride})}><option value="follow">{words(locale,'Follow global setting','遵循全局设置')}</option><option value="automatic">{words(locale,'Open automatically','自动打开')}</option><option value="manual">{words(locale,'Open manually','手动打开')}</option></select></label>{global.lock!==false&&<label className="still-console-inspector-row"><span>{words(locale,'Lock widget','锁定组件')}</span><input type="checkbox" checked={widget.lockPluginEnabled&&widget.locked} onChange={event=>update(widget.id,{lockPluginEnabled:true,locked:event.target.checked})}/></label>}{global['pin-to-front']!==false&&<label className="still-console-inspector-row"><span>{words(locale,'Pin to front','置于最前')}</span><input type="checkbox" checked={widget.pinPluginEnabled&&widget.pinned} onChange={event=>update(widget.id,{pinPluginEnabled:true,pinned:event.target.checked})}/></label>}{widget.type==='notes'&&global['sticky-note']!==false&&<label className="still-console-inspector-row"><span>{words(locale,'Sticky note mode','便签模式')}</span><input type="checkbox" checked={!!widget.notesStickyMode} onChange={event=>update(widget.id,{notesStickyMode:event.target.checked})}/></label>}</section>
 </article>
}
function LayoutRow({layout,locale,rename,renameValue,setRenameValue,onStartRename,onSaveRename,onCancelRename,onApply,onDuplicate,onDelete}:{layout:GlobalWorkspaceLayout;locale:string;rename:boolean;renameValue:string;setRenameValue:(value:string)=>void;onStartRename:()=>void;onSaveRename:()=>void;onCancelRename:()=>void;onApply:()=>void;onDuplicate:()=>void;onDelete:()=>void}){
 return <div className="still-console-layout-row"><span>{rename?<input aria-label="Layout name" value={renameValue} maxLength={60} autoFocus onChange={event=>setRenameValue(event.target.value)} onKeyDown={event=>{if(event.key==='Enter')onSaveRename();if(event.key==='Escape')onCancelRename()}}/>:<><b>{layout.name}</b><small>{layout.widgets.length} {words(locale,'widgets','个组件')}</small></>}</span><div>{rename?<><button type="button" onClick={onSaveRename}>{words(locale,'Save','保存')}</button><button type="button" onClick={onCancelRename}>{words(locale,'Cancel','取消')}</button></>:<><button type="button" onClick={onApply}>{words(locale,'Apply','应用')}</button><button type="button" onClick={onStartRename}>{words(locale,'Rename','重命名')}</button><button type="button" onClick={onDuplicate}>{words(locale,'Copy','复制')}</button><button type="button" onClick={onDelete}>{words(locale,'Delete','删除')}</button></>}</div></div>
}
