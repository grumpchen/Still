import {localFiles, type FileEntry} from './files.ts';

type FilesView = {widgetId:string; folder:string};

export async function readAssistantFiles(input:unknown, getView:()=>FilesView|undefined) {
  try {
    const args=input as {operation:string;path:string;query:string;recursive:boolean};
    if(!args || !['list','search','read'].includes(args.operation) || typeof args.path!=='string' || typeof args.query!=='string' || typeof args.recursive!=='boolean') throw new Error('Invalid file request.');
    const view=getView();
    if(!view) throw new Error('Open a connected Files widget to access its current folder.');
    const parts=args.path.replace(/\\/g,'/').split('/').filter(Boolean);
    if(args.path.startsWith('/') || parts.some(part=>part==='..'||part==='.'||part.includes(':'))) throw new Error('Choose a path inside the current folder.');
    const path=[view.folder,...parts].filter(Boolean).join('/');
    const ensureView=()=>{const current=getView();if(!current||current.widgetId!==view.widgetId||current.folder!==view.folder)throw new Error('The current Files folder changed. Inspect it again.');};
    if(args.operation==='read') {
      if(!parts.length) throw new Error('Choose a file to read.');
      let result:unknown;
      if(/\.pdf$/i.test(path)) {
        const pdf=await localFiles.extractPdfText(view.widgetId,path);
        result={path,text:pdf.text.slice(0,4000),truncated:pdf.truncated||pdf.text.length>4000,pagesRead:pdf.pagesRead,totalPages:pdf.totalPages};
      } else {
        if(!/\.(txt|md|markdown|csv|tsv|json|xml|html|log|yaml|yml)$/i.test(path))throw new Error('This file type cannot be read as text.');
        const blob=await localFiles.preview(view.widgetId,path);
        result={path,text:await blob.slice(0,4000).text(),truncated:blob.size>4000};
      }
      ensureView();
      return {status:'succeeded' as const,mutation:'none' as const,result};
    }
    if(args.operation==='search'&&!args.query.trim())throw new Error('Provide a filename or search term.');
    const pending=[path], entries:FileEntry[]=[];
    let partial=false,visited=0;
    while(pending.length && visited<30 && entries.length<100){
      const location=pending.shift()!;
      const listing=await localFiles.list(view.widgetId,location);
      ensureView();
      visited++;
      partial ||= listing.truncated;
      for(const entry of listing.entries){
        if(entry.blocked)continue;
        if(args.operation==='list'||entry.name.toLocaleLowerCase().includes(args.query.toLocaleLowerCase())) entries.push(entry);
        if(args.operation==='search'&&args.recursive&&entry.directory)pending.push(entry.path);
      }
    }
    partial ||= pending.length>0||entries.length>100;
    const prefix=view.folder?view.folder+'/':'';
    const output=entries.slice(0,100).map(({name,path,directory,size})=>({name,path:path.startsWith(prefix)?path.slice(prefix.length):path,rootPath:path,directory,size}));
    while(JSON.stringify(output).length>20000){output.pop();partial=true;}
    return {status:'succeeded' as const,mutation:'none' as const,result:{widgetId:view.widgetId,folder:args.path,entries:output,partial}};
  } catch(error) {
    return {status:'failed' as const,mutation:'none' as const,error:error instanceof Error?error.message:'Files access failed.'};
  }
}
