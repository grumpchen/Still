import {useEffect,useRef,useState,type ReactNode, type RefObject} from 'react';
import {Icon} from './Icon.tsx';
import {appPanel} from './platform/appPanel.ts';
import {InstalledAppIcon} from './InstalledAppIcon.tsx';
import {loadInstalledAppIcon} from './platform/installedAppIcons.ts';
import type {InstalledAppChoice} from './domain/appPicker.ts';
import type {DroppedResource} from './platform/resourceDrop.ts';
import {useT,useLocale} from './localization.tsx';
import {widgetTypes,widgetCatalog,type WidgetType} from './domain/widgetCatalog.ts';
import {TrayDragButton} from './TrayDragButton.tsx';

type DockPage='apps'|'shortcuts';
interface Props {
 favorites:WidgetType[];onToggleFavorite:(type:WidgetType)=>void;onAddWidget:(type:WidgetType)=>void;onSaveApp:(source:DroppedResource)=>void;favoriteApps:string[];onRemoveApp:(name:string)=>void;
 editingFavorites:boolean;onEditingFavoritesChange:(editing:boolean)=>void;
 trayRef:RefObject<HTMLDivElement|null>;
 shortcuts:ReactNode;
 status:ReactNode;
 expanded:boolean;
 onExpandedChange:(expanded:boolean)=>void;
 onOpenInstalledApp:(app:InstalledAppChoice,source:DroppedResource)=>void;
 onEditShortcuts:()=>void;
 onRemoveDrop:boolean;
}

