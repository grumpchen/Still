import {useEffect,useRef,useState,type MouseEvent,type RefObject} from 'react';
import {createPortal} from 'react-dom';
import type {PDFDocumentProxy,PDFPageProxy} from 'pdfjs-dist';
import {useLocale} from './localization.tsx';
import {scanPdfNumbers} from './domain/pdfNumbers.ts';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import 'pdfjs-dist/web/pdf_viewer.css';

let pdfJsPromise:Promise<typeof import('pdfjs-dist')>|undefined;
function loadPdfJs(){return pdfJsPromise??=import('pdfjs-dist').then(pdfjs=>{pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;return pdfjs})}
const ignoreMatches=()=>{};
const operations=['+','−','×','÷'] as const;
type Operation=typeof operations[number];
type Wheel={x:number;y:number;values:number[]};


function markNumberLayer(layer:HTMLElement,root:HTMLElement,pageNumber:number,selected:ReadonlyMap<string,string>){
  const overlay=document.createElement('div');
  overlay.className='pdf-number-overlay';
  const pageRect=root.getBoundingClientRect();
  if(!pageRect.width||!pageRect.height)return;
  const sx=root.offsetWidth/pageRect.width,sy=root.offsetHeight/pageRect.height;
  const walker=document.createTreeWalker(layer,NodeFilter.SHOW_TEXT);
  let node:Node|null,index=0;
  while((node=walker.nextNode())){
    const text=node as Text;
    for(const number of scanPdfNumbers(text.data)){
      const range=document.createRange();
      range.setStart(text,number.start);
      range.setEnd(text,number.end);
      const rect=range.getBoundingClientRect();
      if(rect.width<1||rect.height<1)continue;
      const button=document.createElement('button');
      const id=`${pageNumber}:${index}:${number.start}`;
      button.type='button';
      button.className='pdf-number-target';
      button.dataset.pdfNumberId=id;
      button.dataset.pdfNumberText=number.raw;
      button.setAttribute('aria-label',number.raw);
      button.setAttribute('aria-pressed',String(selected.has(id)));
      Object.assign(button.style,{left:`${(rect.left-pageRect.left)*sx-2}px`,top:`${(rect.top-pageRect.top)*sy-2}px`,width:`${rect.width*sx+4}px`,height:`${rect.height*sy+4}px`});
      overlay.append(button);
    }
    index++;
  }
  root.append(overlay);
}

function markTextLayer(layer:HTMLElement,page:HTMLElement,terms:readonly string[]):number{
  const walker=document.createTreeWalker(layer,NodeFilter.SHOW_TEXT),nodes:Text[]=[],parts:string[]=[];
  let node:Node|null;
  while((node=walker.nextNode())){const text=node as Text;nodes.push(text);parts.push(text.data)}
  const source=parts.join(''),lower=source.toLocaleLowerCase();
  const offsets:{start:number;end:number;node:Text}[]=[];let offset=0;
  for(let index=0;index<nodes.length;index++){const end=offset+parts[index].length;offsets.push({start:offset,end,node:nodes[index]});offset=end}
  const overlay=page.querySelector<HTMLElement>('.pdf-keyword-overlay');if(!overlay)return 0;overlay.replaceChildren();
  let matched=0;
  for(const term of terms){
    const needle=term.toLocaleLowerCase();if(!needle)continue;
    let from=0,index:number;
    while((index=lower.indexOf(needle,from))!==-1){
      const last=index+needle.length,startNode=offsets.find(item=>index>=item.start&&index<item.end),endNode=offsets.find(item=>last>item.start&&last<=item.end);
      if(startNode&&endNode){
        const range=document.createRange();range.setStart(startNode.node,index-startNode.start);range.setEnd(endNode.node,last-endNode.start);
        for(const rect of Array.from(range.getClientRects())){
          if(rect.width<1||rect.height<1)continue;
          const pageRect=page.getBoundingClientRect(),mark=document.createElement('span');
          mark.className='pdf-keyword-mark';mark.style.left=`${rect.left-pageRect.left}px`;mark.style.top=`${rect.top-pageRect.top}px`;mark.style.width=`${rect.width}px`;mark.style.height=`${rect.height}px`;mark.setAttribute('aria-hidden','true');overlay.append(mark);
        }
        matched++;
      }
      from=index+Math.max(needle.length,1);
    }
  }
  return matched;
}

