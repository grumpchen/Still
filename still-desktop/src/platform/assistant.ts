import {invoke,isTauri} from '@tauri-apps/api/core';
import {captureWidget} from './capture.ts';
import {parseAssistantReply,type AssistantProvider,type AssistantReply,type ChatMessage} from '../domain/assistant.ts';
import {runAgentLoop,resumeAgentLoop,createAgentToolDispatcher,type AgentLoopOptions,type AgentLoopResult,type AgentToolCall,type AgentToolCallResult,type AgentToolExecution,type AgentToolHandler,type AgentToolDispatchResult} from '../domain/agentLoop.ts';
import type {AddNotesWidgetProposal,AssistantMemoryProposal,SafeWorkspaceActionProposal,StillWorkspaceToolRegistry} from '../domain/assistantTools.ts';

export type AssistantRequest = {provider:AssistantProvider;model:string;messages:ChatMessage[];context:string;reply_only?:boolean;mode_instructions?:string;image?:string;session_id?:string};
export type ProviderAgentMessage = {role:'user';content:string}|{role:'assistant';content?:string|null;tool_calls?:{id:string;type:'function';function:{name:string;arguments:string}}[];gemini_content?:unknown;plan_reasoning?:unknown}|{role:'tool';tool_call_id:string;content:string};
export type ProviderAgentCall = {id:string;name:string;input:unknown};
export type ProviderAgentTurn = {kind:'final';response:unknown}|{kind:'tool_calls';assistantMessage:ProviderAgentMessage;calls:ProviderAgentCall[]};
export type ProviderAgentProposal=AddNotesWidgetProposal|SafeWorkspaceActionProposal|AssistantMemoryProposal;
export type ProviderAgentOutcome = {status:'final';response:AssistantReply;answerClarification?:(answer:string)=>Promise<ProviderAgentOutcome>}|{status:'awaiting_confirmation';proposal:ProviderAgentProposal;approve:()=>Promise<{execution:AgentToolExecution;resume:()=>Promise<ProviderAgentOutcome>}>;decline:()=>Promise<ProviderAgentOutcome>};
const MAX_AGENT_TOOL_RESULT_CHARS=30_000;
const ASSISTANT_IMAGE_MAX_DIMENSION=2560;
const ASSISTANT_IMAGE_JPEG_QUALITY=0.92;
const ASSISTANT_IMAGE_MAX_BASE64_LENGTH=2_800_000;
type ChatgptPlanStatus={connected:boolean;email:string|null};
type ChatgptPlanModel={slug:string;display_name:string};
export const chatgptPlan = {
  status:()=>invoke<ChatgptPlanStatus>('chatgpt_plan_status'),
  connect:()=>invoke<ChatgptPlanStatus>('chatgpt_plan_connect'),
  disconnect:()=>invoke<boolean>('chatgpt_plan_disconnect'),
  models:()=>invoke<ChatgptPlanModel[]>('chatgpt_plan_models'),
};
export const geminiAssistant = {
  available:isTauri(),
  diagnosticLog:(enabled:boolean,event?:unknown)=>invoke<void>('assistant_diagnostic_log',{enabled,event:event??null}),
  configured:(provider:AssistantProvider)=>invoke<boolean>('assistant_configured',{provider}),
  models:(provider:AssistantProvider)=>invoke<string[]>('assistant_models',{provider}),
  keySetup:(provider:AssistantProvider)=>invoke<void>('assistant_key_setup',{provider}),
  setKey:(provider:AssistantProvider,key:string)=>invoke<string[]>('assistant_set_key',{provider,key}),
  async send(request:AssistantRequest){return parseAssistantReply(await invoke<unknown>('assistant_chat',{request}));},
  async agentTurn(request:{provider:AssistantProvider;model:string;messages:ProviderAgentMessage[];session_id:string;mode_instructions?:string;enable_add_widget_tool?:boolean;enable_safe_workspace_action_tool?:boolean;enable_assistant_memory_tool?:boolean}){
    const turn=request.provider==='chatgpt'
      ? await invoke<ProviderAgentTurn>('chatgpt_plan_agent_turn',{request:{...request,provider:'openai'}})
      : await invoke<ProviderAgentTurn>('assistant_agent_turn',{request});
    return turn.kind==='final'?{kind:'final' as const,response:parseAssistantReply(turn.response)}:turn;
  },
};

