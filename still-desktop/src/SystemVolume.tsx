import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {invoke,isTauri} from '@tauri-apps/api/core';
import {Icon} from './Icon.tsx';
import {useLocale} from './localization.tsx';
import './systemVolume.css';

type VolumeState={percent:number;muted:boolean};

export default function SystemVolume(){
  const zh=useLocale()==='zh-CN';
  const native=isTauri();
  const [state,setState]=useState<VolumeState|null>(null);
  const [draft,setDraft]=useState<number|null>(null);
  const [error,setError]=useState(false);
  const [writeBusy,setWriteBusy]=useState(false);
  const pending=useRef(0);
  const writes=useRef(Promise.resolve());
  const wanted=useRef<number|null>(null);
  const alive=useRef(true);

  useEffect(()=>{
    alive.current=true;
    if(!native)return;
    const refresh=async()=>{
      if(pending.current||wanted.current!==null||document.hidden)return;
      const baseline=writes.current;
      try{
        const current=await invoke<VolumeState>('system_volume');
        if(alive.current&&baseline===writes.current&&wanted.current===null){setState(current);setError(false)}
      }catch{
        if(alive.current&&baseline===writes.current)setError(true);
      }
    };
    void refresh();
    const timer=window.setInterval(()=>void refresh(),3000);
    window.addEventListener('focus',refresh);
    return()=>{alive.current=false;window.clearInterval(timer);window.removeEventListener('focus',refresh)};
  },[native]);

  function apply(patch:Partial<VolumeState>){
    pending.current++;
    setWriteBusy(true);
    writes.current=writes.current.then(async()=>{
      try{
        const current=await invoke<VolumeState>('system_volume',patch);
        if(alive.current){setState(current);setError(false)}
      }catch{
        if(alive.current)setError(true);
      }finally{
        pending.current--;
        if(alive.current&&!pending.current){
          setWriteBusy(false);
          if(wanted.current===null)setDraft(null);
        }
      }
    });
  }

  function commitVolume(){
    if(wanted.current===null)return;
    const percent=wanted.current;
    wanted.current=null;
    apply({percent});
  }

  if(!native)return null;
  const muteLabel=state?.muted?(zh?'取消静音':'Unmute'):(zh?'静音':'Mute');
  const volumeLabel=zh?'系统音量':'System volume';
  const volume=draft??state?.percent??0;
  return <div className="system-volume" role="group" aria-label={volumeLabel}>
    <button className="system-volume-mute" type="button" disabled={!state||writeBusy} aria-label={muteLabel} title={muteLabel}
      aria-pressed={state?.muted??false} onClick={()=>state&&apply({muted:!state.muted})}>
      <Icon name={state?.muted?'speakerMuted':'speaker'}/>
    </button>
    <input className="system-volume-slider" type="range" min={0} max={100} step={1} value={volume} disabled={!state}
      style={{'--system-volume-level':`${volume}%`} as CSSProperties}
      aria-label={volumeLabel} aria-valuetext={`${volume}%`}
      onChange={event=>{wanted.current=event.currentTarget.valueAsNumber;setDraft(wanted.current)}}
      onBlur={commitVolume} onPointerUp={commitVolume} onPointerCancel={commitVolume} onKeyUp={commitVolume}/>
    {error&&<span role="status" title={zh?'无法读取或调整 Windows 音量':'Could not read or change Windows volume'}>!</span>}
  </div>;
}
