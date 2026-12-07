import type {DragEvent} from 'react';
import {Icon} from './Icon.tsx';

export interface WorkspaceTabItem {
 id:string;
 name:string;
 closeLabel:string;
 timerFinished?:boolean;
}
interface Props {
 items:WorkspaceTabItem[];
 activeId:string;
 label:string;
 addLabel:string;
 onSelect:(id:string)=>void;
 onAdd:()=>void;
 onClose:(id:string)=>void;
 onMove:(sourceId:string,targetId:string)=>void;
}

export default function WorkspaceTabs({items,activeId,label,addLabel,onSelect,onAdd,onClose,onMove}:Props){
 function startDrag(event:DragEvent<HTMLDivElement>,id:string){
  event.dataTransfer.effectAllowed='move';
  event.dataTransfer.setData('text/plain',id);
 }
 function drop(event:DragEvent<HTMLDivElement>,targetId:string){
  event.preventDefault();
  const sourceId=event.dataTransfer.getData('text/plain');
  if(sourceId&&sourceId!==targetId)onMove(sourceId,targetId);
 }
 return <div className="workspace-tabs" role="tablist" aria-label={label}>
  <div className="workspace-tab-track">
   {items.map(item=>{
    const active=item.id===activeId;
    return <div key={item.id} data-workspace-id={item.id} draggable className={'workspace-tab'+(active?' active':'')+(item.timerFinished?' timer-finished':'')} onDragStart={event=>startDrag(event,item.id)} onDragOver={event=>event.preventDefault()} onDrop={event=>drop(event,item.id)}>
     <button type="button" role="tab" aria-selected={active} className="workspace-tab-main" title={item.name} onClick={()=>onSelect(item.id)} onAuxClick={event=>{if(event.button===1){event.preventDefault();onClose(item.id)}}}>
      <span className="workspace-tab-label">{item.name}</span>
      {item.timerFinished&&<span className="workspace-tab-timer" aria-label="Timer finished"/>}
     </button>
     <button type="button" className="workspace-tab-close" aria-label={item.closeLabel} title={item.closeLabel} onClick={event=>{event.stopPropagation();onClose(item.id)}}>×</button>
    </div>;
   })}
  </div>
  <button type="button" className="workspace-tab-add" aria-label={addLabel} title={addLabel} onClick={onAdd}><Icon name="add"/></button>
 </div>;
}
