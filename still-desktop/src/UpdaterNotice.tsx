import { isTauri } from '@tauri-apps/api/core';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { useEffect, useState } from 'react';

export default function UpdaterNotice(){
  const [update,setUpdate]=useState<Update|null>(null);
  const [installing,setInstalling]=useState(false);
  const [error,setError]=useState('');

  useEffect(()=>{
    if(!isTauri())return;
    let cancelled=false;
    const timer=window.setTimeout(()=>{
      void check().then(found=>{if(!cancelled&&found)setUpdate(found)}).catch(()=>{});
    },5000);
    return()=>{cancelled=true;window.clearTimeout(timer)};
  },[]);

  if(!update)return null;
  const install=async()=>{
    setInstalling(true);setError('');
    try{await update.downloadAndInstall();}
    catch(e){setError(e instanceof Error?e.message:'The update could not be installed. Please try again later.');setInstalling(false)}
  };
  return <section role="status" aria-live="polite" style={{position:'fixed',right:24,bottom:24,zIndex:10000,width:'min(390px,calc(100vw - 32px))',padding:'18px 20px',borderRadius:18,background:'rgba(245,249,246,.97)',color:'#203129',boxShadow:'0 16px 48px rgba(0,0,0,.24)',border:'1px solid rgba(255,255,255,.8)',backdropFilter:'blur(18px)',fontFamily:'inherit'}}>
    <strong style={{display:'block',fontSize:16}}>formā update available</strong>
    <p style={{margin:'8px 0 14px',fontSize:13,lineHeight:1.5}}>Version {update.version} is ready to install.{update.body?' '+update.body:''}</p>
    {error&&<p role="alert" style={{margin:'0 0 12px',fontSize:12,color:'#a32626'}}>{error}</p>}
    <div style={{display:'flex',justifyContent:'flex-end',gap:8}}>
      <button type="button" disabled={installing} onClick={()=>setUpdate(null)} style={{border:0,borderRadius:10,padding:'9px 14px',background:'transparent',color:'inherit',font:'inherit',cursor:'pointer'}}>Later</button>
      <button type="button" disabled={installing} onClick={()=>void install()} style={{border:0,borderRadius:10,padding:'9px 14px',background:'#2164ee',color:'#fff',font:'inherit',fontWeight:600,cursor:installing?'wait':'pointer'}}>{installing?'Installing…':'Install update'}</button>
    </div>
  </section>;
}
