import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {useLocale,useT} from './localization.tsx';
import {Icon} from './Icon.tsx';
import type {AssistantActivity} from './AssistantPanel.tsx';
import type {StudyModeProfile} from './domain/studyModes.ts';
import {availableWidgetAddons,type WidgetAddonDefinition} from './domain/widgetAddons.ts';
import {widgetTagColors,type GlobalWorkspaceLayout,type Workspace,type WorkspaceState,type WidgetInstance,type WidgetTagColor} from './domain/workspaces.ts';
import {isWidgetAddonEnabled,widgetTypeAddonCatalog,widgetsOfType,widgetTypesForAddon,type WidgetTypeAddonScope} from './domain/widgetTypeAddons.ts';
import {widgetCatalog,widgetTypes,type WidgetType} from './domain/widgetCatalog.ts';
import type {WidgetRelaunchOverride} from './domain/widgetRelaunch.ts';
import {clearAssistantMemory} from './domain/assistantMemory.ts';
import './stillConsole.css';

type Plugin={id:string;name:string;description:string;addon?:boolean};
const plugins:Plugin[]=[
 {id:'color-tag',name:'Color Tags',description:'Color label widgets so related work is easy to spot.',addon:true},
 {id:'clock-timer',name:'Clock Timer',description:'Add a focus timer directly to supported widgets.',addon:true},
 {id:'sticky-note',name:'Sticky Note',description:'Use a Notes widget as a clean, text-only note.'},
 {id:'screenshot',name:'Screenshots',description:'Capture a widget or workspace region from its actions.'},
 {id:'lock',name:'Lock',description:'Prevent widgets from moving or closing.'},
 {id:'pin-to-front',name:'Pin to Front',description:'Keep selected widgets above other cards.'},
];
type Tab='widgets'|'ai'|'workspaces'|'plugins';
interface Props{
 open:boolean;close:()=>void;state:WorkspaceState;workspace:Workspace;switchWorkspace:(id:string)=>void;createWorkspace:()=>void;renameWorkspace:()=>void;deleteWorkspace:(id:string)=>void;
 activity:AssistantActivity;
 activeMode:StudyModeProfile;studyModes:StudyModeProfile[];selectMode:(id:string)=>void;manageModes:()=>void;
 saveInstructions:(id:string,instructions:string)=>void;assistantSettingsRef:(node:HTMLDivElement|null)=>void;
 updateTypeAddon:(type:WidgetTypeAddonScope,addon:WidgetAddonDefinition,enabled:boolean)=>void;
 locateWidget:(workspaceId:string,widgetId:string)=>void;updateWidget:(id:string,patch:Partial<WidgetInstance>)=>void;
 togglePlugin:(id:string)=>void;saveLayout:()=>void;applyLayout:(id:string,targetId:string,mode:'append'|'replace')=>void;
 renameLayout:(id:string,name:string)=>void;duplicateLayout:(id:string)=>void;deleteLayout:(id:string)=>void;
}
const words=(locale:string,en:string,zh:string)=>locale==='zh-CN'?zh:en;
function colorName(color:WidgetTagColor,locale:string){const zh:Record<WidgetTagColor,string>={red:'红色',orange:'橙色',yellow:'黄色',green:'绿色',blue:'蓝色',purple:'紫色',gray:'灰色'};return locale==='zh-CN'?zh[color]:color[0].toUpperCase()+color.slice(1)}
function pluginName(id:string,locale:string){const cn:Record<string,string>={'color-tag':'颜色标签','clock-timer':'时钟计时器',screenshot:'截图',lock:'锁定','pin-to-front':'置顶','widget-relaunch':'启动时恢复'};return locale==='zh-CN'?cn[id]??id:plugins.find(item=>item.id===id)?.name??id}

