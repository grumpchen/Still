import {useEffect,useRef,useState} from 'react';
import type {Locale} from './localization.tsx';
import {systemMedia,type NowPlayingInfo} from './platform/systemMedia.ts';
import {Icon} from './Icon.tsx';

interface Props {locale:Locale;notify:(message:string)=>void}
type MediaAction='playPause'|'previous'|'next'|null;

export default function NowPlayingPill({locale,notify}:Props){
 const [current,setCurrent]=useState<NowPlayingInfo|null>(null);
 const [loaded,setLoaded]=useState(false);
 const [error,setError]=useState(false);
 const [busy,setBusy]=useState<MediaAction>(null);
 const refreshRef=useRef<()=>Promise<void>>(async()=>{});
 const chinese=locale==='zh-CN';

 useEffect(()=>{
  if(!systemMedia.available)return;
  let active=true,pending=false;
  const refresh=async()=>{
   if(pending)return;
   pending=true;
   try{const snapshot=await systemMedia.current();if(active){setCurrent(snapshot);setError(false)}}
   catch{if(active)setError(true)}
   finally{pending=false;if(active)setLoaded(true)}
  };
  refreshRef.current=refresh;
  void refresh();
  const timer=window.setInterval(()=>void refresh(),3500);
  return()=>{active=false;window.clearInterval(timer);refreshRef.current=async()=>{}};
 },[]);

 async function perform(action:Exclude<MediaAction,null>){
  if(busy)return;
  const allowed=action==='next'?current?.canSkipNext:action==='previous'?current?.canSkipPrevious:current?.canPlayPause;
  if(!allowed)return;
  setBusy(action);
  try{
   const changed=action==='next'?await systemMedia.next():action==='previous'?await systemMedia.previous():await systemMedia.toggle();
   if(!changed){notify(chinese?'当前播放器暂不支持此操作。':'The current player does not support this action.');return}
   window.setTimeout(()=>void refreshRef.current(),250);
  }catch(reason){notify(reason instanceof Error?reason.message:String(reason))}
  finally{setBusy(null)}
 }

 const title=current?.title||(error?(chinese?'媒体信息不可用':'Media information unavailable'):loaded?(chinese?'未播放':'Not playing'):(chinese?'正在检测':'Checking media'));
 const artist=current?.artist||(current?(chinese?'未知艺人':'Unknown artist'):'');
 const playPauseLabel=current?.isPlaying?(chinese?'暂停':'Pause'):(chinese?'播放':'Play');
 return <div className="now-playing-pill" role="group" aria-label={chinese?'正在播放':'Now playing'} title={current?`${current.title}${current.artist?` — ${current.artist}`:''}`:title}>
  <span className={'now-playing-artwork'+(!current?.artwork?' is-empty':'')} aria-hidden="true">{current?.artwork?<img src={current.artwork} alt=""/>:<span className={'now-playing-bars'+(current?.isPlaying?' is-playing':'')}><i/><i/><i/></span>}</span>
  <span className="now-playing-copy"><strong className="now-playing-title">{title}</strong><small className="now-playing-artist">{artist||(chinese?'正在播放':'Now playing')}</small></span>
  <button type="button" className="now-playing-control" aria-label={chinese?'上一首':'Previous track'} title={chinese?'上一首':'Previous track'} disabled={!current?.canSkipPrevious||busy!==null} onClick={()=>void perform('previous')}><Icon name="skipPrevious"/></button>
  <button type="button" className="now-playing-control" aria-label={playPauseLabel} title={playPauseLabel} disabled={!current?.canPlayPause||busy!==null} onClick={()=>void perform('playPause')}><Icon name={current?.isPlaying?'pause':'play'}/></button>
  <button type="button" className="now-playing-control" aria-label={chinese?'下一首':'Next track'} title={chinese?'下一首':'Next track'} disabled={!current?.canSkipNext||busy!==null} onClick={()=>void perform('next')}><Icon name="skipNext"/></button>
 </div>;
}
