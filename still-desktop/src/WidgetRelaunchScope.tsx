import {type WidgetTagColor} from './domain/workspaces.ts';
import type {WidgetRelaunchMode} from './domain/widgetRelaunch.ts';
import {useT} from './localization.tsx';

interface Props{
 mode:WidgetRelaunchMode;
 colors:Partial<Record<WidgetTagColor,WidgetRelaunchMode>>;
 setMode:(mode:WidgetRelaunchMode)=>void;
 setColor:(color:WidgetTagColor,mode:WidgetRelaunchMode|null)=>void;
 disabled?:boolean;
 applyModeToAll?:()=>void;
}

export default function WidgetRelaunchScope({mode,setMode,disabled=false,applyModeToAll}:Props){
 const t=useT();
 return <section className="widget-relaunch-scope" aria-label={t('widgetRelaunch')}>
   <label className="settings-row"><span>{t('whenStillStarts')}</span><select aria-label={t('widgetRelaunch')} disabled={disabled} value={mode} onChange={event=>setMode(event.target.value as WidgetRelaunchMode)}><option value="automatic">{t('automaticRelaunch')}</option><option value="manual">{t('waitManualRelaunch')}</option></select></label>
   {applyModeToAll&&<button type="button" aria-label={t('applyToAll')} disabled={disabled} onClick={applyModeToAll}>{t('applyToAll')}</button>}
  <p className="notice">{t('changesSyncPriority')}</p>
 </section>;
}
