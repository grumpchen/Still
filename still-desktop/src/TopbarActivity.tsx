import {useEffect,useState} from 'react';
import {resolveLocalClassStart} from './domain/courseEnvironments.ts';
import type {WidgetInstance,WorkspaceState} from './domain/workspaces.ts';
import {useLocale} from './localization.tsx';
import './topbarActivity.css';

type Props={
  workspaces:WorkspaceState['workspaces'];
  saveStatus:string;
  openWorkspace:(id:string)=>void;
  updateWidget:(id:string,patch:Partial<WidgetInstance>)=>void;
  inspectSave:(message:string)=>void;
};

export default function TopbarActivity({workspaces,saveStatus,openWorkspace,updateWidget,inspectSave}:Props){
  const zh=useLocale()==='zh-CN';
  const [now,setNow]=useState(Date.now);
  const [pausedId,setPausedId]=useState<string|null>(null);
  const [timerOpen,setTimerOpen]=useState(false);
  const widgets=workspaces.flatMap(workspace=>workspace.widgets
    .filter(widget=>widget.type==='focus'||widget.clockPluginEnabled)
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
      <button type="button" aria-expanded={timerOpen} aria-label={(zh?'计时器 ':'Timer ')+countdown}
        onClick={()=>setTimerOpen(value=>!value)}>{countdown}{!timer.widget.end?' ⏸':''}</button>
      {timerOpen&&<div className="topbar-timer-options" onKeyDown={event=>{if(event.key==='Escape')setTimerOpen(false)}}>
        <button type="button" onClick={toggleTimer}>{timer.widget.end?(zh?'暂停':'Pause'):(zh?'继续':'Resume')}</button>
        <button type="button" onClick={()=>{setTimerOpen(false);openWorkspace(timer.workspace.id)}}>{zh?'打开工作区':'Open workspace'}</button>
      </div>}
    </div>}
    {upcoming&&<button type="button" className="topbar-next-class" title={upcoming.title}
      onClick={()=>openWorkspace(upcoming.id)}>
      {upcoming.title} · {zh?`${Math.ceil((upcoming.at-now)/60_000)} 分钟后`:`in ${Math.ceil((upcoming.at-now)/60_000)} min`}
    </button>}
    {saving&&<span role="status">{zh?'保存中…':'Saving…'}</span>}
    {saveFailed&&<button type="button" onClick={()=>inspectSave(saveStatus)}>{zh?'保存失败':'Couldn’t save'}</button>}
  </div>;
}
