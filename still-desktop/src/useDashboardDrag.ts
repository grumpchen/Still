import {useEffect,useRef,type PointerEvent as ReactPointerEvent} from 'react';
import {flushSync} from 'react-dom';
import type {Placement} from './domain/layout.ts';

export type DashboardDrop =
 | {kind:'reorder';id:string;targetId:string;after:boolean}
 | {kind:'place';placements:Record<string,Placement>};

function intersects(a:Placement,b:Placement){
 return a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
}

export function useDashboardDrag(enabled:boolean,placeCards:boolean,onDrop:(drop:DashboardDrop)=>void){
 const cancel=useRef<(()=>void)|null>(null);
 useEffect(()=>()=>cancel.current?.(),[enabled]);

 return function start(event:ReactPointerEvent<HTMLButtonElement>,id:string){
  if(!enabled||event.button!==0||cancel.current)return;
  const handle=event.currentTarget,card=handle.closest<HTMLElement>('[data-module-id]'),grid=card?.parentElement;
  if(!card||!grid)return;
  event.preventDefault();
  event.stopPropagation();
  const initialGrid=grid.getBoundingClientRect(),startX=event.clientX,startY=event.clientY,pointerId=event.pointerId;
  const cards=Array.from(grid.querySelectorAll<HTMLElement>(':scope > [data-module-id]'),element=>{
   const rect=element.getBoundingClientRect();
   return {id:element.dataset.moduleId!,element,box:{x:rect.left-initialGrid.left,y:rect.top-initialGrid.top,width:rect.width,height:rect.height}};
  });
  const source=cards.find(item=>item.id===id);
  if(!source)return;
  const others=cards.filter(item=>item!==source);
  let cursorX=startX,cursorY=startY,frame=0,moved=false,drop:DashboardDrop|undefined;
  let marker:HTMLElement|undefined;
  function setMarker(element?:HTMLElement,edge?:string){
   if(marker===element&&marker?.dataset.dropEdge===edge)return;
   if(marker)delete marker.dataset.dropEdge;
   marker=element;
   if(marker&&edge)marker.dataset.dropEdge=edge;
  }
  function paint(){
   frame=0;
   const viewport=grid!.getBoundingClientRect();
   // Add scroll displacement so the same point on the card stays under the pointer.
   const dx=cursorX-startX+initialGrid.left-viewport.left,dy=cursorY-startY+initialGrid.top-viewport.top;
   moved ||= Math.hypot(cursorX-startX,cursorY-startY)>3;
   if(!moved)return;
   card!.style.translate=`${dx}px ${dy}px`;
   let nextMarker:HTMLElement|undefined,edge:string|undefined;
   drop=undefined;
   const x=cursorX-viewport.left,y=cursorY-viewport.top;
   if(x>=0&&x<=viewport.width&&y>=0&&y<=viewport.height){
    const target=others.find(({box})=>x>=box.x&&x<=box.x+box.width&&y>=box.y&&y<=box.y+box.height);
    if(target&&!placeCards){
     const row=cards.some(item=>item!==target&&Math.abs(item.box.y-target.box.y)<12);
     const after=row?x>target.box.x+target.box.width/2:y>target.box.y+target.box.height/2;
     nextMarker=target.element;
     edge=row?(after?'right':'left'):(after?'bottom':'top');
     drop={kind:'reorder',id,targetId:target.id,after};
    }else{
     const original=source!.box;
     const placement={...original,x:Math.round(Math.max(0,Math.min(original.x+dx,viewport.width-original.width))),y:Math.round(Math.max(0,original.y+dy))};
     if(!others.some(item=>intersects(placement,item.box))){
      const placements=Object.fromEntries(cards.map(item=>{
       const box=item.id===id?placement:item.box;
       return [item.id,{x:Math.round(box.x),y:Math.round(box.y),width:Math.round(box.width),height:Math.round(box.height)}];
      }));
      drop={kind:'place',placements};
     }
    }
   }
   setMarker(nextMarker,edge);
   const invalid=!drop;
   if(invalid!==card!.hasAttribute('data-invalid-drop'))card!.toggleAttribute('data-invalid-drop',invalid);
  }
  function queuePaint(){if(!frame)frame=requestAnimationFrame(paint)}
  function move(next:PointerEvent){if(next.pointerId===pointerId){cursorX=next.clientX;cursorY=next.clientY;queuePaint()}}
  function stop(next:PointerEvent){
   if(next.pointerId!==pointerId)return;
   if(next.type==='pointerup'){
    cursorX=next.clientX;cursorY=next.clientY;
    if(frame)cancelAnimationFrame(frame);
    paint();
   }
   const result=next.type==='pointerup'?drop:undefined;
   // Commit the new layout before clearing the in-flight translation.
   // Both changes paint together, so the card never flashes at its old position.
   try{if(result)flushSync(()=>onDrop(result));}finally{cleanup();}
  }
  function key(next:KeyboardEvent){
   if(next.key!=='Escape')return;
   next.preventDefault();
   next.stopPropagation();
   cleanup();
  }
  function cleanup(){
   cancel.current=null;
   if(frame)cancelAnimationFrame(frame);
   setMarker();
   delete card!.dataset.dragging;
   delete card!.dataset.invalidDrop;
   delete grid!.dataset.dragging;
   card!.style.removeProperty('translate');
   window.removeEventListener('pointermove',move,true);
   window.removeEventListener('pointerup',stop,true);
   window.removeEventListener('pointercancel',stop,true);
   window.removeEventListener('scroll',queuePaint,true);
   window.removeEventListener('keydown',key,true);
   window.removeEventListener('blur',cleanup);
   handle.removeEventListener('lostpointercapture',stop);
   if(handle.hasPointerCapture?.(pointerId))handle.releasePointerCapture(pointerId);
  }

  cancel.current=cleanup;
  card.dataset.dragging='true';
  grid.dataset.dragging='true';
  try{handle.setPointerCapture(pointerId)}catch{}
  handle.addEventListener('lostpointercapture',stop);
  window.addEventListener('pointermove',move,true);
  window.addEventListener('pointerup',stop,true);
  window.addEventListener('pointercancel',stop,true);
  window.addEventListener('scroll',queuePaint,true);
  window.addEventListener('keydown',key,true);
  window.addEventListener('blur',cleanup);
 };
}