function PdfPage({documentProxy,pageNumber,width,terms,onMatches,scroller,numberMode,numberSelection}:{documentProxy:PDFDocumentProxy;pageNumber:number;width:number;terms:readonly string[];onMatches:(page:number,count:number)=>void;scroller:HTMLDivElement|null;numberMode:boolean;numberSelection:RefObject<ReadonlyMap<string,string>>}){
  const host=useRef<HTMLDivElement>(null),[page,setPage]=useState<PDFPageProxy|null>(null),[visible,setVisible]=useState(false);
  useEffect(()=>{let active=true;setPage(null);setVisible(false);void documentProxy.getPage(pageNumber).then(value=>{if(active)setPage(value)}).catch(()=>{if(active)onMatches(pageNumber,0)});return()=>{active=false}},[documentProxy,pageNumber,onMatches]);
  useEffect(()=>{
    const root=host.current;if(!root||!page)return;
    const base=page.getViewport({scale:1}),scale=Math.min(1.35,Math.max(.3,width/base.width)),viewport=page.getViewport({scale});root.style.width=`${viewport.width}px`;root.style.height=`${viewport.height}px`;
    if(!scroller||typeof IntersectionObserver==='undefined'){setVisible(true);return}
    const observer=new IntersectionObserver(entries=>setVisible(entries[0]?.isIntersecting??false),{root:scroller,rootMargin:'700px 0px'});observer.observe(root);return()=>observer.disconnect();
  },[page,width,scroller]);
  useEffect(()=>{
    if(!page||!visible)return;
    let cancelled=false,renderTask:{cancel:()=>void;promise:Promise<unknown>}|null=null,textLayer:{cancel:()=>void;render:()=>Promise<unknown>}|null=null;
    const root=host.current;if(!root)return;
    const base=page.getViewport({scale:1}),scale=Math.min(1.35,Math.max(.3,width/base.width)),viewport=page.getViewport({scale}),canvas=document.createElement('canvas');root.replaceChildren();
    canvas.width=Math.ceil(viewport.width*window.devicePixelRatio);canvas.height=Math.ceil(viewport.height*window.devicePixelRatio);canvas.style.width=`${viewport.width}px`;canvas.style.height=`${viewport.height}px`;root.append(canvas);
    void(async()=>{
      try{
       const context=canvas.getContext('2d');if(!context)throw new Error('Could not render the PDF page.');
       const transform=window.devicePixelRatio===1?undefined:[window.devicePixelRatio,0,0,window.devicePixelRatio,0,0];
       renderTask=page.render({canvas,canvasContext:context,viewport,transform});await renderTask.promise;if(cancelled)return;
       const layer=document.createElement('div');layer.className='pdf-text-layer textLayer';root.append(layer);const overlay=document.createElement('div');overlay.className='pdf-keyword-overlay';root.append(overlay);
       const pdfjs=await loadPdfJs();textLayer=new pdfjs.TextLayer({textContentSource:await page.getTextContent(),container:layer,viewport});await textLayer.render();if(cancelled)return;
       onMatches(pageNumber,markTextLayer(layer,root,terms));
       if(numberMode)markNumberLayer(layer,root,pageNumber,numberSelection.current);
      }catch{if(!cancelled)onMatches(pageNumber,0)}
    })();
    return()=>{cancelled=true;renderTask?.cancel();textLayer?.cancel();canvas.width=0;canvas.height=0;root.replaceChildren()};
  },[page,visible,pageNumber,width,terms,onMatches,numberMode,numberSelection]);
  return <div className="pdf-render-page" ref={host} aria-label={`PDF page ${pageNumber}`} data-pdf-page={page?pageNumber:undefined}/>;
}

