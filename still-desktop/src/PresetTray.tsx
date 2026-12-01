import {Icon} from './Icon.tsx';
import {widgetRegistry} from './widgets.tsx';
import {TrayDragButton,trayFocusIntoView} from './TrayDragButton.tsx';
import type {WidgetPreset,PresetType} from './domain/presets.ts';
import {useEffect,useRef,useState} from 'react';
import {useT} from './localization.tsx';
interface Props {presets:WidgetPreset[];add:(preset:WidgetPreset)=>void;remove?:(id:string)=>void;editing?:boolean;onContextMenu:(event:React.MouseEvent<HTMLButtonElement>,id:string)=>void}

function title(preset:WidgetPreset):string {
 if(preset.type==='files')return preset.resourceKind==='document'?preset.fileName:preset.folderName;
 if(preset.type==='apps')return preset.appName;
 return widgetRegistry[preset.type].name;
}
function label(preset:WidgetPreset):string {
 return preset.name;
}
export default function PresetTray({presets,add,remove,editing=false,onContextMenu}:Props){
 const t=useT();
 const [removeGuard,setRemoveGuard]=useState(false),removeTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(removeTimer.current)clearTimeout(removeTimer.current)},[]);
 function removeItem(id:string){if(!remove||removeGuard)return;setRemoveGuard(true);remove(id);removeTimer.current=setTimeout(()=>{removeTimer.current=null;setRemoveGuard(false)},650)}
 return <section className="preset-tray" aria-label={t('savedShortcuts')}>
  <div className="preset-tray-entries">{presets.map(preset=>{
   const app=preset.type==='apps',file=preset.type==='files',displayName=label(preset),accessibleName=preset.name===title(preset)?preset.name:preset.name+' · '+title(preset);
   const icon=file&&preset.resourceKind==='document'?'notes':file?'files':widgetRegistry[preset.type].icon;
   return <div className={'preset-tray-entry '+(app?'preset-app-entry':'')+(file?' preset-file-entry':'')} key={preset.id}>
    <TrayDragButton className="preset-open" dragPayload={{kind:'preset',id:preset.id}} disabled={editing} onFocus={trayFocusIntoView} onContextMenu={event=>onContextMenu(event,preset.id)} aria-label={t('openSavedShortcut').replace('{name}',accessibleName)} title={accessibleName} onClick={()=>add(preset)}>
     {app&&preset.iconData?<img className="preset-app-icon" src={preset.iconData} alt=""/>:<Icon name={icon}/>}
     {!app&&<span>{displayName}</span>}
    </TrayDragButton>
    {editing&&remove&&<button type="button" className="preset-remove-favorite" aria-label={t('removeSavedShortcut')+' '+accessibleName} title={t('removeSavedShortcut')} disabled={removeGuard} onPointerDown={event=>event.stopPropagation()} onClick={event=>{event.preventDefault();event.stopPropagation();removeItem(preset.id)}} onDoubleClick={event=>{event.preventDefault();event.stopPropagation()}}>×</button>}
   </div>;
  })}
  </div>
 </section>;
}
