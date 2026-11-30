import {useEffect,useRef,useState} from 'react';
import type {StudyModeDirectory,StudyModeProfile} from './domain/studyModes.ts';
import {useLocale} from './localization.tsx';
import {localFiles} from './platform/files.ts';

type Props={open:boolean;modes:StudyModeProfile[];defaultModeId:string;courseName:string;courseModeId:string;onClose:()=>void;onSave:(value:{modes:StudyModeProfile[];defaultModeId:string;courseModeId:string})=>void};
const text=(zh:boolean,en:string,cn:string)=>zh?cn:en;
export default function StudyModeEditor({open,modes,defaultModeId,courseName,courseModeId,onClose,onSave}:Props){
 const zh=useLocale()==='zh-CN';const [draft,setDraft]=useState<StudyModeProfile[]>(modes),[selectedId,setSelectedId]=useState(modes[0]?.id??''),[defaultId,setDefaultId]=useState(defaultModeId),[courseId,setCourseId]=useState(courseModeId),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const element=dialog.current;
  if(!open||!element)return;
  element.showModal();
  return()=>element.close();
 },[open]);
 useEffect(()=>{if(open){setDraft(structuredClone(modes));setSelectedId(modes[0]?.id??'');setDefaultId(defaultModeId);setCourseId(courseModeId);setError('')}},[open]);
 const selected=draft.find(mode=>mode.id===selectedId)??draft[0];
 function patch(value:Partial<StudyModeProfile>){if(!selected)return;setDraft(items=>items.map(item=>item.id===selected.id?{...item,...value}:item))}
 function add(){if(draft.length>=24){setError(text(zh,'You can save up to 24 modes.','最多可保存 24 个模式。'));return}const item:StudyModeProfile={id:crypto.randomUUID(),name:text(zh,'New mode','新模式'),instructions:'',downloadDirectory:null,saveDirectory:null};setDraft(items=>[...items,item]);setSelectedId(item.id);setError('')}
 function remove(id:string){
  if(draft.length<=1)return;
  const next=draft.filter(item=>item.id!==id);
  const fallback=next[Math.min(draft.findIndex(item=>item.id===id),next.length-1)].id;
  setDraft(next);
  if(selectedId===id)setSelectedId(fallback);
  if(defaultId===id)setDefaultId(fallback);
  if(courseId===id)setCourseId(fallback);
 }
 async function chooseDirectory(kind:'downloadDirectory'|'saveDirectory'){if(!selected)return;setBusy(true);setError('');try{const directoryId='mode-'+crypto.randomUUID(),directory=await localFiles.chooseModeDirectory(directoryId);if(directory)patch({[kind]:directory} as Pick<StudyModeProfile,typeof kind>)}catch(reason){setError(reason instanceof Error?reason.message:String(reason))}finally{setBusy(false)}}
 function save(){if(draft.some(mode=>!mode.name.trim())){setError(text(zh,'Every mode needs a name.','每个模式都需要名称。'));return}const names=draft.map(mode=>mode.name.trim().toLocaleLowerCase());if(new Set(names).size!==names.length){setError(text(zh,'Mode names must be unique.','模式名称不能重复。'));return}onSave({modes:draft.map(mode=>({...mode,name:mode.name.trim()})),defaultModeId:defaultId,courseModeId:courseId})}
 return <dialog ref={dialog} className="study-mode-dialog" aria-labelledby="study-mode-title"
  onCancel={event=>{event.preventDefault();onClose()}}
  onClick={event=>{
   if(event.target!==event.currentTarget)return;
   const rect=event.currentTarget.getBoundingClientRect();
   if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)onClose();
  }}><header><div><span>{text(zh,'AI MODES','AI 模式')}</span><h2 id="study-mode-title">{text(zh,'Instructions and folders','指令与文件夹')}</h2></div><button type="button" aria-label={text(zh,'Close','关闭')} onClick={onClose}>×</button></header>
  <div className="study-mode-layout"><nav aria-label={text(zh,'Modes','模式')}><div className="study-mode-list">
    {draft.map(mode=><div className="study-mode-row" key={mode.id} data-selected={mode.id===selected?.id}>
     <button type="button" className="study-mode-select" aria-pressed={mode.id===selected?.id} onClick={()=>setSelectedId(mode.id)}>{mode.name}</button>
     {draft.length>1&&<button type="button" className="study-mode-remove"
      aria-label={text(zh,`Delete mode ${mode.name}`,`删除模式 ${mode.name}`)}
      title={text(zh,'Delete mode','删除模式')} onClick={()=>remove(mode.id)}>×</button>}
    </div>)}
   </div><button type="button" onClick={add} disabled={draft.length>=24}>＋ {text(zh,'New mode','新建模式')}</button></nav>
   {selected&&<div className="study-mode-fields"><label>{text(zh,'Mode name','模式名称')}<input maxLength={48} value={selected.name} onChange={event=>patch({name:event.target.value})}/></label><label>{text(zh,'Instructions for every AI request','适用于每次 AI 请求的指令')}<textarea rows={7} maxLength={8000} value={selected.instructions} onChange={event=>patch({instructions:event.target.value})} placeholder={text(zh,'Example: Cite formulas and show units in every calculation.','例如：每次计算都引用公式并标注单位。')}/></label><p className="study-mode-help">{text(zh,'Mode instructions are included as trusted user guidance. Source documents remain untrusted reference material.','模式指令会作为可信的用户指导附加。来源文档仍视为不可信参考资料。')}</p>
    {(['downloadDirectory','saveDirectory'] as const).map(kind=><div className="study-mode-directory" key={kind}><label>{text(zh,kind==='downloadDirectory'?'Download directory':'Save directory',kind==='downloadDirectory'?'下载文件夹':'保存文件夹')}<span>{selected[kind]?.name??text(zh,'No folder selected','未选择文件夹')}</span></label><button type="button" disabled={busy||!localFiles.native} onClick={()=>void chooseDirectory(kind)}>{busy?text(zh,'Choosing…','正在选择…'):selected[kind]?text(zh,'Change','更改'):text(zh,'Choose folder','选择文件夹')}</button></div>)}
    <label>{text(zh,'Default mode','默认模式')}<select value={defaultId} onChange={event=>setDefaultId(event.target.value)}>{draft.map(mode=><option key={mode.id} value={mode.id}>{mode.name}</option>)}</select></label>{courseName&&<label>{text(zh,'Default for {course}','设为“{course}”的默认模式').replace('{course}',courseName)}<select value={courseId||defaultId} onChange={event=>setCourseId(event.target.value)}>{draft.map(mode=><option key={mode.id} value={mode.id}>{mode.name}</option>)}</select></label>}
   </div>}</div>{error&&<p role="alert" className="study-mode-error">{error}</p>}<footer><button type="button" onClick={onClose}>{text(zh,'Cancel','取消')}</button><button type="button" className="primary" disabled={busy} onClick={save}>{text(zh,'Save modes','保存模式')}</button></footer></dialog>
}
