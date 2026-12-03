import type {AppShutdownBehavior} from './domain/appSettings.ts';
import type {WidgetTagColor} from './domain/workspaces.ts';
import type {WidgetRelaunchMode} from './domain/widgetRelaunch.ts';
import type {WorkspaceShortcuts} from './domain/shortcuts.ts';
import {shortcutLabel} from './domain/shortcuts.ts';
import type {CanvasFrameRate} from './domain/performance.ts';
import type {StartupStatus} from './domain/startup.ts';
import WidgetRelaunchScope from './WidgetRelaunchScope.tsx';
import {type Locale,useT} from './localization.tsx';

interface Props{
 locale:Locale;
 appShutdownBehavior:AppShutdownBehavior;
 closeAppOnWidgetClose:boolean;

 widgetRelaunchMode:WidgetRelaunchMode;
 widgetRelaunchColors:Partial<Record<WidgetTagColor,WidgetRelaunchMode>>;
 sidebarAutoCollapse:boolean;
 canvasFrameRate:CanvasFrameRate;
 assistantFastExecutionEnabled:boolean;
 startup:StartupStatus;
 startupLoading:boolean;
 setStartupEnabled:(enabled:boolean)=>void;
 shortcuts:WorkspaceShortcuts;
 openShortcuts:()=>void;
 runTutorial:()=>void;
 setSidebarAutoCollapse:(enabled:boolean)=>void;
 update:(patch:{locale?:Locale;appShutdownBehavior?:AppShutdownBehavior;closeAppOnWidgetClose?:boolean;widgetRelaunchMode?:WidgetRelaunchMode;canvasFrameRate?:CanvasFrameRate;assistantFastExecutionEnabled?:boolean;shortcuts?:WorkspaceShortcuts})=>void;
 setRelaunchColor:(color:WidgetTagColor,mode:WidgetRelaunchMode|null)=>void;
 applyRelaunchModeToAll:()=>void;
}

export default function GeneralSettings({locale,appShutdownBehavior,closeAppOnWidgetClose,widgetRelaunchMode,widgetRelaunchColors,shortcuts,openShortcuts,runTutorial,canvasFrameRate,sidebarAutoCollapse,setSidebarAutoCollapse,assistantFastExecutionEnabled,startup,startupLoading,setStartupEnabled,update,setRelaunchColor,applyRelaunchModeToAll}:Props){
 const t=useT();
 return <section className="settings-page general-settings" role="tabpanel" id="settings-general" aria-labelledby="settings-tab-general">
  <h3>{t('generalSettings')}</h3>
  <h4>{t('language')}</h4>
  <label className="settings-row"><span>{t('language')}</span><select aria-label={t('language')} value={locale} onChange={event=>update({locale:event.target.value as Locale})}><option value="en">{t('english')}</option><option value="zh-CN">{t('simplifiedChinese')}</option></select></label>
  <h4>{t('gettingStarted')}</h4>
  <div className="settings-row"><span>{t('stillTutorial')}<small>{t('tutorialDescription')}</small></span><button type="button" onClick={runTutorial}>{t('runTutorialAgain')}</button></div>
  <h4>{t('aiAssistant')}</h4>
  <label className="settings-row general-settings-toggle"><span>{t('assistantFastExecution')}<small>{t('assistantFastExecutionDescription')}</small></span><input type="checkbox" aria-label={t('assistantFastExecution')} checked={assistantFastExecutionEnabled} onChange={event=>update({assistantFastExecutionEnabled:event.target.checked})}/></label>
  <h4>{t('stillStartup')}</h4>
  <label className="settings-row general-settings-toggle"><span>{t('launchAtSignIn')}<small>{startup.supported?t('launchAtSignInDescription'):t('windowsAppOnly')}</small></span><input aria-label={t('launchAtSignIn')} type="checkbox" checked={startup.enabled} disabled={!startup.supported||startupLoading} onChange={event=>setStartupEnabled(event.target.checked)}/></label>
  <h4>{t('workspacePerformance')}</h4>
  <label className="settings-row">
   <span>{t('sidebarAutoCollapse')}<small>{t('sidebarAutoCollapseDescription')}</small></span>
   <input type="checkbox" checked={sidebarAutoCollapse} onChange={event=>setSidebarAutoCollapse(event.target.checked)}/>
  </label>
  <label className="settings-row"><span>{t('widgetMotionRate')}<small>{t('widgetMotionRateDescription')}</small></span><select aria-label={t('widgetMotionRate')} value={canvasFrameRate} onChange={event=>update({canvasFrameRate:event.target.value==='30'?30:event.target.value==='60'?60:'display'})}><option value="30">30 FPS · {t('reducedLoad')}</option><option value="60">60 FPS · {t('balanced')}</option><option value="display">{t('displayRefresh')} · {t('smoothest')}</option></select></label>
 <h4>{t('keyboardShortcuts')}</h4>
  <button className="shortcut-settings-link" onClick={openShortcuts}><span>{t('customizeShortcuts')}</span><kbd>{shortcutLabel(shortcuts.up)} / {shortcutLabel(shortcuts.down)}</kbd><span aria-hidden="true">→</span></button>
  <label className="settings-row"><span>{t('whenStillCloses')}</span><select aria-label={t('whenStillCloses')} value={appShutdownBehavior} onChange={event=>update({appShutdownBehavior:event.target.value as AppShutdownBehavior})}>
   <option value="minimize">{t('minimizeAttachedApps')}</option>
   <option value="close">{t('closeAttachedApps')}</option>
   <option value="leaveOpen">{t('leaveAttachedAppsOpen')}</option>
  </select></label>
  <p className="notice">{t('normalCloseRequest')}</p>
  <label className="settings-row"><span>{t('whenAppsWidgetCloses')}<small>{t('whenAppsWidgetClosesDescription')}</small></span><select aria-label={t('whenAppsWidgetCloses')} value={closeAppOnWidgetClose?'close':'leaveOpen'} onChange={event=>update({closeAppOnWidgetClose:event.target.value==='close'})}><option value="close">{t('closeAppToo')}</option><option value="leaveOpen">{t('leaveAttachedAppsOpen')}</option></select></label>
  <p className="notice">{t('normalCloseRequest')}</p>
  <h3>{t('widgetRelaunch')}</h3>
  <WidgetRelaunchScope mode={widgetRelaunchMode} colors={widgetRelaunchColors} setMode={mode=>update({widgetRelaunchMode:mode})} setColor={setRelaunchColor} applyModeToAll={applyRelaunchModeToAll}/>
  <p className="notice">{t('nextStartupSettings')}</p>
 </section>;
}
