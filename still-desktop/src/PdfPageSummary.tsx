import {useEffect,useRef,useState,type RefObject} from 'react';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {readAssistantModelPreference} from './domain/assistantPreference.ts';
import {useLocale} from './localization.tsx';
import {geminiAssistant} from './platform/assistant.ts';
import {visiblePdfPage} from './platform/currentFilesView.ts';

const PAGE_CHECK_INTERVAL_MS=5000;

export default function PdfPageSummary({documentProxy,viewer,widgetId,workspaceActive,stop}:{
  documentProxy:PDFDocumentProxy|null;
  viewer:RefObject<HTMLDivElement|null>;
  widgetId:string;
  workspaceActive:boolean;
  stop:()=>void;
}){
  const zh=useLocale()==='zh-CN';
  const workspaceVisible=useRef(workspaceActive);
  workspaceVisible.current=workspaceActive;
  const [model]=useState(readAssistantModelPreference);
  const [summary,setSummary]=useState<{page:number;text:string}|null>(null);
  const [checkingPage,setCheckingPage]=useState<number>();
  useEffect(()=>{
    if(!documentProxy)return;
    const pdf=documentProxy;
    let active=true,inFlight=false;
    const results=new Map<number,string>();
    function currentPage(){
      const root=viewer.current;
      if(!active||!workspaceVisible.current||document.hidden||!root||root.closest('[hidden]'))return;
      const bounds=root.getBoundingClientRect();
      const viewport=root.closest('.canvas-viewport')?.getBoundingClientRect();
      if(viewport&&(bounds.bottom<=viewport.top||bounds.top>=viewport.bottom||
        bounds.right<=viewport.left||bounds.left>=viewport.right))return;
      return visiblePdfPage(root);
    }
    async function check(){
      const current=currentPage();
      if(current===undefined||inFlight)return;
      const pageNumber=current;
      const cached=results.get(pageNumber);
      if(cached!==undefined){
        setSummary(current=>current?.page===pageNumber?current:{page:pageNumber,text:cached});
        return;
      }
      inFlight=true;
      setCheckingPage(pageNumber);
      function finish(text:string){
        results.set(pageNumber,text);
        if(currentPage()===pageNumber)setSummary({page:pageNumber,text});
      }
      try{
        if(model.provider==='chatgpt')throw new Error(zh?'自动摘要需要已连接的 API 模型。':'Automatic summaries require a connected API model.');
        const page=await pdf.getPage(pageNumber);
        const content=await page.getTextContent();
        if(currentPage()!==pageNumber)return;
        const text=content.items.map(item=>'str' in item?item.str:'').join(' ').trim().slice(0,12_000);
        if(!text){
          finish(zh?'此页没有可读取的文字。':'This page has no readable text.');
          return;
        }
        const response=await geminiAssistant.send({
          ...model,
          session_id:`pdf-follow-${widgetId}`,
          messages:[{role:'user',text:zh?'请简要概括当前 PDF 页面的主要内容。只返回摘要。':'Summarize the main points of the current PDF page briefly. Return only the summary.'}],
          context:JSON.stringify({page:pageNumber,pageText:text}),
        });
        if(response.actions.length||response.layout.length||response.workbenchActions?.length||response.fileProposals?.length||response.calendarProposals?.length||response.libraryProposal||!response.reply.trim()){
          throw new Error(zh?'没有收到可用的摘要。':'The provider did not return a usable summary.');
        }
        finish(response.reply.trim());
      }catch(reason){
        const detail=reason instanceof Error?reason.message:String(reason);
        finish(`${zh?'无法生成摘要':'Could not summarize this page'}. ${detail}`);
      }finally{
        inFlight=false;
        if(active)setCheckingPage(undefined);
      }
    }
    void check();
    const interval=window.setInterval(()=>void check(),PAGE_CHECK_INTERVAL_MS);
    return()=>{active=false;window.clearInterval(interval);setCheckingPage(undefined)};
  },[documentProxy,viewer,widgetId,model,zh]);

  return <section className="pdf-page-summary" aria-label={zh?'PDF 自动摘要':'Automatic PDF summaries'}>
    <div><strong>{zh?'自动摘要':'Automatic summaries'}</strong><button type="button" onClick={stop}>{zh?'停止':'Stop'}</button></div>
    <p role="status">{checkingPage!==undefined
      ?(zh?`正在概括第 ${checkingPage} 页…`:`Summarizing page ${checkingPage}…`)
      :summary?(zh?`第 ${summary.page} 页 · ${summary.text}`:`Page ${summary.page} · ${summary.text}`)
      :(zh?'等待 PDF 页面…':'Waiting for a PDF page…')}</p>
  </section>;
}
