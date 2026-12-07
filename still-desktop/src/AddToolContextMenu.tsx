import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import {Icon} from './Icon.tsx';
import {widgetCatalog,widgetTypes,type WidgetType} from './domain/widgetCatalog.ts';
import {useT} from './localization.tsx';
import type {WidgetPreset} from './domain/presets.ts';

export interface AddToolMenuTarget {x:number;y:number}
interface Props {target:AddToolMenuTarget;close:()=>void;choose:(type:WidgetType)=>void;favorites:WidgetType[];presets:WidgetPreset[];openPreset:(preset:WidgetPreset)=>void}

/** Right-click canvas panel: every widget type in the app, favorites first, plus saved app shortcuts. */
export default function AddToolContextMenu({target,close,choose,favorites,presets,openPreset}:Props){
 const t=useT();
 const menu=useRef<HTMLDivElement>(null);
 const [position,setPosition]=useState(()=>({left:Math.max(8,Math.min(target.x,window.innerWidth-392)),top:Math.max(8,Math.min(target.y,window.innerHeight-448))}));
 const favoriteTypes=widgetTypes.filter(type=>favorites.includes(type));
 const otherTypes=widgetTypes.filter(type=>!favorites.includes(type));
 const descriptionFor=(type:WidgetType)=>{const label=t('widgetDesc_'+type);return label.startsWith('widgetDesc_')?widgetCatalog[type].description:label};

 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null;
  menu.current?.querySelector<HTMLButtonElement>('button[role="menuitem"]')?.focus();
  return()=>{if(previous?.isConnected&&document.activeElement===document.body)previous.focus()};
 },[]);

 useLayoutEffect(()=>{
  const element=menu.current;if(!element)return;
  const rect=element.getBoundingClientRect();
  setPosition(current=>{
   const left=Math.max(8,Math.min(current.left,window.innerWidth-rect.width-8));
   const top=Math.max(8,Math.min(current.top,window.innerHeight-rect.height-8));
   return current.left===left&&current.top===top?current:{left,top};
  });
 },[favoriteTypes.length,otherTypes.length,presets.length]);

 useEffect(()=>{
  function dismissOutside(event:PointerEvent){if(!menu.current?.contains(event.target as Node))close()}
  function dismissEscape(event:globalThis.KeyboardEvent){if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close()}}
  function dismissOnViewportChange(event:Event){if(event.target instanceof Node&&menu.current?.contains(event.target))return;close()}
  document.addEventListener('pointerdown',dismissOutside,true);
  document.addEventListener('keydown',dismissEscape,true);
  window.addEventListener('resize',dismissOnViewportChange);
  window.addEventListener('scroll',dismissOnViewportChange,true);
  return()=>{document.removeEventListener('pointerdown',dismissOutside,true);document.removeEventListener('keydown',dismissEscape,true);window.removeEventListener('resize',dismissOnViewportChange);window.removeEventListener('scroll',dismissOnViewportChange,true)};
 },[close]);

 function keyDown(event:KeyboardEvent<HTMLDivElement>){
  if(event.key!=='ArrowDown'&&event.key!=='ArrowUp'&&event.key!=='ArrowRight'&&event.key!=='ArrowLeft')return;
  const items=Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')??[]);
  if(!items.length)return;
  const index=items.findIndex(item=>item===document.activeElement);
  const forward=event.key==='ArrowDown'||event.key==='ArrowRight';
  const next=index<0?0:(index+(forward?1:items.length-1))%items.length;
  items[next]?.focus();
  event.preventDefault();
 }

 return createPortal(<div ref={menu} data-app-panel-occlusion className="add-tool-context-menu tool-launcher" role="menu" aria-label={t('addTool')} style={position} onContextMenu={event=>event.preventDefault()} onKeyDown={keyDown}>
  <header className="tool-launcher-header"><strong>{t('addTool')}</strong><button type="button" className="tool-launcher-close" aria-label={t('cancel')} title={t('cancel')} onClick={close}>×</button></header>
  <div className="tool-launcher-scroll">
   {favoriteTypes.length>0&&<section className="tool-launcher-section" aria-label={t('dockShortcutsPage')}>
    <p className="add-tool-heading">{t('dockShortcutsPage')}</p>
    <div className="tool-launcher-grid">{favoriteTypes.map(type=><button key={type} type="button" role="menuitem" data-favorite="true" aria-label={t('widget_'+type)} title={descriptionFor(type)} onClick={()=>{close();choose(type)}}><Icon name={widgetCatalog[type].icon}/><span className="tool-launcher-tile-text"><span>{t('widget_'+type)}</span><small>{descriptionFor(type)}</small></span></button>)}</div>
   </section>}
   {otherTypes.length>0&&<section className="tool-launcher-section" aria-label={t('allWidgets')}>
    <p className="add-tool-heading">{t('allWidgets')}</p>
    <div className="tool-launcher-grid">{otherTypes.map(type=><button key={type} type="button" role="menuitem" aria-label={t('widget_'+type)} title={descriptionFor(type)} onClick={()=>{close();choose(type)}}><Icon name={widgetCatalog[type].icon}/><span className="tool-launcher-tile-text"><span>{t('widget_'+type)}</span><small>{descriptionFor(type)}</small></span></button>)}</div>
   </section>}
   {presets.length>0&&<section className="tool-launcher-section" aria-label={t('manageSavedShortcuts')}>
    <p className="add-tool-heading">{t('manageSavedShortcuts')}</p>
    <div className="tool-launcher-grid">{presets.map(preset=><button key={preset.id} type="button" role="menuitem" aria-label={preset.name} title={preset.name} onClick={()=>{close();openPreset(preset)}}><Icon name={widgetCatalog[preset.type].icon}/><span className="tool-launcher-tile-text"><span>{preset.name}</span><small>{t('widget_'+preset.type)}</small></span></button>)}</div>
   </section>}
  </div>
 </div>,document.body);
}
