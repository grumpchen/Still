import type {WorkspaceState} from './domain/workspaces.ts';
import {useLocale} from './localization.tsx';

export default function AppearanceSettings({state,update}:{state:WorkspaceState;update:(patch:Partial<WorkspaceState>)=>void}){
 const locale=useLocale(),cn=locale==='zh-CN';
 const background=state.background==='transparent'?'transparent':state.glass.backgroundEffect==='light-wallpaper'?'light':'dark';
 return <>
  <p className="notice">{cn?'背景':'Background'}</p>
  <div className="material-options" role="group" aria-label={cn?'背景':'Background'}>
   {(['dark','light','transparent'] as const).map(option=><button type="button" key={option} className={'material-option '+(background===option?'selected':'')} aria-pressed={background===option} onClick={()=>update(option==='transparent'?{background:'transparent'}:{background:'solid',glass:{...state.glass,backgroundEffect:option==='light'?'light-wallpaper':'wave-wallpaper'}})}><span className="material-name">{cn?({dark:'黑色壁纸',light:'亮色壁纸',transparent:'透明'}[option]):({dark:'Dark wallpaper',light:'Light wallpaper',transparent:'Transparent'}[option])}<span className="material-check" aria-hidden="true">{background===option?'✓':''}</span></span></button>)}
  </div>
  <p className="notice">{cn?'组件材质':'Widget material'}</p>
  <div className="material-options" role="group" aria-label={cn?'组件材质':'Widget material'}>
   {(['minimal','liquid-glass'] as const).map(material=><button type="button" key={material} className={'material-option '+(state.appearance===material?'selected':'')} aria-pressed={state.appearance===material} onClick={()=>update({appearance:material})}><span className={'material-sample sample-'+material} aria-hidden="true"><i/><i/><i/></span><span className="material-name">{material==='minimal'?(cn?'实色':'Solid'):(cn?'透明':'Transparent')}<span className="material-check" aria-hidden="true">{state.appearance===material?'✓':''}</span></span></button>)}
  </div>
 </>;
}