export default function StillConsole(props:Props){
 const locale=useLocale(),t=useT();
 const [tab,setTab]=useState<Tab>('widgets'),[targetId,setTargetId]=useState(props.workspace.id),[layoutMode,setLayoutMode]=useState<'append'|'replace'>('append'),[renameId,setRenameId]=useState(''),[renameValue,setRenameValue]=useState(''),[selectedWidgetId,setSelectedWidgetId]=useState(''),[taggedOnly,setTaggedOnly]=useState(false);
 const layoutTargets=props.state.workspaces.filter(item=>item.role!=='library');
 const layoutTargetId=layoutTargets.some(item=>item.id===targetId)?targetId
  :layoutTargets.find(item=>item.id===props.workspace.id)?.id??layoutTargets[0]?.id??'';
 const [widgetPage,setWidgetPage]=useState<'instances'|'types'>('instances');
 const [instructionDrafts,setInstructionDrafts]=useState<Record<string,string|undefined>>({});
 const panel=useRef<HTMLElement>(null);
 const drag=useRef<{pointerId:number;x:number;y:number;left:number;top:number;width:number;height:number;dx:number;dy:number}|null>(null);
 const dragFrame=useRef(0);
 useEffect(()=>()=>cancelAnimationFrame(dragFrame.current),[]);
 useEffect(()=>{
  if(!props.open)return;
  const element=panel.current;if(!element)return;
  const notifyPanels=()=>window.dispatchEvent(new Event('still-app-panel-occlusion-changed'));
  const resize=new ResizeObserver(notifyPanels);resize.observe(element);
  notifyPanels();
  return()=>{resize.disconnect();notifyPanels()};
 },[props.open]);

 function trackDrag(event:PointerEvent<HTMLElement>){
  const gesture=drag.current;
  if(!gesture||gesture.pointerId!==event.pointerId)return;
  const maxLeft=Math.max(0,window.innerWidth-gesture.width);
  const maxTop=Math.max(0,window.innerHeight-gesture.height);
  gesture.dx=Math.min(maxLeft,Math.max(0,gesture.left+event.clientX-gesture.x))-gesture.left;
  gesture.dy=Math.min(maxTop,Math.max(0,gesture.top+event.clientY-gesture.y))-gesture.top;
  if(!dragFrame.current)dragFrame.current=requestAnimationFrame(()=>{
   dragFrame.current=0;
   if(panel.current){panel.current.style.translate=`${gesture.dx}px ${gesture.dy}px`;window.dispatchEvent(new Event('still-app-panel-occlusion-changed'))}
  });
 }

 function finishDrag(event:PointerEvent<HTMLElement>){
  const gesture=drag.current,element=panel.current;
  if(!gesture||gesture.pointerId!==event.pointerId||!element)return;
  if(event.type==='pointerup')trackDrag(event);
  cancelAnimationFrame(dragFrame.current);
  dragFrame.current=0;
  drag.current=null;
  if(gesture.dx||gesture.dy){
   element.style.left=`${gesture.left+gesture.dx}px`;
   element.style.top=`${gesture.top+gesture.dy}px`;
   element.style.right='auto';
  }
  element.style.translate='';
 }
 if(!props.open)return null;
 const enabled=props.state.globalPluginEnabled??{};
 const visibleWidgets=props.workspace.widgets.filter(item=>!taggedOnly||!!item.tagColor);
 const selectedWidget=visibleWidgets.find(item=>item.id===selectedWidgetId)??visibleWidgets[0];
 const tabs:[Tab,string,string][]=[['widgets','Widgets','组件'],['ai','AI','AI'],['workspaces','Workspaces','工作区'],['plugins','Plugins','插件']];
 return <section ref={panel} className="still-console" data-app-panel-hide="" role="dialog" aria-label="Console"
   onKeyDown={event=>{if(event.key==='Escape'&&!event.defaultPrevented){event.stopPropagation();props.close()}}}>
  <header className="still-console-head"
    onPointerDown={event=>{
      if(event.button!==0||!event.isPrimary||drag.current||(event.target as Element).closest('button')||!panel.current)return;
      const {left,top,width,height}=panel.current.getBoundingClientRect();
      drag.current={pointerId:event.pointerId,left,top,width,height,x:event.clientX,y:event.clientY,dx:0,dy:0};
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={trackDrag} onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}>
    <h2>{words(locale,'Console','控制台')}</h2>
    <button type="button" className="still-console-close" aria-label={t('closeDialog')} onClick={props.close}>×</button>
  </header>
   <div className="still-console-layout"><nav className="still-console-tabs" role="tablist" aria-label="Console sections">{tabs.map(([id,en,zh])=><button key={id} type="button" role="tab" aria-label={words(locale,en,zh)} title={words(locale,en,zh)} aria-selected={tab===id} onClick={()=>setTab(id)}><Icon name={id==='widgets'?'arrange':id==='ai'?'ai':id==='workspaces'?'sidebar':'settings'}/><span>{words(locale,en,zh)}</span></button>)}</nav>
   <div className="still-console-content">
    {tab==='widgets'&&<section role="tabpanel" aria-label="Widgets">
     <div className="still-console-segmented" role="group" aria-label={words(locale,'Widget scope','组件范围')}>
      <button type="button" aria-pressed={widgetPage==='instances'} onClick={()=>setWidgetPage('instances')}>{words(locale,'This workspace','当前工作区')}</button>
      <button type="button" aria-pressed={widgetPage==='types'} onClick={()=>setWidgetPage('types')}>{words(locale,'By type','按类型')}</button>
     </div>
     {widgetPage==='types'?<WidgetTypeControls state={props.state} update={props.updateTypeAddon}/>:<>
     <div className="still-console-section-title"><div><h3>{words(locale,'Widget controls','组件控制')}</h3><p>{words(locale,'Manage add-ons and startup behavior for this workspace.','管理此工作区的组件插件和启动行为。')}</p></div><span className="still-console-context">{props.workspace.name}</span></div>
     {taggedOnly&&<div className="still-console-filter"><span>{words(locale,'Widgets with a color tag','带颜色标签的组件')}</span><button type="button" onClick={()=>setTaggedOnly(false)}>×</button></div>}
     <div className="still-console-widget-manager"><div className="still-console-widget-list" role="listbox" aria-label={words(locale,'Widgets','组件')}>{visibleWidgets.map(widget=><button key={widget.id} type="button" role="option" aria-selected={selectedWidget?.id===widget.id} className="still-console-widget-choice" onClick={()=>setSelectedWidgetId(widget.id)}><span className="still-console-widget-icon"><Icon name={widget.type==='notes'?'notes':widget.type==='files'?'files':widget.type==='ai'||widget.type==='aiCommand'?'ai':'arrange'}/></span><span><b>{widget.title||t('widget_'+widget.type)}</b><small>{t('widget_'+widget.type)}</small></span>{widget.tagColor&&<i className="still-console-color-dot" data-tag-color={widget.tagColor}/>}</button>)}</div>
      {selectedWidget?<WidgetInspector widget={selectedWidget} locale={locale} global={enabled} update={props.updateWidget} locate={()=>props.locateWidget(props.workspace.id,selectedWidget.id)} openPlugins={()=>setTab('plugins')}/>:props.workspace.widgets.length>0?<div className="still-console-empty">{words(locale,'No tagged widgets here.','此工作区没有带标签的组件。')}</div>:null}
     </div>
     {props.workspace.widgets.length===0&&<div className="still-console-empty">{words(locale,'No widgets in this workspace yet.','此工作区还没有组件。')}</div>}
     </>}
    </section>}
    {tab==='ai'&&<ConsoleAiControls key={props.activeMode.id} {...props}
     draft={instructionDrafts[props.activeMode.id]}
     setDraft={text=>setInstructionDrafts(current=>({...current,[props.activeMode.id]:text}))}/>}
    {tab==='workspaces'&&<section role="tabpanel" aria-label="Workspaces">
     <div className="still-console-section-title"><div><h3>{words(locale,'Workspaces','工作区')}</h3><p>{words(locale,'Switch spaces and reuse saved layouts.','切换工作区并复用已保存布局。')}</p></div><button type="button" onClick={props.createWorkspace}>＋ {words(locale,'New','新建')}</button></div>
     <div className="still-console-workspaces">
      {props.state.workspaces.filter(item=>item.role!=='library').map(item=>{
       const builtin=item.role==='dashboard'||item.role==='library';
       const current=item.id===props.workspace.id;
       const deleteLabel=words(locale,`Delete workspace ${item.name}`,`删除工作区 ${item.name}`);
       return <div key={item.id} className="still-console-workspace-row">
        <span><b>{item.name}</b><small>{item.role==='dashboard'?words(locale,'Dashboard','仪表板'):item.role==='library'?words(locale,'Library','资料库'):words(locale,'Workspace','工作区')}</small></span>
        <div>
         {current?<em>{words(locale,'Current','当前')}</em>:<button type="button" onClick={()=>props.switchWorkspace(item.id)}>{words(locale,'Switch','切换')}</button>}
         {!builtin&&current&&<button type="button" onClick={props.renameWorkspace}>{words(locale,'Rename','重命名')}</button>}
         {!builtin&&<button type="button" aria-label={deleteLabel} title={deleteLabel} onClick={()=>props.deleteWorkspace(item.id)}><Icon name="trash"/></button>}
        </div>
       </div>;
      })}
     </div>
     <div className="still-console-layouts"><div className="still-console-section-title"><div><h3>{words(locale,'Saved layouts','已保存布局')}</h3><p>{words(locale,'Apply a layout as an addition or replace this workspace.','选择追加布局或替换当前工作区。')}</p></div><button type="button" disabled={props.workspace.role==='library'} onClick={props.saveLayout}>{words(locale,'Save current','保存当前布局')}</button></div>
      <div className="still-console-layout-options"><label><input type="radio" name="console-layout-mode" checked={layoutMode==='append'} onChange={()=>setLayoutMode('append')}/>{words(locale,'Add to workspace','追加到工作区')}</label><label><input type="radio" name="console-layout-mode" checked={layoutMode==='replace'} onChange={()=>setLayoutMode('replace')}/>{words(locale,'Replace workspace','替换工作区')}</label><label>{words(locale,'Apply to','应用到')}<select value={layoutTargetId} onChange={event=>setTargetId(event.target.value)}>{layoutTargets.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
      {props.state.globalLayouts.map(layout=><LayoutRow key={layout.id} layout={layout} locale={locale} rename={renameId===layout.id} renameValue={renameValue} setRenameValue={setRenameValue} onStartRename={()=>{setRenameId(layout.id);setRenameValue(layout.name)}} onSaveRename={()=>{props.renameLayout(layout.id,renameValue);setRenameId('')}} onCancelRename={()=>setRenameId('')} onApply={()=>props.applyLayout(layout.id,layoutTargetId,layoutMode)} onDuplicate={()=>props.duplicateLayout(layout.id)} onDelete={()=>props.deleteLayout(layout.id)}/>)}
      {!props.state.globalLayouts.length&&<div className="still-console-empty">{words(locale,'Save a layout from any workspace to reuse it here.','从任意工作区保存布局，即可在此重复使用。')}</div>}
     </div>
    </section>}
    {tab==='plugins'&&<section role="tabpanel" aria-label="Plugins"><div className="still-console-section-title"><div><h3>{words(locale,'Plugins','插件')}</h3><p>{words(locale,'Turn features on or off globally. Off plugins keep their saved settings and per-widget data.','全局开启或关闭功能。关闭时仍保留设置和组件数据。')}</p></div></div><div className="still-console-plugin-list">{plugins.map(plugin=><label key={plugin.id} className="still-console-plugin-row"><span className="still-console-plugin-icon"><Icon name={plugin.id==='color-tag'?'stack':plugin.id==='clock-timer'?'clock':plugin.id==='sticky-note'?'notes':plugin.id==='screenshot'?'camera':plugin.id==='lock'?'lock':'pin'}/></span><span className="still-console-plugin-copy"><b>{pluginName(plugin.id,locale)}</b><small>{words(locale,plugin.description,plugin.id==='color-tag'?'为相关组件添加颜色标签。':plugin.id==='clock-timer'?'在支持的组件上添加专注计时器。':plugin.id==='sticky-note'?'将 Notes 组件切换为纯文本便签。':plugin.id==='screenshot'?'通过组件操作截取组件或工作区区域。':plugin.id==='lock'?'防止组件移动或关闭。':'将选中的组件置于其他卡片上方。')}</small></span><ConsoleSwitch checked={enabled[plugin.id]!==false} onChange={()=>props.togglePlugin(plugin.id)} label={`${pluginName(plugin.id,locale)} ${words(locale,'enabled','已启用')}`}/></label>)}</div><div className="still-console-color-management"><div><b>{words(locale,'Color Tag management','颜色标签管理')}</b><small>{words(locale,'Keep labels on widgets, even while this plugin is off.','关闭插件时也会保留组件的标签。')}</small></div><div className="still-console-tag-counts">{widgetTagColors.map(color=>{const count=props.state.workspaces.flatMap(item=>item.widgets).filter(widget=>widget.tagColor===color).length;return <span key={color}><i className="still-console-color-dot" data-tag-color={color}/>{colorName(color,locale)} <b>{count}</b></span>})}</div><button type="button" disabled={!props.workspace.widgets.some(widget=>widget.tagColor)} onClick={()=>{setTaggedOnly(true);setWidgetPage('instances');setTab('widgets');setSelectedWidgetId(props.workspace.widgets.find(widget=>widget.tagColor)?.id??'')}}>{words(locale,'Browse tagged widgets','查看已标记组件')}</button></div></section>}
   </div>
  </div>
 </section>
}

function ConsoleSwitch({checked,mixed=false,disabled=false,label,onChange}:{checked:boolean;mixed?:boolean;disabled?:boolean;label:string;onChange:(enabled:boolean)=>void}){
 return <span className="still-console-switch">
  <input type="checkbox" aria-label={label} aria-checked={mixed?'mixed':checked} checked={checked||mixed} disabled={disabled}
   ref={node=>{if(node)node.indeterminate=mixed}} onChange={event=>onChange(mixed?true:event.target.checked)}/>
  <span className="still-console-switch-track" aria-hidden="true"/>
 </span>;
}

function WidgetTypeControls({state,update}:{state:WorkspaceState;update:Props['updateTypeAddon']}){
 const locale=useLocale(),t=useT();
 const [type,setType]=useState<WidgetType>('notes');
 const [allWidgets,setAllWidgets]=useState(false);
 const scope=allWidgets?'all':type;
 const name=t('widget_'+type);
 const widgets=widgetsOfType(state,scope);
 const scopeLabel=words(locale,'All widgets','所有组件');
 return <section className="still-console-type-controls" aria-label={words(locale,'Type-wide add-ons','按类型设置插件')}>
  <div className="still-console-section-title">
   <div><h3>{words(locale,'Widget types','组件类型')}</h3>
    <p>{words(locale,'Apply add-ons to existing widgets across workspaces and set the default for new ones.','对所有工作区中已有的同类组件应用插件，并为新组件设置默认值。')}</p>
   </div>
  </div>
  <div className="still-console-type-scope">
   <label className="still-console-type-picker">
    <Icon name={widgetCatalog[type].icon}/>
    <span>{words(locale,'Widget type','组件类型')}</span>
    <select value={type} disabled={allWidgets} onChange={event=>setType(event.target.value as WidgetType)}>
     {[...widgetTypes].sort((a,b)=>t('widget_'+a).localeCompare(t('widget_'+b),locale)).map(item=><option key={item} value={item}>{t('widget_'+item)}</option>)}
    </select>
   </label>
   <label className="still-console-all-widget-scope">
    <span>{scopeLabel}</span>
    <ConsoleSwitch checked={allWidgets} label={scopeLabel} onChange={setAllWidgets}/>
   </label>
  </div>
  <div className="still-console-plugin-list">
   {widgetTypeAddonCatalog.map(addon=>{
    const supportedTypes=widgetTypesForAddon(scope,addon);
    if(!supportedTypes.length)return null;
    const eligible=widgets.filter(widget=>addon.availableFor(widget.type));
    const count=eligible.filter(widget=>isWidgetAddonEnabled(widget,addon)).length;
    const defaultsOn=supportedTypes.filter(target=>state.widgetTypeAddonDefaults?.[target]?.includes(addon.id)).length;
    const allDefaultsOn=defaultsOn===supportedTypes.length;
    const allOn=allDefaultsOn&&count===eligible.length;
    const newWidgets=allDefaultsOn?words(locale,'On','开'):defaultsOn?words(locale,'Mixed','部分开启'):words(locale,'Off','关');
    const unavailable=state.globalPluginEnabled?.[addon.id]===false;
    const addonName=addon.id==='lock'?words(locale,'Lock add-on','锁定插件'):t(addon.label);
    const status=unavailable?words(locale,'Disabled in Plugins','已在插件中关闭')
     :addon.id==='lock'
      ?words(locale,`${count} of ${eligible.length} have this add-on · New widgets: ${newWidgets} · Does not lock widgets`,`已添加 ${count}/${eligible.length} 个 · 新组件：${newWidgets} · 不会锁定组件`)
      :words(locale,`${count} of ${eligible.length} enabled · New widgets: ${newWidgets}`,`已启用 ${count}/${eligible.length} 个 · 新组件：${newWidgets}`);
    return <label className="still-console-plugin-row" key={addon.id}>
     <span className="still-console-plugin-icon"><Icon name={addon.icon}/></span>
     <span className="still-console-plugin-copy"><b>{addonName}</b><small>{status}</small></span>
     <ConsoleSwitch checked={allOn} mixed={!allOn&&(count>0||defaultsOn>0)} disabled={unavailable}
      label={allWidgets?words(locale,`${addonName} for all widgets`,`所有组件的${addonName}`)
       :words(locale,`${addonName} for all ${name} widgets`,`${name}组件的${addonName}`)}
      onChange={enabled=>update(scope,addon,enabled)}/>
    </label>;
   })}
  </div>
 </section>;
}

type ConsoleAiProps=Pick<Props,'activity'|'activeMode'|'studyModes'|'selectMode'|'manageModes'|'saveInstructions'|'assistantSettingsRef'>&{
 draft?:string;
 setDraft:(text?:string)=>void;
};
function ConsoleAiControls({activity,activeMode,studyModes,selectMode,manageModes,saveInstructions,assistantSettingsRef,draft,setDraft}:ConsoleAiProps){
 const locale=useLocale(),t=useT(),zh=locale==='zh-CN';
 const [error,setError]=useState('');
 const [confirmMemoryClear,setConfirmMemoryClear]=useState(false),[memoryClearError,setMemoryClearError]=useState('');
 const text=draft??activeMode.instructions;
 const dirty=text!==activeMode.instructions;
 const automatic=activity.automatic;
 const status=activity.busy?words(locale,'Working…','正在处理…'):activity.watching?words(locale,'Waiting for trigger','等待触发'):activity.repeating?words(locale,'Repeating','重复执行中'):words(locale,'Idle','空闲');
 const schedule=automatic?.kind==='interval'
  ? zh?`每 ${automatic.count} ${{seconds:'秒',minutes:'分钟',hours:'小时'}[automatic.unit]}`:`Every ${automatic.count} ${automatic.count===1?automatic.unit.slice(0,-1):automatic.unit}`
  : automatic&&(zh?`当${automatic.kind==='click'?'点击':'打开'} ${automatic.target} 时`:`When you ${automatic.kind} ${automatic.target}`);

 return <section role="tabpanel" aria-label="AI" className="still-console-ai">
  <section className="still-console-ai-section" aria-label={words(locale,'AI activity','AI 活动')}>
   <div className="still-console-ai-status" role="status">
    <strong>{status}</strong>
    {automatic&&<div className="still-console-ai-task"><span>{automatic.prompt}</span><small>{schedule}</small></div>}
    {activity.repeating&&<button type="button" onClick={activity.stop}>{words(locale,'Stop automation','停止自动执行')}</button>}
   </div>
  </section>
  <form className="still-console-ai-section" onSubmit={event=>{
   event.preventDefault();
   if(!dirty)return;
   try{saveInstructions(activeMode.id,text);setDraft();setError('')}catch(reason){setError(reason instanceof Error?reason.message:String(reason))}
  }}>
   <div className="still-console-section-title">
    <h3>{words(locale,'Agent instructions','AI 指令')}</h3>
    <button type="button" onClick={manageModes}>{words(locale,'Manage modes','管理模式')}</button>
   </div>
   <label className="still-console-ai-mode">{words(locale,'Active mode','当前模式')}
    <select value={activeMode.id} disabled={dirty} onChange={event=>selectMode(event.target.value)}>
     {studyModes.map(mode=><option key={mode.id} value={mode.id}>{mode.name}</option>)}
    </select>
   </label>
   <label className="still-console-ai-instructions">
    <span>{words(locale,'Instructions for this mode','此模式的指令')}</span>
    <textarea rows={5} maxLength={8000} value={text} onChange={event=>{setDraft(event.target.value);setError('')}}
      placeholder={words(locale,'When explaining a physics problem, cite the equation and define its variables.','解释物理题时，写出公式并说明各变量的含义。')}/>
   </label>
   {error&&<p className="assistant-error" role="alert">{error}</p>}
   <div className="still-console-ai-actions">
    <button type="button" disabled={!dirty} onClick={()=>{setDraft();setError('')}}>{words(locale,'Discard edits','放弃修改')}</button>
    <button type="submit" className="primary" disabled={!dirty}>{words(locale,'Save instructions','保存指令')}</button>
   </div>
  </form>
  <details className="still-console-ai-section">
   <summary>{words(locale,'Model, permissions and memory','模型、权限和记忆')}</summary>
   <div className="still-console-memory-clear">
    <div><b>{words(locale,'Clear saved AI memory','清除已保存的 AI 记忆')}</b><small>{words(locale,'Clears saved memory shared across workspaces. Chat history remains available.','清除所有工作区共享的已保存记忆。聊天记录会保留。')}</small></div>
    {!confirmMemoryClear?<button type="button" onClick={()=>{setConfirmMemoryClear(true);setMemoryClearError('')}}>{words(locale,'Clear memory','清除记忆')}</button>:<div className="still-console-memory-confirm"><span>{words(locale,'Clear all saved assistant memory?','确定清除所有已保存的助手记忆吗？')}</span><button type="button" onClick={()=>setConfirmMemoryClear(false)}>{t('cancel')}</button><button type="button" className="still-console-memory-confirm-clear" onClick={()=>{if(clearAssistantMemory()){setConfirmMemoryClear(false);setMemoryClearError('');window.dispatchEvent(new Event('still-assistant-memory-changed'))}else setMemoryClearError(t('assistantMemoryStorageError'))}}>{t('assistantMemoryClear')}</button></div>}
    {memoryClearError&&<small className="still-console-memory-error" role="alert">{memoryClearError}</small>}
   </div>
   <div ref={assistantSettingsRef}/>
  </details>
 </section>;
}

function WidgetInspector({widget,locale,global,update,locate,openPlugins}:{widget:WidgetInstance;locale:string;global:Record<string,boolean>;update:(id:string,patch:Partial<WidgetInstance>)=>void;locate:()=>void;openPlugins:()=>void}){
 const t=useT(),addons=availableWidgetAddons(widget);
 return <article className="still-console-inspector"><div className="still-console-widget-top"><span className="still-console-widget-icon"><Icon name={widget.type==='notes'?'notes':widget.type==='files'?'files':widget.type==='ai'||widget.type==='aiCommand'?'ai':'arrange'}/></span><div className="still-console-widget-name"><b>{widget.title||t('widget_'+widget.type)}</b><small>{t('widget_'+widget.type)}</small></div><button type="button" className="still-console-locate" onClick={locate}>{words(locale,'Locate','定位')}</button></div>
  <section className="still-console-inspector-section"><h4>{words(locale,'Add-ons','插件')}</h4><div className="still-console-addons">{addons.map(addon=>{const active=addon.isEnabled(widget),available=global[addon.id]!==false;return <label key={addon.id} className={!available?'is-unavailable':''}><input type="checkbox" checked={active} disabled={!available} onChange={()=>update(widget.id,addon.toggle(widget))}/><span>{t(addon.label)}</span>{!available&&<button type="button" onClick={openPlugins}>{words(locale,'Enable','启用')}</button>}</label>})}</div>
   {global['color-tag']!==false&&<label className="still-console-inspector-row"><span>{words(locale,'Color Tag','颜色标签')}</span><select value={widget.tagColor??''} onChange={event=>update(widget.id,{tagColor:(event.target.value||null) as WidgetTagColor|null})}><option value="">{words(locale,'No tag','无标签')}</option>{widgetTagColors.map(color=><option key={color} value={color}>{colorName(color,locale)}</option>)}</select></label>}
  </section>
  <section className="still-console-inspector-section"><h4>{words(locale,'Behavior','行为')}</h4><label className="still-console-behavior"><span>{words(locale,'On startup','启动时')}</span><select value={widget.relaunchOverride} onChange={event=>update(widget.id,{relaunchOverride:event.target.value as WidgetRelaunchOverride})}><option value="follow">{words(locale,'Follow global setting','遵循全局设置')}</option><option value="automatic">{words(locale,'Open automatically','自动打开')}</option><option value="manual">{words(locale,'Open manually','手动打开')}</option></select></label>{global.lock!==false&&<label className="still-console-inspector-row"><span>{words(locale,'Lock widget','锁定组件')}</span><input type="checkbox" checked={widget.lockPluginEnabled&&widget.locked} onChange={event=>update(widget.id,{lockPluginEnabled:true,locked:event.target.checked})}/></label>}{global['pin-to-front']!==false&&<label className="still-console-inspector-row"><span>{words(locale,'Pin to front','置于最前')}</span><input type="checkbox" checked={widget.pinPluginEnabled&&widget.pinned} onChange={event=>update(widget.id,{pinPluginEnabled:true,pinned:event.target.checked})}/></label>}{widget.type==='notes'&&global['sticky-note']!==false&&<label className="still-console-inspector-row"><span>{words(locale,'Sticky note mode','便签模式')}</span><input type="checkbox" checked={!!widget.notesStickyMode} onChange={event=>update(widget.id,{notesStickyMode:event.target.checked})}/></label>}</section>
 </article>
}
function LayoutRow({layout,locale,rename,renameValue,setRenameValue,onStartRename,onSaveRename,onCancelRename,onApply,onDuplicate,onDelete}:{layout:GlobalWorkspaceLayout;locale:string;rename:boolean;renameValue:string;setRenameValue:(value:string)=>void;onStartRename:()=>void;onSaveRename:()=>void;onCancelRename:()=>void;onApply:()=>void;onDuplicate:()=>void;onDelete:()=>void}){
 return <div className="still-console-layout-row"><span>{rename?<input aria-label="Layout name" value={renameValue} maxLength={60} autoFocus onChange={event=>setRenameValue(event.target.value)} onKeyDown={event=>{if(event.key==='Enter')onSaveRename();if(event.key==='Escape')onCancelRename()}}/>:<><b>{layout.name}</b><small>{layout.widgets.length} {words(locale,'widgets','个组件')}</small></>}</span><div>{rename?<><button type="button" onClick={onSaveRename}>{words(locale,'Save','保存')}</button><button type="button" onClick={onCancelRename}>{words(locale,'Cancel','取消')}</button></>:<><button type="button" onClick={onApply}>{words(locale,'Apply','应用')}</button><button type="button" onClick={onStartRename}>{words(locale,'Rename','重命名')}</button><button type="button" onClick={onDuplicate}>{words(locale,'Copy','复制')}</button><button type="button" onClick={onDelete}>{words(locale,'Delete','删除')}</button></>}</div></div>
}
