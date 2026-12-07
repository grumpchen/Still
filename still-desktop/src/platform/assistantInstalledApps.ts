import {installedAppRequest,matchInstalledApp} from '../domain/assistantInstalledApps.ts';
import type {InstalledAppChoice} from '../domain/appPicker.ts';
import type {DroppedResource} from './resourceDrop.ts';
import {appPanel} from './appPanel.ts';

export async function openAssistantInstalledApp(request:NonNullable<ReturnType<typeof installedAppRequest>>,zh:boolean,embedChrome?:(app:InstalledAppChoice,source:DroppedResource)=>Promise<string>,embedRequested=false){
 if(!appPanel.available)return {handled:true,message:zh?'请在 formā 的 Windows 桌面版中打开已安装的应用。':'Open installed apps from the formā desktop app on Windows.'};
 const matches=await appPanel.installedForAssistant().then(apps=>{
  if(!Array.isArray(apps))throw new Error(zh?'无法读取 Windows 应用列表。':'formā could not read the Windows app list.');
  return matchInstalledApp(apps,request);
 }).catch(reason=>{
  if(request.explicit||request.alias)throw reason;
  // A speculative app lookup should not swallow an ordinary conversation turn.
  return null;
 });
 if(!matches)return {handled:false};
 const {exact,candidates}=matches;
 if(candidates.length===0){
  if(!request.explicit&&!request.alias)return {handled:false};
  return {handled:true,message:zh?`在 Windows 的应用快捷方式和下载文件夹里找不到「${request.name}」。`:`I couldn’t find “${request.name}” in Windows app shortcuts or Downloads.`};
 }
 if(!exact||candidates.length>1){
  const names=[...new Set(candidates.map(app=>app.fileName??app.name))];
  const list=names.slice(0,8).join(zh?'、':', ');
  if(names.length===1&&candidates.length>1)return {handled:true,message:zh?`找到多个同名的「${list}」。请在 Apps 中选择要打开的快捷方式。`:`Several shortcuts share the name “${list}”. Choose the one you want in Apps.`};
  return {handled:true,message:zh
   ?`匹配到这些应用：${list}。请说「打开应用 ${names[0]}」或指定另一个完整名称。`
   :`Matching apps: ${list}. Say “Open app ${names[0]}” or specify another full name.`};
 }
 const app=candidates[0];
 if(!request.external&&(embedChrome||embedRequested||/^Google Chrome(?: (?:Beta|Dev|Canary))?$/i.test(app.name))){
  if(!embedChrome)throw new Error(zh?'当前无法嵌入应用。':'formā could not start the embedded app widget.');
  const source=await appPanel.selectInstalled(app.id);
  return {handled:true,message:await embedChrome(app,source)};
 }
 await appPanel.launchInstalled(app.id);
 return {handled:true,message:zh?`已请求 Windows 打开「${app.name}」。`:`Asked Windows to open “${app.name}”.`};
}
