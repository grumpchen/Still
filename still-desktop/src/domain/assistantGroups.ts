import type {Workspace,WidgetInstance,GroupWidgetEntry} from './workspaces.ts';
import {widgetCatalog} from './widgetCatalog.ts';

export type AssistantGroupRequest=
 | {kind:'collect';workspaceId:string;widgetId:string;groupId:string;widgetName:string;groupName:string}
 | {kind:'restore';workspaceId:string;entryId:string;widgetName:string;groupName:string}
 | {kind:'clarification';message:string}
 | null;

function mentioned(text:string,value:string):boolean{
 const escaped=value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+');
 return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`,'iu').test(text);
}
function widgetNames(widget:WidgetInstance):string[]{
 const fallback=widgetCatalog[widget.type].name+' '+widget.instanceNumber;
 return [...new Set([widget.title.trim(),fallback,widgetCatalog[widget.type].name].filter(Boolean))];
}
function groupNames(groupName:string):string[]{
 const labels=[groupName.trim()];
 if(groupName.trim())labels.push(`${groupName.trim()} Group`,`Group ${groupName.trim()}`);
 return [...new Set(labels.filter(Boolean))];
}
function uniqueMatches<T>(values:T[],names:(value:T)=>string[],text:string):T[]{
 return values.filter(value=>names(value).some(name=>mentioned(text,name)));
}

export function isGroupRestoreRequest(text:string):boolean{
 return /\bgroup\b/i.test(text)&&(
  /\b(?:restore|return|bring|recover)\b/i.test(text)&&/\b(?:from|out of|in|inside)\b/i.test(text)
  || /^(?:please\s+)?(?:move|take|pull)\b[^.!?]*\b(?:out of|from)\b[^.!?]*\bgroup\b[.!?]?$/i.test(text)
 );
}

/** Resolve only explicit collect/restore requests against exact current workspace names. */
export function resolveAssistantGroupRequest(prompt:string,workspaces:Workspace[],activeWorkspaceId?:string):AssistantGroupRequest{
 const text=prompt.trim();
 if(!/\bgroup\b/i.test(text)||/^(?:how|what|why|where|when|which)\b/i.test(text)||/^(?:can\s+(?:formā(?:\s+ai)?|still(?:\s+ai)?)|is it possible)/i.test(text))return null;
 const collectIntent=/\b(?:collect|put|move|add|save|store)\b/i.test(text)&&/\b(?:to|into|in)\b/i.test(text);
 const restoreIntent=isGroupRestoreRequest(text);
 if(!collectIntent&&!restoreIntent)return null;
 const matches:Array<Exclude<AssistantGroupRequest,null>>=[];
 for(const workspace of workspaces){
  const groups=uniqueMatches(workspace.groups,group=>groupNames(group.name),text);
  if(restoreIntent){
   for(const group of groups){
    const entries=group.widgets.filter((entry):entry is GroupWidgetEntry&{kind:'collected'}=>entry.kind==='collected');
    const entryMatches=uniqueMatches(entries,entry=>[entry.name,widgetCatalog[entry.type].name],text);
    for(const entry of entryMatches)matches.push({kind:'restore',workspaceId:workspace.id,entryId:entry.id,widgetName:entry.name,groupName:group.name||'Group'});
   }
  }else{
   const widgets=uniqueMatches(workspace.widgets.filter(widget=>widget.type!=='group'),widgetNames,text);
   for(const group of groups)for(const widget of widgets)matches.push({kind:'collect',workspaceId:workspace.id,widgetId:widget.id,groupId:group.id,widgetName:widget.title||widgetCatalog[widget.type].name,groupName:group.name||'Group'});
  }
 }
 if(restoreIntent&&!matches.length&&activeWorkspaceId){
  const workspace=workspaces.find(item=>item.id===activeWorkspaceId);
  const groupIds=new Set(workspace?.widgets.filter(widget=>widget.type==='group').map(widget=>widget.groupId));
  const visibleGroups=workspace?.groups.filter(group=>groupIds.has(group.id))??[];
  const namedGroups=uniqueMatches(visibleGroups,group=>groupNames(group.name),text);
  const group=namedGroups.length===1?namedGroups[0]:!namedGroups.length&&visibleGroups.length===1&&/\b(?:the|this|that) group[.!?]?$/i.test(text)?visibleGroups[0]:undefined;
  if(workspace&&group){
   const entries=group.widgets.filter(entry=>entry.kind==='collected');
   if(!entries.length)return{kind:'clarification',message:'That Group has no collected widgets to move onto the canvas.'};
   if(entries.length===1&&/\b(?:the|this|that) (?:item|widget)\s|\bit\s+(?:out of|from)/i.test(text)){
    const entry=entries[0];
    return{kind:'restore',workspaceId:workspace.id,entryId:entry.id,widgetName:entry.name,groupName:group.name||'Group'};
   }
  }
 }
 if(matches.length===1)return matches[0];
 const action=restoreIntent?'restore':'move';
 if(matches.length>1)return{kind:'clarification',message:`Which widget and Group should I ${action}? I found more than one matching target. Name the workspace or select one widget.`};
 return{kind:'clarification',message:restoreIntent?'Which collected widget should I restore, and from which Group?':'Which widget should I move into which Group? Name both the widget and the Group.'};
}
