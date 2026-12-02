import {filterInstalledApps,type InstalledAppChoice} from './appPicker.ts';

const aliases:ReadonlyMap<string,string>=new Map([
 ['chrome','google chrome'],['google chrome','google chrome'],['chrome browser','google chrome'],['谷歌浏览器','google chrome'],
 ['edge','microsoft edge'],['word','microsoft word'],['excel','microsoft excel'],
 ['powerpoint','microsoft powerpoint'],['vs code','visual studio code'],['vscode','visual studio code'],
]);

function normalized(name:string){
 return name.trim().normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
}

export function installedAppRequest(prompt:string){
 const text=prompt.trim().replace(/[.!?。！？]+$/u,'').trim();
 const english=text.match(/^(?:(?:please|can you|could you|would you)\s+)*(?:open|launch|start)\s+(?:the\s+)?(?:(app(?:lication)?)\s+)?(.+?)(?:\s+please)?$/iu);
 const chinese=text.match(/^(?:请\s*)?(?:帮我\s*)?(?:打开|启动)\s*(?:(应用(?:程序)?)\s*)?(.+)$/u);
 const match=english??chinese;
 if(!match)return null;
 const external=/\s+(?:externally|outside still)$/iu.test(match[2]);
 const embedded=/\s+in still$/iu.test(match[2]);
 const name=match[2].trim().replace(/\s+(?:externally|outside still|in still)$/iu,'').replace(/^["“](.+)["”]$/u,'$1');
 if(!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .+'’&()_-]{0,119}$/u.test(name)||/\.(?:lnk|bat|cmd|ps1)$/i.test(name)||/\s--?[a-z0-9]/i.test(name))return null;
 const alias=aliases.get(normalized(name));
 if(embedded&&alias!=='google chrome'&&!/^Google Chrome (?:Beta|Dev|Canary)$/i.test(name))return null;
 return {name,alias,explicit:!!match[1]||/\.exe$/i.test(name),...(external?{external:true}:{})};
}

export function assistantAppAdditionAuthorized(prompt:string,previousUserPrompt:string|undefined,name:string):boolean{
 const target=normalized(name),current=normalized(prompt).replace(/[.!?。！？]+$/u,'');
 if(!target||/\b(?:how|why|what|don.t|do not|never|instead of)\b|不要|别添加|如何|怎么/u.test(current))return false;
 const add=/^(?:(?:please|can you|could you|would you)\s+)*(?:add|attach|embed)\s+|^(?:请|帮我)?(?:添加|加入|嵌入)/iu;
 if(add.test(current)&&current.includes(target))return true;
 const previous=previousUserPrompt?normalized(previousUserPrompt).replace(/[.!?。！？]+$/u,''):'';
 return current===target&&/^(?:(?:please|can you|could you|would you)\s+)*(?:add|attach|embed) (?:one|it|an? (?:app|application|widget|app widget)|a new (?:app|widget))(?: instead)?$|^(?:请|帮我)?(?:添加|加入|嵌入)(?:一个|应用|一个应用|一个组件)$/iu.test(previous);
}

export function matchInstalledApp(apps:InstalledAppChoice[],query:NonNullable<ReturnType<typeof installedAppRequest>>){
 const name=normalized(query.name);
 const namedFiles=apps.filter(app=>app.fileName&&normalized(app.fileName)===name);
 if(namedFiles.length)return {exact:true,candidates:namedFiles};
 const exact=apps.filter(app=>normalized(app.name)===name);
 const preferred=(candidates:InstalledAppChoice[])=>{
  const plain=candidates.filter(app=>app.plainLaunch);
  return {exact:true,candidates:plain.length===1?plain:candidates};
 };
 if(exact.length)return preferred(exact);
 if(query.alias){
  const branded=apps.filter(app=>normalized(app.name)===query.alias);
  if(branded.length)return preferred(branded);
 }
 const fileStems=apps.filter(app=>app.fileName&&normalized(app.fileName.replace(/\.exe$/i,''))===name);
 if(fileStems.length)return {exact:true,candidates:fileStems};
 return {exact:false,candidates:filterInstalledApps(apps,query.name)};
}