/** Use the same scoped native system-volume command as the top-bar control. */
export async function setSystemVolume(percent:number):Promise<number>{
  if(!Number.isInteger(percent)||percent<0||percent>100)throw new Error('Choose a volume from 0 to 100 percent.');
  if(!isTauri())throw new Error('System volume control requires the Windows desktop app.');
  const result=await invoke<{percent:number;muted:boolean}>('system_volume',{percent});
  if(!result||!Number.isInteger(result.percent)||result.percent<0||result.percent>100)throw new Error('formā could not confirm the system volume change. Check the current volume before retrying.');
  return result.percent;
}

export async function runProviderAgent(options:{provider:AssistantProvider;model:string;messages:ProviderAgentMessage[];sessionId:string;modeInstructions?:string;inspectWorkspace?:()=>unknown|Promise<unknown>;validateWorkspace?:()=>void;toolRegistry?:StillWorkspaceToolRegistry;enableSafeWorkspaceActionTool?:boolean;enableAssistantMemoryTool?:boolean;legacyNotesTool?:boolean}):Promise<ProviderAgentOutcome>{
  let oversizedWorkspaceResult=false,memoryToolUsed=false;
  const inspectWorkspace:AgentToolHandler=async(input:unknown):Promise<AgentToolDispatchResult>=>{
    const registered=options.toolRegistry?.tools.inspect_workspace;
    if(registered){
      const result=await registered(input);
      if(result.status==='succeeded'&&JSON.stringify(result).length>MAX_AGENT_TOOL_RESULT_CHARS){oversizedWorkspaceResult=true;return {status:'failed',mutation:'none',error:'The current workspace context is too large for the agent preview. Select fewer widgets or use the standard assistant mode.'}}
      return result;
    }
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length) return {status:'failed',mutation:'none',error:'inspect_workspace takes no arguments.'};
    if(!options.inspectWorkspace)return {status:'failed',mutation:'none',error:'Workspace inspection is unavailable.'};
    const result=await options.inspectWorkspace?.();
    if(JSON.stringify({status:'succeeded',mutation:'none',result}).length>MAX_AGENT_TOOL_RESULT_CHARS){oversizedWorkspaceResult=true;return {status:'failed',mutation:'none',error:'The current workspace context is too large for the agent preview. Select fewer widgets or use the standard assistant mode.'}}
    return {status:'succeeded',mutation:'none',result};
  };
  const enableNotesOnlyTool=!!options.toolRegistry&&options.legacyNotesTool===true;
  const registeredAddWidget=options.toolRegistry?.tools.add_widget;
  const addWidget:AgentToolHandler=async input=>{return registeredAddWidget?registeredAddWidget(input):{status:'failed',mutation:'none',error:'Adding a Notes widget is unavailable.'}};
  const registeredSafeAction=options.toolRegistry?.tools.propose_workspace_action;
  const safeAction:AgentToolHandler=async input=>{return registeredSafeAction?registeredSafeAction(input):{status:'failed',mutation:'none',error:'Workspace actions are unavailable.'}};
  const registeredMemory=options.toolRegistry?.tools.propose_assistant_memory;
  const proposeMemory:AgentToolHandler=async input=>{if(memoryToolUsed)return {status:'failed',mutation:'none',error:'Only one assistant memory item may be proposed in a user turn.'};return registeredMemory?registeredMemory(input):{status:'failed',mutation:'none',error:'Saving assistant memory is unavailable.'}};
  // The wider action tool remains separately opted-in and confirmation-gated.
  const tools:Readonly<Record<string,AgentToolHandler>>=options.toolRegistry?{inspect_workspace:inspectWorkspace,...(enableNotesOnlyTool?{add_widget:addWidget}:{}),...(options.enableSafeWorkspaceActionTool?{propose_workspace_action:safeAction}:{}),...(options.enableAssistantMemoryTool?{propose_assistant_memory:proposeMemory}:{})}: {inspect_workspace:inspectWorkspace};
  const dispatcher=createAgentToolDispatcher(tools);
  const appendToolRound=(history:readonly ProviderAgentMessage[],assistantMessage:ProviderAgentMessage,results:readonly AgentToolCallResult[]):ProviderAgentMessage[]=>[
    ...history,assistantMessage,...results.map(item=>({role:'tool' as const,tool_call_id:item.toolCallId,content:JSON.stringify(item.execution)})),
  ];
  const loopOptions:AgentLoopOptions<ProviderAgentMessage,AssistantReply>={
    history:options.messages,
    maxSteps: options.enableSafeWorkspaceActionTool ? 9 : undefined,
    requestModel: async history => {
      if (oversizedWorkspaceResult) throw new Error('The current workspace context is too large for the agent preview. Select fewer widgets or use the standard assistant mode.');
      const request = (modeInstructions=options.modeInstructions) => geminiAssistant.agentTurn({provider:options.provider,model:options.model,messages:[...history],session_id:options.sessionId,mode_instructions:modeInstructions,enable_add_widget_tool:enableNotesOnlyTool,enable_safe_workspace_action_tool:!!options.enableSafeWorkspaceActionTool,enable_assistant_memory_tool:!!options.enableAssistantMemoryTool});
      try {
        return await request();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (options.provider !== 'deepseek' || !/empty reply|incomplete reply|reply didn.t match the format|couldn’t read the reply as JSON|invalid (?:Still )?tool call|unsupported tool-call turn|without using the confirmation tool/i.test(message)) throw error;
        if (message.includes('without using the confirmation tool')) {
          const correction = 'Retry the current step. The previous response put an operation in text, and no action was executed for that response. For a supported pending change, send one real propose_workspace_action tool call with the latest revision. If the revision is missing, call inspect_workspace first. If the action is unsupported or the target is ambiguous, explain or ask in plain text. Do not print a JSON proposal.';
          return await request([options.modeInstructions, correction].filter(Boolean).join('\n'));
        }
        if (/empty reply/i.test(message)) {
          const correction='Your previous response contained only whitespace. Continue the current request with a valid tool call or a concise JSON response. Do not send an empty or whitespace-only reply.';
          return await request([options.modeInstructions, correction].filter(Boolean).join('\n'));
        }
        return await request();
      }
    },
    executeTool:(call:AgentToolCall)=>dispatcher(call),appendToolRound,
    ...(options.toolRegistry?{confirmationRequiredToolNames:[...(enableNotesOnlyTool?['add_widget']:[]),...(options.enableSafeWorkspaceActionTool?['propose_workspace_action']:[]),...(options.enableAssistantMemoryTool?['propose_assistant_memory']:[])]}:{}),
  };
  const wrapResult=async(result:AgentLoopResult<ProviderAgentMessage,AssistantReply>,allowSnapshotCheck=true):Promise<ProviderAgentOutcome>=>{
    if(result.status==='awaiting_confirmation'){
      if(!options.toolRegistry||result.proposal===null||typeof result.proposal!=='object'||!['add_widget','workspace_action','assistant_memory'].includes(String((result.proposal as {kind?:unknown}).kind)))throw new Error('formā received an unsupported agent proposal. Nothing was changed.');
      const proposal=result.proposal as ProviderAgentProposal;
      const continueWith=(execution:AgentToolExecution)=>async()=>wrapResult(await resumeAgentLoop(loopOptions,result.continuation,execution),false);
      const markUsed=()=>{if(proposal.kind==='assistant_memory')memoryToolUsed=true};
      return {status:'awaiting_confirmation',proposal,approve:async()=>{markUsed();const execution=proposal.kind==='add_widget'?await options.toolRegistry!.executeConfirmed(proposal):proposal.kind==='workspace_action'?await options.toolRegistry!.executeConfirmedAction(proposal):await options.toolRegistry!.executeConfirmedMemory(proposal);return {execution,resume:continueWith(execution)}},decline:async()=>{markUsed();return wrapResult(await resumeAgentLoop(loopOptions,result.continuation,{status:'failed',mutation:'none',error:'The user declined this proposal. Nothing was changed.'}),false)}};
    }
    if(result.status!=='final')throw new Error(`The agent stopped before a final answer (${result.status.replace('_',' ')}).`);
    const inspectionFailure=result.toolResults.find(item=>item.toolName==='inspect_workspace'&&item.execution.status==='failed');
    if(inspectionFailure?.execution.status==='failed')throw new Error(`formā could not inspect the workspace. ${inspectionFailure.execution.error}`);
    const gatedActionFailure=result.toolResults.find((item,index)=>{
      if(!['add_widget','propose_workspace_action','propose_assistant_memory'].includes(item.toolName)||item.execution.status!=='failed')return false;
      if(item.execution.error==='The user declined this proposal. Nothing was changed.')return false;
      const recovered=item.execution.mutation==='none'&&item.execution.error.startsWith('Workspace state changed.')
        && result.toolResults.slice(index+1).some(next=>next.toolName===item.toolName&&next.execution.status==='succeeded');
      return !recovered;
    });
    if(gatedActionFailure?.execution.status==='failed')throw new Error(`formā could not complete the reviewed workspace action. ${gatedActionFailure.execution.error}`);
    if(allowSnapshotCheck)options.validateWorkspace?.();
    return {
      status:'final',
      response:result.response,
      ...(result.response.intent==='clarification'&&result.response.reply.trim()?{
        answerClarification:async(answer:string)=>{
          const history:ProviderAgentMessage[]=[...result.history,
            {role:'assistant',content:result.response.reply},
            {role:'user',content:answer}];
          return wrapResult(await runAgentLoop({...loopOptions,history}),false);
        },
      }:{}),
    };
  };
  return wrapResult(await runAgentLoop(loopOptions));
}
export async function widgetImage(id:string):Promise<string> {
  const node=document.getElementById('widget-'+id);
  if(!node||node.closest('[hidden]'))throw new Error('This widget is no longer visible.');
  const viewport=node.closest('.canvas-viewport')?.getBoundingClientRect(),bounds=node.getBoundingClientRect();
  if(!viewport||bounds.left<viewport.left||bounds.top<viewport.top||bounds.right>viewport.right||bounds.bottom>viewport.bottom)throw new Error('Bring the whole widget into the visible canvas before sharing a screenshot.');
  return imageData(await captureWidget(node,false));
}
/** Capture only the active workspace viewport (canvas or fixed page), excluding the assistant and detached desktop windows. */
export async function workspaceImage():Promise<string> {
  const canvas=[...document.querySelectorAll<HTMLElement>('.canvas-viewport')].find(item=>!item.closest('[hidden]'));
  const page=[...document.querySelectorAll<HTMLElement>('.workspace-surface:not([hidden]) :is(.dashboard-home,.library-home)')].find(item=>!item.closest('[hidden]'));
  // Fixed pages may be taller than the window: capture their scroll viewport, not the full document.
  const node=canvas??page?.closest<HTMLElement>('.main > .content');
  if(!node)throw new Error('The active workspace is not visible.');
  const bounds=node.getBoundingClientRect();
  if(bounds.width<1||bounds.height<1)throw new Error('The workspace is not ready to capture.');
  return imageData(await captureWidget(node,false,true,false));
}
async function imageData(blob:Blob):Promise<string>{
  const image=await createImageBitmap(blob);
  try{
    const scale=Math.min(1,ASSISTANT_IMAGE_MAX_DIMENSION/image.width,ASSISTANT_IMAGE_MAX_DIMENSION/image.height),canvas=document.createElement('canvas');
    let width=Math.max(1,Math.round(image.width*scale)),height=Math.max(1,Math.round(image.height*scale));
    const context=canvas.getContext('2d');if(!context)throw new Error('Could not prepare the widget screenshot.');
    for(let attempt=0;attempt<8;attempt++){
      canvas.width=width;canvas.height=height;context.drawImage(image,0,0,width,height);
      for(const quality of [ASSISTANT_IMAGE_JPEG_QUALITY,0.88,0.84,0.8]){
        const base64=canvas.toDataURL('image/jpeg',quality).split(',')[1];
        if(base64.length<=ASSISTANT_IMAGE_MAX_BASE64_LENGTH)return base64;
      }
      if(Math.max(width,height)<=1280)break;
      width=Math.max(1,Math.round(width*0.85));height=Math.max(1,Math.round(height*0.85));
    }
    throw new Error('This screenshot is too large to share.');
  }finally{image.close();}
}