/** The bottom dock keeps saved widget shortcuts, while its Apps page lists Start Menu apps. */
export default function WorkspaceDock({trayRef,shortcuts,expanded,onExpandedChange,onOpenInstalledApp,onRemoveDrop,favorites,onToggleFavorite,onAddWidget,onSaveApp,favoriteApps,onRemoveApp,editingFavorites,onEditingFavoritesChange}:Props){
 const t=useT(),cn=useLocale()==='zh-CN';
 const [page,setPage]=useState<DockPage>('apps'),[apps,setApps]=useState<InstalledAppChoice[]>([]),[query,setQuery]=useState(''),[loading,setLoading]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState<string|null>(null),[recentlyRemovedFavorite,setRecentlyRemovedFavorite]=useState<string|null>(null);
 const mounted=useRef(true),request=useRef(0),loaded=useRef(false),shell=useRef<HTMLDivElement>(null);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;request.current++}},[]);
 useEffect(()=>{if(!expanded||page!=='apps'||loaded.current||!appPanel.available)return;const ticket=++request.current;setLoading(true);setError('');void appPanel.installed().then(items=>{if(mounted.current&&ticket===request.current){setApps(items);loaded.current=true}}).catch(reason=>{if(mounted.current&&ticket===request.current)setError(String(reason))}).finally(()=>{if(mounted.current&&ticket===request.current)setLoading(false)});},[expanded,page]);
 const matches=apps.filter(app=>app.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 async function launch(app:InstalledAppChoice){if(busy)return;setBusy(app.id);setError('');try{const [source,picture]=await Promise.all([appPanel.selectInstalled(app.id),loadInstalledAppIcon(app.id)]);if(mounted.current)onOpenInstalledApp({...app,iconData:picture.url},source)}catch(reason){if(mounted.current){setError(String(reason));loaded.current=false}}finally{if(mounted.current)setBusy(null)}}
 return <div ref={shell} className={'widget-tray-shell workspace-dock-shell '+(expanded?'dock-expanded':'')} onMouseEnter={()=>onExpandedChange(true)} onMouseLeave={()=>{if(!shell.current?.contains(document.activeElement))onExpandedChange(false)}} onFocusCapture={()=>onExpandedChange(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null)&&!shell.current?.matches(':hover'))onExpandedChange(false)}}>
  <section {...(expanded?{'data-app-panel-occlusion':'','data-app-panel-hide':''}:{})} id="workspace-tray" ref={trayRef} role="group" className={'widget-tray workspace-dock '+(onRemoveDrop?'tray-remove':'')} aria-label={t('dockTitle')} aria-describedby="widget-tray-help" data-expanded={expanded}>
   <button type="button" className="dock-reveal-rail" aria-label={expanded?t('dockExpandedAria'):t('dockShowApps')} aria-expanded={expanded} title={t('dockTitle')} onClick={()=>onExpandedChange(!expanded)} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();onExpandedChange(false)}}}><span/></button>
   {expanded&&<>
    <div className="dock-page-tabs" role="tablist" aria-label={t('dockPages')}>
     <button role="tab" aria-selected={page==='apps'} onClick={()=>{setPage('apps');onExpandedChange(true)}}>{t('dockAppsPage')}{apps.length>0&&<small>{apps.length}</small>}</button>
     <button role="tab" aria-selected={page==='shortcuts'} onClick={()=>{setPage('shortcuts');onExpandedChange(true)}}>{t('dockShortcutsPage')}</button>
     <span className="dock-tab-spacer"/>
    </div>
    <div className="dock-page-content" hidden={page!=='apps'}>
     <div className="dock-search-row"><span>{t('dockApplications')}</span><input aria-label={t('dockSearchInstalledApps')} placeholder={t('dockSearchAppsPlaceholder')} value={query} onChange={event=>setQuery(event.target.value)}/><button type="button" onClick={()=>{loaded.current=false;setQuery('');setError('');onExpandedChange(true);setPage('apps');request.current++;setLoading(true);const ticket=request.current;void appPanel.installed().then(items=>{if(mounted.current&&ticket===request.current){setApps(items);loaded.current=true}}).catch(reason=>{if(mounted.current&&ticket===request.current)setError(String(reason))}).finally(()=>{if(mounted.current&&ticket===request.current)setLoading(false)})}} disabled={!appPanel.available||loading} aria-label={t('dockRefreshInstalledApps')} title={t('dockRefreshAppsTooltip')}><Icon name="restart"/></button></div>
     {!appPanel.available?<p className="dock-message">{t('dockAppsWindowsOnly')}</p>:loading&&!apps.length?<p className="dock-message" role="status">{t('dockLoadingApps')}</p>:error?<p className="dock-message dock-error" role="alert">{error}</p>:<div className="dock-app-grid" data-trash-target="" aria-label={t('dockInstalledAppsRemoveHint')}>
      {matches.map(app=>{const favorite=favoriteApps.includes(app.name),guarded=recentlyRemovedFavorite===app.id;return <div key={app.id} className="favorite-app-item"><button type="button" className="dock-app" title={app.name} disabled={busy!==null||guarded} onClick={()=>void launch(app)}><InstalledAppIcon id={app.id} className="dock-app-fallback"/><span>{busy===app.id?t('dockOpening'):app.name}</span></button>{editingFavorites&&favorite?<button type="button" className="dock-app-remove-favorite" aria-label={t('removeAppFavorite').replace('{name}',app.name)} title={t('removeAppFavorite').replace('{name}',app.name)} disabled={busy!==null||guarded} onPointerDown={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();if(guarded)return;onRemoveApp(app.name);setRecentlyRemovedFavorite(app.id);setTimeout(()=>setRecentlyRemovedFavorite(current=>current===app.id?null:current),650)}} onDoubleClick={event=>{event.preventDefault();event.stopPropagation()}}>×</button>:!editingFavorites&&<button type="button" className="dock-app-favorite-toggle" aria-label={(favorite?t('removeAppFavorite').replace('{name}',app.name):t('addAppFavorite').replace('{name}',app.name))} title={favorite?t('removeAppFavorite').replace('{name}',app.name):t('addAppFavorite').replace('{name}',app.name)} aria-pressed={favorite} disabled={busy!==null||guarded} onPointerDown={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();if(favorite){onRemoveApp(app.name);setRecentlyRemovedFavorite(app.id);setTimeout(()=>setRecentlyRemovedFavorite(current=>current===app.id?null:current),650);return}setBusy(app.id);void appPanel.selectInstalled(app.id).then(onSaveApp).catch(reason=>setError(String(reason))).finally(()=>setBusy(null))}} onDoubleClick={event=>{event.preventDefault();event.stopPropagation()}}>{favorite?'★':'☆'}</button>}</div>})}
      {!matches.length&&<p className="dock-message">{query?t('dockNoMatchingApps'):t('dockNoStartShortcuts')}</p>}
     </div>}
    </div>
    <div className="dock-page-content dock-shortcuts-page" hidden={page!=='shortcuts'}>
     <div className="favorites-heading"><h3>{cn?'常用':'Favorites'}</h3><button type="button" aria-pressed={editingFavorites} onClick={()=>onEditingFavoritesChange(!editingFavorites)}>{editingFavorites?(cn?'完成':'Done'):(cn?'编辑常用':'Edit favorites')}</button></div><div className="tray-items dock-shortcuts-items">{shortcuts}</div><h3>{cn?'所有组件类型':'All widget types'}</h3><div className="favorite-types">{widgetTypes.map(type=>editingFavorites?<button key={type} type="button" className={favorites.includes(type)?'favorite-type-selected':''} aria-pressed={favorites.includes(type)} aria-label={(favorites.includes(type)?t('removeFavorite'):t('addFavorite'))+': '+t('widget_'+type)} onClick={()=>onToggleFavorite(type)}><Icon name={widgetCatalog[type].icon}/><span>{t('widget_'+type)}</span><span className="favorite-type-state" aria-hidden="true">{favorites.includes(type)?'':'+'}</span></button>:<TrayDragButton key={type} type="button" dragPayload={{kind:'type',type}} onClick={()=>onAddWidget(type)}><Icon name={widgetCatalog[type].icon}/><span>{t('widget_'+type)}</span></TrayDragButton>)}</div>
    </div>
   </>}
   <span id="widget-tray-help" className="tray-help-text">{t('dockHelp')}</span>
  </section>
 </div>
}
