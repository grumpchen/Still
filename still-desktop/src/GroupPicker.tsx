import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Icon} from './Icon.tsx';
import {InstalledAppIcon} from './InstalledAppIcon.tsx';
import {appPanel} from './platform/appPanel.ts';
import {loadInstalledAppIcon} from './platform/installedAppIcons.ts';
import {readFavoriteWidgetTypes} from './domain/favoriteWidgets.ts';
import {groupWidgetEntry,type GroupWidgetEntry} from './domain/workspaces.ts';
import {widgetCatalog,widgetTypes,type WidgetType} from './domain/widgetCatalog.ts';
import type {InstalledAppChoice} from './domain/appPicker.ts';
import type {WidgetPreset} from './domain/presets.ts';
import {useLocale,useT} from './localization.tsx';

export default function GroupPicker({close,add,presets=[]}:{close:()=>void;add:(entry:GroupWidgetEntry)=>void;presets?:WidgetPreset[]}){
 const dialog=useRef<HTMLDialogElement>(null),t=useT(),cn=useLocale()==='zh-CN';
 const [page,setPage]=useState<'favorites'|'apps'>('favorites'),[apps,setApps]=useState<InstalledAppChoice[]>([]),[query,setQuery]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false);
 useEffect(()=>{dialog.current?.showModal()},[]);
 useEffect(()=>{if(page!=='apps'||!appPanel.available)return;let active=true;setLoading(true);void appPanel.installed().then(items=>{if(active)setApps(items)}).catch(e=>{if(active)setError(String(e))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[page]);
 function addType(type:WidgetType){if(type!=='group')add(groupWidgetEntry({type}))}
 async function addApp(app:InstalledAppChoice){if(busy)return;setBusy(true);setError('');try{const [source,picture]=await Promise.all([appPanel.selectInstalled(app.id),loadInstalledAppIcon(app.id)]);if(!source.sourceId)throw new Error('Please select the application again.');add(groupWidgetEntry({type:'apps',name:app.name,appSourceId:source.sourceId,iconData:picture.url}))}catch(e){setError(String(e))}finally{setBusy(false)}}
 const favorites=readFavoriteWidgetTypes().filter(type=>type!=='group');
 const types=widgetTypes.filter(type=>type!=='group');
 const typeButtons=(items:WidgetType[])=>items.map(type=><button key={type} type="button" onClick={()=>addType(type)}><Icon name={widgetCatalog[type].icon}/><span>{t('widget_'+type)}</span></button>);
 return createPortal(<dialog ref={dialog} className="group-picker" data-app-panel-occlusion onCancel={event=>{event.preventDefault();close()}} onClick={event=>{if(event.target===event.currentTarget)close()}} aria-label={cn?'添加到 Group':'Add to group'}><div className="group-picker-content"><header><strong>{cn?'添加到 Group':'Add to group'}</strong><button type="button" onClick={close} aria-label={t('closeDialog')}>×</button></header><div className="dock-page-tabs" role="tablist"><button role="tab" aria-selected={page==='favorites'} onClick={()=>setPage('favorites')}>{cn?'常用':'Favorites'}</button><button role="tab" aria-selected={page==='apps'} onClick={()=>setPage('apps')}>{cn?'应用':'Apps'}</button></div>{page==='favorites'?<div className="group-picker-body"><h3>{cn?'常用':'Favorites'}</h3><div className="favorite-types">{typeButtons(favorites)}{presets.filter(p=>p.type==='apps').map(p=>p.type==='apps'&&<button key={p.id} onClick={()=>add(groupWidgetEntry({type:'apps',name:p.appName,appSourceId:p.appSourceId,iconData:p.iconData}))}>{p.iconData&&<img src={p.iconData} alt=""/>}<span>{p.name}</span></button>)}</div><h3>{cn?'所有组件类型':'All widget types'}</h3><div className="favorite-types">{typeButtons(types)}</div></div>:<div className="group-picker-body"><input aria-label={t('dockSearchInstalledApps')} placeholder={t('dockSearchAppsPlaceholder')} value={query} onChange={e=>setQuery(e.target.value)}/>{!appPanel.available?<p>{t('dockAppsWindowsOnly')}</p>:loading?<p role="status">{t('dockLoadingApps')}</p>:<div className="dock-app-grid">{apps.filter(app=>app.name.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim())).map(app=><button className="dock-app" key={app.id} disabled={busy} onClick={()=>void addApp(app)}><InstalledAppIcon id={app.id} className="dock-app-fallback"/><span>{app.name}</span></button>)}</div>}</div>}{error&&<p role="alert">{error}</p>}</div></dialog>,document.body);
}
