import {useState,type DragEvent} from 'react';
import GroupPicker from './GroupPicker.tsx';
import {TrayDragButton} from './TrayDragButton.tsx';
import type {WidgetPreset} from './domain/presets.ts';
import {widgetCatalog,widgetTypes} from './domain/widgetCatalog.ts';
import {Icon} from './Icon.tsx';
import {groupWidgetEntry,type SavedGroup,type GroupWidgetEntry} from './domain/workspaces.ts';
import {shortcut,reorderShortcuts,type WebShortcut} from './domain/webShortcuts.ts';
import {useT,useLocale} from './localization.tsx';

export type GroupEditMode='link'|'widget'|undefined;
interface Props {presets?:WidgetPreset[];group:SavedGroup;update:(patch:Partial<Omit<SavedGroup,'id'>>)=>void;openLink?:(link:WebShortcut)=>void;openWidget?:(entry:GroupWidgetEntry)=>void;initialMode?:GroupEditMode;showNameField?:boolean}
const emptyLink=():WebShortcut=>({id:crypto.randomUUID(),name:'',url:'',icon:''});
export default function GroupEditor({group,update,openLink,openWidget,initialMode,showNameField=true,presets}:Props){
 const t=useT(),cn=useLocale()==='zh-CN';
 const [link,setLink]=useState<WebShortcut|null>(()=>initialMode==='link'?emptyLink():null);
 const [entry,setEntry]=useState<GroupWidgetEntry|null>(null);
 const [picker,setPicker]=useState(initialMode==='widget');
 const [error,setError]=useState('');
 const [dragged,setDragged]=useState<string|null>(null);
 function editLink(item?:WebShortcut){setEntry(null);setLink(item?{...item}:emptyLink());setError('')}
 function editWidget(item?:GroupWidgetEntry){setLink(null);setEntry(item?{...item}:groupWidgetEntry({type:'notes'}));setError('')}
 function cancel(){setEntry(null);setLink(null);setError('')}
 function save(){try{
  if(link){const item=shortcut(link);update({shortcuts:group.shortcuts.some(s=>s.id===item.id)?group.shortcuts.map(s=>s.id===item.id?item:s):[...group.shortcuts,item]})}
  if(entry){const item=groupWidgetEntry(entry);update({widgets:group.widgets.some(s=>s.id===item.id)?group.widgets.map(s=>s.id===item.id?item:s):[...group.widgets,item]})}
  cancel();
 }catch(e){setError(String((e as Error).message))}}
 function dragStart(event:DragEvent<HTMLDivElement>,kind:'link'|'widget',id:string){setDragged(`${kind}:${id}`);event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',`${kind}:${id}`)}
 function dragEnd(){setDragged(null)}
 function dropLink(event:React.DragEvent<HTMLDivElement>,target:WebShortcut){event.preventDefault();const source=(event.dataTransfer.getData('text/plain')||dragged||'').replace(/^link:/,'');if(!source||source===target.id)return;update({shortcuts:reorderShortcuts(group.shortcuts,source,target.id)});setDragged(null)}
 function widgetRows():GroupWidgetEntry[][]{const used=new Set<string>(),rows:GroupWidgetEntry[][]=[];for(const item of group.widgets){if(used.has(item.id))continue;used.add(item.id);const peer=item.kind==='collected'&&item.instance?.linkedWidgetId?group.widgets.find(other=>other.kind==='collected'&&other.id===item.instance?.linkedWidgetId&&other.instance?.linkedWidgetId===item.id):undefined;if(peer){used.add(peer.id);rows.push([item,peer])}else rows.push([item])}return rows}
 function dropWidget(event:React.DragEvent<HTMLDivElement>,target:GroupWidgetEntry){event.preventDefault();event.stopPropagation();const source=(event.dataTransfer.getData('text/plain')||dragged||'').replace(/^widget:/,'');const rows=widgetRows(),from=rows.findIndex(row=>row.some(item=>item.id===source)),to=rows.findIndex(row=>row.some(item=>item.id===target.id));if(from<0||to<0||from===to)return;const [row]=rows.splice(from,1);rows.splice(to,0,row);update({widgets:rows.flat()});setDragged(null)}
 function widgetCard(item:GroupWidgetEntry){return <div className={'group-item group-item-widget '+(item.kind==='collected'?'group-item-collected':'')+(dragged===`widget:${item.id}`?' is-dragging':'')} key={item.id}>
     <TrayDragButton dragPayload={{kind:'group-entry',groupId:group.id,id:item.id,entryKind:'widget'}} className="group-open" aria-label={item.kind==='collected'?t('restoreToWorkspace')+' '+item.name:t('addFromGroup')+' '+item.name} onClick={()=>openWidget?.(item)}>{item.kind==='collected'?(item.instance?.appIconData?<img className="group-icon group-icon-image" src={item.instance.appIconData} alt=""/>:<span className="group-icon"><Icon name={widgetCatalog[item.type].icon}/></span>):item.iconData?<img className="group-icon group-icon-image" src={item.iconData} alt=""/>:<span className="group-icon">{item.icon}</span>}<span>{item.name}<small>{item.kind==='collected'?t('restoreThisWidget'):t('newWidgetFromGroup')+' '+t('widget_'+item.type)}</small></span></TrayDragButton>
     <div className="group-item-actions">{item.kind!=='collected'&&<><button aria-label={t('edit')+' '+item.name} onClick={()=>editWidget(item)}>✎</button><button aria-label={t('remove')+' '+item.name+' '+t('fromGroup')} onClick={()=>update({widgets:group.widgets.filter(s=>s.id!==item.id)})}>×</button></>}</div>
    </div>}

 return <div className="group-widget">
  {showNameField&&<label className="group-name">{t('groupName')}<input aria-label={t('groupName')} placeholder={t('groupNameExample')} maxLength={60} value={group.name} onChange={e=>update({name:e.target.value})}/></label>}
  {link||entry?<form className="shortcut-form" onSubmit={e=>{e.preventDefault();save()}}>
   {entry&&<label>{t('widgetType')}<select aria-label={t('groupWidgetType')} value={entry.type} onChange={e=>setEntry(groupWidgetEntry({id:entry.id,type:e.target.value as GroupWidgetEntry['type']}))}>{widgetTypes.filter(type=>type!=='group').map(type=><option value={type} key={type}>{t('widget_'+type)}</option>)}</select></label>}
   <label>{t('name')}<input autoFocus aria-label={link?t('resourceName'):t('groupWidgetName')} required maxLength={60} value={(link??entry)!.name} onChange={e=>link?setLink({...link,name:e.target.value}):setEntry({...entry!,name:e.target.value})}/></label>
   {link&&<label>{t('websiteUrl')}<input aria-label={t('resourceUrl')} placeholder="https://…" required value={link.url} onChange={e=>setLink({...link,url:e.target.value})}/></label>}
   <label>{t('icon')}<input aria-label={link?t('resourceIcon'):t('groupWidgetIcon')} placeholder={t('iconExample')} maxLength={8} value={(link??entry)!.icon} onChange={e=>link?setLink({...link,icon:e.target.value}):setEntry({...entry!,icon:e.target.value})}/></label>
   {error&&<p className="widget-error" role="alert">{error}</p>}
   <div className="form-actions"><button type="button" onClick={cancel}>{t('cancel')}</button><button type="submit" className="primary">{link?t('saveLink'):t('saveWidget')}</button></div>
  </form>:<>
   <div className="group-items">
    {group.widgets.length>0&&<section className="group-section" aria-label={cn?'组件':'Widgets'}><div className="group-section-items">
    {widgetRows().map(row=><div className={'group-widget-row'+(row.length===2?' group-widget-linked-row':'')} key={row[0].id} draggable onDragStart={event=>dragStart(event,'widget',row[0].id)} onDragEnd={dragEnd} onDragOver={event=>event.preventDefault()} onDrop={event=>dropWidget(event,row[0])}>{widgetCard(row[0])}{row.length===2&&<><span className="group-linked-marker" role="img" aria-label={cn?'已连接':'Linked widgets'}><Icon name="link"/></span>{widgetCard(row[1])}</>}</div>)}
    </div></section>}
    {group.shortcuts.length>0&&<section className="group-section group-links-section" aria-label={cn?'链接':'Links'}><h3>{cn?'链接':'Links'}</h3><div className="group-section-items">
    {group.shortcuts.map(item=><div className={'group-item'+(dragged===`link:${item.id}`?' is-dragging':'')} key={item.id} draggable onDragStart={event=>dragStart(event,'link',item.id)} onDragEnd={dragEnd} onDragOver={event=>event.preventDefault()} onDrop={event=>dropLink(event,item)}>
     <TrayDragButton dragPayload={{kind:'group-entry',groupId:group.id,id:item.id,entryKind:'link'}} className="group-open" title={item.url} aria-label={(cn?'使用默认浏览器打开 ':'Open in default browser ')+item.name} onClick={()=>openLink?.(item)}><span className="group-icon">{item.icon}</span><span>{item.name}<small>{cn?'使用默认浏览器打开':'Open in default browser'} ↗</small></span></TrayDragButton>
     <div className="group-item-actions"><button aria-label={t('edit')+' '+item.name} onClick={()=>editLink(item)}>✎</button><button aria-label={t('remove')+' '+item.name+' '+t('fromGroup')} onClick={()=>update({shortcuts:group.shortcuts.filter(s=>s.id!==item.id)})}>×</button></div>
    </div>)}
    </div></section>}
    {!group.shortcuts.length&&!group.widgets.length&&<p className="group-empty">{t('emptyGroupHelp')}</p>}
   </div>
   <div className="group-add-actions"><button className="group-add" onClick={()=>setPicker(true)}>+ {t('addWidget')}</button><button className="group-add" onClick={()=>editLink()}>+ {t('addLink')}</button></div>
  </>}
  {picker&&<GroupPicker presets={presets} close={()=>setPicker(false)} add={item=>{update({widgets:[...group.widgets,item]});setPicker(false)}}/>}
 </div>;
}