export default function PdfKeywordPreview({file,terms,targetPage,onError,onPageCount,loadingLabel,pageLimitLabel,numberMode}:{file:Blob;numberMode:boolean;terms:readonly string[];targetPage?:number;onError:(error:string)=>void;onPageCount:(count:number)=>void;loadingLabel:string;pageLimitLabel:(shown:number,total:number)=>string}){
  const zh=useLocale()==='zh-CN';
  const [numbers,setNumbers]=useState(new Map<string,string>()),[numberStatus,setNumberStatus]=useState('');
  const [wheel,setWheel]=useState<Wheel|null>(null),[calculation,setCalculation]=useState<{values:number[];operation:Operation;result:number|null}|null>(null);
  function calculate(operation:Operation){
    if(!wheel)return;
    const result=wheel.values.slice(1).reduce((total,value)=>{
      if(operation==='+')return total+value;
      if(operation==='−')return total-value;
      if(operation==='×')return total*value;
      return total/value;
    },wheel.values[0]);
    setCalculation({values:wheel.values,operation,result:Number.isFinite(result)?Number(result.toPrecision(15)):null});
    setWheel(null);
  }
  useEffect(()=>{
    if(!numberMode)return;
    const handleKey=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){setWheel(null);return}
      if(event.key!=='Tab'||!event.ctrlKey||!scroller.current?.contains(document.activeElement))return;
      if(!numbers.size||event.shiftKey||event.altKey||event.metaKey||event.repeat)return;
      event.preventDefault();
      event.stopPropagation();
      const values=[...numbers.values()].map(text=>scanPdfNumbers(text)[0]?.value);
      if(values.some(value=>!Number.isFinite(value)))return;
      const rect=scroller.current.getBoundingClientRect();
      setWheel({x:rect.left+rect.width/2,y:rect.top+Math.min(rect.height/2,140),values});
    };
    window.addEventListener('keydown',handleKey,true);
    return()=>window.removeEventListener('keydown',handleKey,true);
  },[numberMode,numbers]);
  const numberSelection=useRef<ReadonlyMap<string,string>>(numbers);
  numberSelection.current=numbers;
  const scroller=useRef<HTMLDivElement>(null),documentRef=useRef<PDFDocumentProxy|null>(null),[width,setWidth]=useState(560),[documentProxy,setDocumentProxy]=useState<PDFDocumentProxy|null>(null),[error,setError]=useState('');
  const onErrorRef=useRef(onError),onPageCountRef=useRef(onPageCount);onErrorRef.current=onError;onPageCountRef.current=onPageCount;
  useEffect(()=>{
    const element=scroller.current;if(!element)return;
    const measure=()=>setWidth(Math.max(220,element.clientWidth-32));measure();
    const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    let active=true;setDocumentProxy(null);setError('');
    setNumbers(new Map());setNumberStatus('');setWheel(null);setCalculation(null);
    // The desktop CSP blocks fetches of blob URLs. Read the local file directly.
    async function load(){
      try{
        const data=new Uint8Array(await file.arrayBuffer());
        const pdfjs=await loadPdfJs();
        if(!active)return;
        const pdf=await pdfjs.getDocument({data}).promise;
        if(!active){void pdf.destroy();return}
        documentRef.current=pdf;
        setDocumentProxy(pdf);
        onPageCountRef.current(pdf.numPages);
      }catch(reason){
        if(!active)return;
        const message=reason instanceof Error?reason.message:'Could not render this PDF.';
        setError(message);
        onErrorRef.current(message);
      }
    }
    void load();
    return()=>{active=false;const current=documentRef.current;documentRef.current=null;if(current)void current.destroy()};
  },[file]);
  useEffect(()=>{if(!documentProxy||!targetPage||targetPage>documentProxy.numPages)return;const frame=requestAnimationFrame(()=>scroller.current?.querySelector(`[aria-label="PDF page ${targetPage}"]`)?.scrollIntoView({block:'start'}));return()=>cancelAnimationFrame(frame)},[documentProxy,targetPage]);
  useEffect(()=>{
    for(const button of scroller.current?.querySelectorAll<HTMLButtonElement>('[data-pdf-number-id]')??[]){
      button.setAttribute('aria-pressed',String(numbers.has(button.dataset.pdfNumberId!)));
    }
  },[numbers]);
  useEffect(()=>{if(!numberMode){setNumbers(new Map());setNumberStatus('');setWheel(null);setCalculation(null)}},[numberMode]);
  function selectNumber(event:MouseEvent<HTMLDivElement>){
    if(!numberMode||!(event.target instanceof HTMLElement))return;
    const {pdfNumberId:id,pdfNumberText:text}=event.target.dataset;
    if(!id||!text)return;
    setNumberStatus('');
    setNumbers(current=>{
      const next=event.ctrlKey||event.metaKey?new Map(current):new Map<string,string>();
      if(next.has(id))next.delete(id);
      else next.set(id,text);
      return next;
    });
  }
  async function copyNumbers(){
    try{
      await navigator.clipboard.writeText([...numbers.values()].join('\n'));
      setNumberStatus(zh?'已复制':'Copied');
    }catch{setNumberStatus(zh?'无法访问剪贴板':'Could not access the clipboard')}
  }
  return <div className={'pdf-preview-frame'+(numberMode?' detecting-numbers':'')}>
    {documentProxy&&numberMode&&<div className="pdf-number-tools">
      <span>{numbers.size?[...numbers.values()].join(' · '):zh?'Ctrl 点击多选，然后按 Ctrl+Tab。':'Ctrl-click to select numbers, then press Ctrl+Tab.'}</span>
        {numbers.size>0&&<button type="button" onClick={()=>void copyNumbers()}>{zh?'复制数字':'Copy numbers'}</button>}
        {numberStatus&&<small role="status">{numberStatus}</small>}
    </div>}
    <div className="pdf-keyword-view" ref={scroller} onClick={selectNumber}>
      {error?<p className="files-message">{error}</p>:documentProxy?Array.from({length:Math.min(documentProxy.numPages,30)},(_,index)=><PdfPage key={index+1} documentProxy={documentProxy} pageNumber={index+1} width={width} terms={terms} onMatches={ignoreMatches} scroller={scroller.current} numberMode={numberMode} numberSelection={numberSelection}/>):<p className="files-message">{loadingLabel}</p>}
      {documentProxy&&documentProxy.numPages>30&&<p className="pdf-page-limit">{pageLimitLabel(30,documentProxy.numPages)}</p>}
    </div>
    {numberMode&&calculation&&<aside className="pdf-calculation-result" aria-label={zh?'计算结果':'Calculation result'}>
      <button type="button" aria-label={zh?'关闭':'Close'} onClick={()=>setCalculation(null)}>×</button>
      <strong>{zh?'计算':'Calculation'}</strong>
      <p>{calculation.values.join(` ${calculation.operation} `)}</p>
      <output aria-live="polite">{calculation.result===null?(zh?'无法计算':'Cannot calculate'):calculation.result}</output>
    </aside>}
    {numberMode&&wheel&&createPortal(<div className="pdf-operation-wheel" style={{left:wheel.x,top:wheel.y}} role="group" aria-label={zh?'选择运算':'Choose calculation'}>
      <button className="pdf-wheel-close" type="button" aria-label={zh?'关闭':'Close'} onClick={()=>setWheel(null)}>×</button>
      {operations.map((operation,index)=><button type="button" key={operation} className={`pdf-wheel-operation pos-${index}`} onClick={()=>calculate(operation)}>{operation}</button>)}
    </div>,document.body)}
  </div>;
}
