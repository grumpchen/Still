import {useEffect,useRef,useState} from 'react';
import type {Locale} from './localization.tsx';
import {systemMedia,type NowPlayingInfo} from './platform/systemMedia.ts';
import {Icon} from './Icon.tsx';

interface Props {locale:Locale;notify:(message:string)=>void}
export default function NowPlayingPill({locale,notify}:Props){
 const [current,setCurrent]=useState<NowPlayingInfo|null>(null);
 const [loaded,setLoaded]=useState(false);
 const [error,setError]=useState(false);
 const [skipping,setSkipping]=useState(false);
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

 async function skipNext(){
  if(!current?.canSkipNext||skipping)return;
  setSkipping(true);
  try{
   const skipped=await systemMedia.next();
   if(!skipped){notify(chinese?'当前播放器暂不支持切换下一首。':'The current player cannot skip to the next track.');return}
   window.setTimeout(()=>void refreshRef.current(),350);
  }catch(reason){notify(reason instanceof Error?reason.message:String(reason))}
  finally{setSkipping(false)}
 }

 const title=current?.title||(error?(chinese?'媒体信息不可用':'Media information unavailable'):loaded?(chinese?'未播放':'Not playing'):(chinese?'正在检测':'Checking media'));
 const artist=current?.artist||(current?(chinese?'未知艺人':'Unknown artist'):'');
 return <div className="now-playing-pill" role="group" aria-label={chinese?'正在播放':'Now playing'} title={current?`${current.title}${current.artist?` — ${current.artist}`:''}`:title}>
  <span className={'now-playing-bars'+(current?.isPlaying?' is-playing':'')} aria-hidden="true"><i/><i/><i/></span>
  <span className="now-playing-copy"><strong className="now-playing-title">{title}</strong><small className="now-playing-artist">{artist||(chinese?'正在播放':'Now playing')}</small></span>
  <button type="button" className="now-playing-next" aria-label={chinese?'下一首':'Next track'} title={chinese?'下一首':'Next track'} disabled={!current?.canSkipNext||skipping} onClick={()=>void skipNext()}><Icon name="skipNext"/></button>
 </div>;
}
