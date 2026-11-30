import {useEffect,useId,useRef,useState,type KeyboardEvent} from 'react';
import {Icon} from './Icon.tsx';
import {useLocale} from './localization.tsx';
import type {StudyModeProfile} from './domain/studyModes.ts';

type Props={
 modes:StudyModeProfile[];
 activeMode:StudyModeProfile;
 select:(id:string)=>void;
 edit:()=>void;
 onOpenChange:(open:boolean)=>void;
};

export default function StudyModeMenu({modes,activeMode,select,edit,onOpenChange}:Props){
 const zh=useLocale()==='zh-CN';
 const label=zh?'AI 模式':'AI mode';
 const id=useId();
 const trigger=useRef<HTMLButtonElement>(null);
 const menu=useRef<HTMLDivElement>(null);
 const [open,setOpen]=useState(false);

 function positionMenu(){
  if(!trigger.current||!menu.current)return;
  const bounds=trigger.current.getBoundingClientRect();
  const width=Math.min(224,window.innerWidth-24);
  const left=Math.min(Math.max(12,bounds.left),window.innerWidth-width-12);
  menu.current.style.left=left+'px';
  menu.current.style.top=bounds.bottom+6+'px';
  menu.current.style.maxHeight=Math.min(320,Math.max(0,window.innerHeight-bounds.bottom-18))+'px';
 }

 useEffect(()=>{
  if(!open)return;
  window.addEventListener('resize',positionMenu);
  return()=>window.removeEventListener('resize',positionMenu);
 },[open]);

 function closeMenu(){
  menu.current?.hidePopover();
  trigger.current?.focus();
 }

 function handleMenuKey(event:KeyboardEvent<HTMLDivElement>){
  if(event.key==='Escape'||event.key==='Tab'){
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation()}
   closeMenu();
   return;
  }
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
  const items=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
  if(!items.length)return;
  event.preventDefault();
  const current=items.indexOf(document.activeElement as HTMLButtonElement);
  const index=event.key==='Home'?0:event.key==='End'?items.length-1
   :(current+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;
  items[index].focus();
 }

 return <div className="study-mode-compact">
  <span aria-hidden="true">{zh?'模式':'Mode'}</span>
  <button type="button" ref={trigger} className="study-mode-trigger" popoverTarget={id}
   aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id}
   onKeyDown={event=>{
    if(event.key==='ArrowDown'&&!open){event.preventDefault();menu.current?.showPopover({source:event.currentTarget})}
   }}>
   <span title={activeMode.name}>{activeMode.name}</span><Icon name="chevronDown"/>
  </button>
  <div id={id} ref={menu} className="study-mode-menu" popover="auto" role="menu" aria-label={label}
   onBeforeToggle={event=>{if(event.newState==='open')positionMenu()}}
   onToggle={event=>{
    const opened=event.newState==='open';
    setOpen(opened);
    onOpenChange(opened);
    if(opened)event.currentTarget.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({preventScroll:true});
   }}
   onKeyDown={handleMenuKey}>
   {modes.map(mode=><button key={mode.id} type="button" role="menuitemradio" tabIndex={-1}
    aria-checked={mode.id===activeMode.id} onClick={()=>{closeMenu();if(mode.id!==activeMode.id)select(mode.id)}}>
    <span>{mode.name}</span>
    <span className="study-mode-menu-check" aria-hidden="true">{mode.id===activeMode.id?'✓':''}</span>
   </button>)}
  </div>
  <button type="button" className="study-mode-edit" title={zh?'编辑模式':'Edit modes'}
   aria-label={zh?'编辑模式':'Edit modes'} onClick={edit}><Icon name="edit"/></button>
 </div>;
}
