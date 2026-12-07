import {useEffect,useId,useRef,useState} from 'react';
import {resolveLocalClassStart} from './domain/courseEnvironments.ts';
import type {WidgetInstance,WorkspaceState} from './domain/workspaces.ts';
import {useLocale} from './localization.tsx';
import './topbarActivity.css';

type Props={
  workspaces:WorkspaceState['workspaces'];
  clockPluginEnabled:boolean;
  saveStatus:string;
  openWorkspace:(id:string)=>void;
  updateWidget:(id:string,patch:Partial<WidgetInstance>)=>void;
  openTimer:(workspaceId:string,widgetId:string)=>void;
  inspectSave:(message:string)=>void;
};

export default function TopbarActivity({workspaces,clockPluginEnabled,saveStatus,openWorkspace,updateWidget,openTimer,inspectSave}:Props){
  const zh=useLocale()==='zh-CN';
  const [now,setNow]=useState(Date.now);
  const [pausedId,setPausedId]=useState<string|null>(null);
  const timerPopover=useRef<HTMLDivElement>(null);
  const timerPopupId=useId();
  const widgets=workspaces.flatMap(workspace=>workspace.widgets
    .filter(widget=>widget.type==='focus'||(clockPluginEnabled&&widget.clockPluginEnabled))
    .map(widget=>({workspace,widget})));
  const running=widgets.filter(({widget})=>(widget.end??0)>now)
    .sort((a,b)=>a.widget.end!-b.widget.end!);
  const paused=widgets.find(({widget})=>widget.id===pausedId&&!widget.end&&widget.remaining>0);
  const timer=paused??running[0];
  const runningTimer=running.length>0;

  useEffect(()=>{
    const refresh=()=>setNow(Date.now());
    refresh();
    const id=window.setInterval(refresh,runningTimer?1000:15000);
    window.addEventListener('focus',refresh);
    return()=>{window.clearInterval(id);window.removeEventListener('focus',refresh)};
  },[runningTimer]);

  const linkedIds=new Set(workspaces.map(item=>item.id));
  const upcoming=workspaces.flatMap(workspace=>workspace.widgets.flatMap(widget=>{
    if(widget.type!=='timetable')return [];
    return widget.schedule.flatMap(entry=>{
      if(!entry.workspaceId||!linkedIds.has(entry.workspaceId))return [];
      const day=new Date(now);
      for(let offset=0;offset<2;offset++){
        if(offset)day.setDate(day.getDate()+1);
        if((day.getDay()+6)%7!==entry.day)continue;
        const at=resolveLocalClassStart(day,entry.time)?.getTime();
        if(at!==undefined&&at>=now&&at-now<=15*60_000)return [{at,id:entry.workspaceId,title:entry.title}];
      }
      return [];
    });
  })).sort((a,b)=>a.at-b.at)[0];
  const remaining=timer?.widget.end?Math.max(0,Math.ceil((timer.widget.end-now)/1000)):timer?.widget.remaining??0;
  const countdown=`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`;
  const saveFailed=/could not/i.test(saveStatus);
  const saving=saveStatus==='Saving…';

  function toggleTimer(){
    if(!timer)return;
    const {widget}=timer;
    if(widget.type==='focus'&&widget.end&&widget.alarmEnd===widget.end){
      updateWidget(widget.id,{end:null,alarmEnd:null});
      return;
    }
    if(widget.end){
      const seconds=Math.ceil((widget.end-Date.now())/1000);
      if(seconds<=0)return;
      setPausedId(widget.id);
      updateWidget(widget.id,{remaining:seconds,end:null});
    }else{
      setPausedId(null);
      updateWidget(widget.id,{end:Date.now()+widget.remaining*1000});
    }
  }

  return <div className="topbar-activity">
    {timer&&<div className="topbar-timer">
      <button type="button" popoverTarget={timerPopupId} aria-label={(zh?'计时器 ':'Timer ')+countdown}>{countdown}{!timer.widget.end?' ⏸':''}</button>
      <div id={timerPopupId} ref={timerPopover} popover="auto" className="topbar-timer-options">
        <button type="button" onClick={toggleTimer}>{timer.widget.end&&timer.widget.alarmEnd===timer.widget.end?(zh?'取消闹钟':'Cancel alarm'):timer.widget.end?(zh?'暂停':'Pause'):(zh?'继续':'Resume')}</button>
        <button type="button" onClick={()=>{timerPopover.current?.hidePopover();openTimer(timer.workspace.id,timer.widget.id)}}>{zh?'打开计时器':'Open timer'}</button>
      </div>
    </div>}
    {upcoming&&<button type="button" className="topbar-next-class" title={upcoming.title}
      onClick={()=>openWorkspace(upcoming.id)}>
      {upcoming.title} · {zh?`${Math.ceil((upcoming.at-now)/60_000)} 分钟后`:`in ${Math.ceil((upcoming.at-now)/60_000)} min`}
    </button>}
    {saving&&<span role="status">{zh?'保存中…':'Saving…'}</span>}
    {saveFailed&&<button type="button" onClick={()=>inspectSave(saveStatus)}>{zh?'保存失败':'Couldn’t save'}</button>}
  </div>;
}

export function TopbarAiButton({activity,open,toggle}:{activity?:{busy:boolean;repeating:boolean;watching:boolean}|null;open:boolean;toggle:()=>void}){
  const zh=useLocale()==='zh-CN';
  const state=activity?.busy?(zh?'处理中':'Working'):activity?.repeating?(zh?'重复执行中':'Repeating'):activity?.watching?(zh?'等待触发':'Watching'):null;
  const label=state?`formā AI · ${state}`:'formā AI';
  return <button type="button" className="topbar-ai-button" aria-label={label}
    title={label} aria-controls="ai-sidebar" aria-expanded={open} onClick={toggle}>
    AI{state&&<span className="topbar-ai-dot" aria-hidden="true"/>}
  </button>;
}
