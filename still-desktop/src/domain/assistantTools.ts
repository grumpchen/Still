import {widgetNames} from './assistant.ts';
import {widgetCatalog} from './widgetCatalog.ts';
import type { AgentToolExecution, AgentToolHandler } from './agentLoop.ts';
import type { AssistantAction, AssistantTrayItem, AssistantWorkspaceChoice } from './assistant.ts';
import { widgetTypes, widgetTagColors, type WidgetType, type Workspace } from './workspaces.ts';
import type { LinkSide } from './widgetLinks.ts';
import { addAssistantMemory, ASSISTANT_MEMORY_TEXT_LIMIT, AssistantMemoryError, type AssistantMemoryEntry } from './assistantMemory.ts';

/** A fresh, app-owned view of the state that existing UI operations validate against. */
export type StillToolSnapshot = {
  revision: string;
  workspace: Workspace;
  savedTrayItems: AssistantTrayItem[];
  workspaces: AssistantWorkspaceChoice[];
};

export type StillWorkspaceInspection = {
  widgetTypes: Array<{id:WidgetType; names:string[]; description:string}>;
  revision: string;
  activeWorkspace: { id: string; name: string; fixedCanvas: boolean };
  workspaces: AssistantWorkspaceChoice[];
  savedItems: AssistantTrayItem[];
  canvasGroups: Array<{id:string;title:string;collectedWidgets:Array<{id:string;name:string;type:WidgetType}>}>;
  groupActions?: {collect:{type:'collect_group_widget';ids:string[]};restore:{type:'restore_group_widget';ids:string[]}};
  widgets: Array<{
    id: string;
    type: string;
    title: string;
    timerEligible: boolean;
    minimized: boolean;
    tagColor: string | null;
    linkedWidgetId: string | null;
    linkedWidgetSide: LinkSide | null;
    openNoteTitles?: string[];
    schedule?: Array<{ id: string; title: string; day: number; time: string; location:string }>;
    calendarEvents?: Array<{id:string;date:string;title:string;time:string|null;category:string}>;
  }>;
};

/** The first mutating tool is intentionally limited to adding one Notes widget. */
export type AddNotesWidgetProposal = {
  kind: 'add_widget';
  snapshotRevision: string;
  actions: readonly [{ readonly type: 'add_widget'; readonly ids: readonly ['notes'] }];
};

export type SafeWorkspaceAction =
  | { type: 'edit_widget'; ids: [string]; tagColor: string }
  | { type: 'add_widget'; ids: [WidgetType] }
  | { type: 'minimize' | 'restore' | 'remove_widget'; ids: string[] }
  | { type: 'restore_group_widget' | 'collect_group_widget'; ids: [string,string] }
  | { type: 'link_widget'; ids: [string,string]; side: LinkSide }
  | { type: 'unlink_widget'; ids: string[] }
  | { type: 'set_timer'; ids: [string]; seconds: number }
  | { type: 'control_timer'; ids: [string]; operation: 'pause' | 'resume' | 'reset' }
  | { type: 'set_ui_visibility'; ids: ['sidebar' | 'apps-bar']; enabled: boolean }
  | { type: 'create_note_document'; ids: [string]; title: string; text?: string };

export type SafeWorkspaceActionProposal = {
  kind: 'workspace_action';
  snapshotRevision: string;
  action: Readonly<SafeWorkspaceAction>;
};

/** User-reviewed durable memory. This is local user data, never a model authorization token. */
export type AssistantMemoryProposal = { kind: 'assistant_memory'; text: string };

export type StillWorkspaceToolDependencies = {
  getSnapshot: () => StillToolSnapshot | Promise<StillToolSnapshot>;
  inspectWorkbench?: () => unknown;
  selectedWidgetIds?: readonly string[];
  canvasOnly?: boolean;
  /** Must delegate to formā's existing whole-action validator, including target and domain checks. */
  validate: (snapshot: StillToolSnapshot, actions: AssistantAction[]) => void | Promise<void>;
  /** Must use the UI-owned original prompt and selection, never model-supplied intent. */
  validateIntent: (snapshot: StillToolSnapshot, actions: AssistantAction[]) => void | Promise<void>;
  /** Must delegate to the same app operation used by the existing UI and return its actual receipt. */
  readCommittedWorkspace?: () => Workspace | undefined;
  execute: (snapshot: StillToolSnapshot, actions: AssistantAction[]) => string | Promise<string>;
  /** Must validate the exact original user request, never the model's account of its intent. */
  validateMemoryIntent?: (normalizedText: string) => void | Promise<void>;
  /** Separate opt-in: disabled unless the current user explicitly activates the memory tool path. */
  enableAssistantMemoryTool?: boolean;
  /** Tests may inject storage; omitted storage uses the existing localStorage implementation. */
  memoryStorage?: Pick<Storage, 'getItem' | 'setItem'>;
};

export type StillWorkspaceToolRegistry = {
  tools: Readonly<Record<string, AgentToolHandler>>;
  /** Only call from the explicit UI approval action using the exact proposal object. */
  executeConfirmed: (proposal: AddNotesWidgetProposal) => Promise<AgentToolExecution>;
  executeConfirmedAction: (proposal: SafeWorkspaceActionProposal) => Promise<AgentToolExecution>;
  executeConfirmedMemory: (proposal: AssistantMemoryProposal) => Promise<AgentToolExecution>;
};

/**
 * Create a read-only inspection tool and a confirmation-gated add Notes tool.
 * The model can prepare a proposal but cannot authorize or execute it. Inspection
 * excludes note bodies and local paths; execution rechecks exact state and uses
 * the app's injected validator and executor.
 */
export function createStillWorkspaceToolRegistry(deps: StillWorkspaceToolDependencies): StillWorkspaceToolRegistry {
  const pending = new WeakSet<object>(), pendingWorkspaceActions = new WeakSet<object>(), pendingMemories = new WeakSet<object>();
  const proposeAssistantMemory: AgentToolHandler = async input => {
    if (!deps.validateMemoryIntent) return failed('Saving assistant memory is unavailable for this request.');
    let text: string;
    try { text = parseAssistantMemoryInput(input); await deps.validateMemoryIntent(text); }
    catch (error) { return failed(message(error)); }
    const proposal = Object.freeze({kind:'assistant_memory' as const,text});
    pendingMemories.add(proposal);
    return {status:'requires_confirmation',proposal};
  };
  const describeCommit=async(before:StillToolSnapshot,receipt:string)=>{
    const after=deps.readCommittedWorkspace?.();
    if(!after||after.id!==before.workspace.id)return {receipt};
    let revision: string | undefined;
    try {
      const committed = await deps.getSnapshot();
      if (committed.workspace === after) revision = committed.revision;
    } catch {
      // The operation committed even if the next inspection is unavailable.
    }
    const previous=new Map(inspect(before).widgets.map(widget=>[widget.id,widget]));
    const currentInspection=inspect({...before,workspace:after});
    const current=currentInspection.widgets;
    const collectedWidgets=currentInspection.canvasGroups.flatMap(group=>group.collectedWidgets
      .filter(widget=>previous.has(widget.id)&&!current.some(item=>item.id===widget.id))
      .map(widget=>({...widget,groupId:group.id})));
    return {
      receipt,
      revision,
      createdWidgets:current.filter(widget=>!previous.has(widget.id)),
      changedWidgets:current.filter(widget=>previous.has(widget.id)&&JSON.stringify(previous.get(widget.id))!==JSON.stringify(widget)),
      removedWidgetIds:[...previous.keys()].filter(id=>!current.some(widget=>widget.id===id)&&!collectedWidgets.some(widget=>widget.id===id)),
      ...(collectedWidgets.length?{collectedWidgets}:{}),
    };
  };
  const tools: Readonly<Record<string, AgentToolHandler>> = Object.freeze({
    inspect_workspace: async input => {
      if (!emptyObject(input)) return failed('inspect_workspace takes no arguments.');
      try {
        return { status: 'succeeded', mutation: 'none', result: {
          ...inspect(await deps.getSnapshot(), deps.selectedWidgetIds, deps.canvasOnly),
          ...(!deps.canvasOnly && deps.inspectWorkbench ? {workbench: deps.inspectWorkbench()} : {}),
        } };
      } catch (error) {
        return failed(message(error), 'unknown');
      }
    },
    add_widget: async input => {
      let revision: string;
      try { revision = parseAddWidgetInput(input); }
      catch (error) { return failed(message(error)); }
      try {
        const before = await deps.getSnapshot();
        if (before.revision !== revision) return failed('Workspace state changed. Call inspect_workspace again before making a new proposal. No action was applied.');
        const actions: AssistantAction[] = [{ type: 'add_widget', ids: ['notes'] }];
        try { await deps.validate(before, actions); }
        catch (error) { return failed(message(error)); }
        const current = await deps.getSnapshot();
        if (current.revision !== before.revision) return failed('Workspace state changed before the proposal could be reviewed. Refresh and try again.');
        const proposal = Object.freeze({
          kind: 'add_widget' as const,
          snapshotRevision: before.revision,
          actions: Object.freeze([Object.freeze({ type: 'add_widget' as const, ids: Object.freeze(['notes'] as const) })]) as AddNotesWidgetProposal['actions'],
        });
        pending.add(proposal);
        return { status: 'requires_confirmation', proposal };
      } catch (error) {
        return failed(message(error), 'unknown');
      }
    },
    propose_workspace_action: async input => {
      let parsed: { revision: string; action: SafeWorkspaceAction };
      try { parsed = parseSafeWorkspaceAction(input); }
      catch (error) { return failed(message(error)); }
      try {
        const before = await deps.getSnapshot();
        if (before.revision !== parsed.revision) return failed('Workspace state changed. Call inspect_workspace again before making a new proposal. No action was applied.');
        const actions: AssistantAction[] = [parsed.action];
        try { await deps.validate(before, actions); await deps.validateIntent(before, actions); }
        catch (error) { return failed(message(error)); }
        const current = await deps.getSnapshot();
        if (current.revision !== before.revision) return failed('Workspace state changed before the proposal could be reviewed. Refresh and try again.');
        const proposal = Object.freeze({kind:'workspace_action' as const,snapshotRevision:before.revision,action:freezeSafeAction(parsed.action)});
        pendingWorkspaceActions.add(proposal);
        return {status:'requires_confirmation',proposal};
      } catch (error) {
        return failed(message(error), 'unknown');
      }
    },
    ...(deps.enableAssistantMemoryTool ? {propose_assistant_memory:proposeAssistantMemory} : {}),
  });

  return {
    tools,
    executeConfirmed: async proposal => {
      if (!proposal || typeof proposal !== 'object' || !pending.has(proposal)) {
        return failed('This proposal is no longer available for approval. Nothing was changed.');
      }
      pending.delete(proposal);
      const actions: AssistantAction[] = [{ type: 'add_widget', ids: ['notes'] }];
      try {
        const before = await deps.getSnapshot();
        if (before.revision !== proposal.snapshotRevision) return failed('Workspace state changed while you reviewed the proposal. Nothing was changed. Refresh and try again.');
        try { await deps.validate(before, actions); }
        catch (error) { return failed(message(error)); }
        const current = await deps.getSnapshot();
        if (current.revision !== before.revision) return failed('Workspace state changed before the action could run. Nothing was changed. Refresh and try again.');
        let receipt: string;
        try { receipt = await deps.execute(current, actions); }
        catch (error) { return failed(message(error), 'unknown'); }
        if (typeof receipt !== 'string' || !receipt.trim()) {
          return failed('formā did not return a receipt for this action. Check the workspace before trying again.', 'unknown');
        }
        return { status: 'succeeded', mutation: 'applied', result: await describeCommit(current,receipt) };
      } catch (error) {
        return failed(message(error), 'unknown');
      }
    },
    executeConfirmedAction: async proposal => {
      if (!proposal || typeof proposal !== 'object' || !pendingWorkspaceActions.has(proposal)) return failed('This proposal is no longer available for approval. Nothing was changed.');
      pendingWorkspaceActions.delete(proposal);
      const actions: AssistantAction[] = [cloneSafeAction(proposal.action)];
      try {
        const before = await deps.getSnapshot();
        if (before.revision !== proposal.snapshotRevision) return failed('Workspace state changed while you reviewed the proposal. Nothing was changed. Refresh and try again.');
        try { await deps.validate(before, actions); await deps.validateIntent(before, actions); }
        catch (error) { return failed(message(error)); }
        const current = await deps.getSnapshot();
        if (current.revision !== before.revision) return failed('Workspace state changed before the action could run. Nothing was changed. Refresh and try again.');
        let receipt: string;
        try { receipt = await deps.execute(current, actions); }
        catch (error) { return failed(message(error), 'unknown'); }
        if (typeof receipt !== 'string' || !receipt.trim()) return failed('formā did not return a receipt for this action. Check the workspace before trying again.', 'unknown');
        return {status:'succeeded',mutation:'applied',result:await describeCommit(current,receipt)};
      } catch (error) {
        return failed(message(error), 'unknown');
      }
    },
    executeConfirmedMemory: async proposal => {
      if (!proposal || typeof proposal !== 'object' || !pendingMemories.has(proposal)) return failed('This memory proposal is no longer available for approval. Nothing was saved.');
      pendingMemories.delete(proposal);
      if (!deps.validateMemoryIntent) return failed('Saving assistant memory is unavailable for this request.');
      try {
        const text = parseAssistantMemoryInput({text:proposal.text});
        await deps.validateMemoryIntent(text);
        const entry = addAssistantMemory(text, deps.memoryStorage);
        return {status:'succeeded',mutation:'applied',result:{receipt:'Saved this item to local assistant memory.',entry}};
      } catch (error) {
        const code = error instanceof AssistantMemoryError ? error.code : undefined;
        const mutation = code === 'write_failed' ? 'unknown' : 'none';
        return failed(memoryErrorMessage(error), mutation);
      }
    },
  };
}

function parseAssistantMemoryInput(input: unknown): string {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected one assistant memory proposal.');
  const value = input as Record<string, unknown>;
  if (Object.keys(value).length !== 1 || typeof value.text !== 'string') throw new Error('Provide only the memory text.');
  const text = value.text.trim().replace(/\s+/g,' ');
  if (!text || text.length > ASSISTANT_MEMORY_TEXT_LIMIT || /\p{Cc}/u.test(text)) throw new Error(`Memory text must be 1 to ${ASSISTANT_MEMORY_TEXT_LIMIT} characters without control characters.`);
  return text;
}

function memoryErrorMessage(error: unknown): string {
  if (!(error instanceof AssistantMemoryError)) return message(error);
  switch (error.code) {
    case 'limit': return 'Local assistant memory is full. Delete an entry before saving another.';
    case 'too_long': return `Memory text must be no more than ${ASSISTANT_MEMORY_TEXT_LIMIT} characters.`;
    case 'duplicate': return 'This memory entry already exists.';
    case 'write_failed': return 'formā could not confirm whether the memory was saved. Check local assistant memory before retrying.';
    case 'unavailable': case 'read_failed': case 'invalid_data': case 'invalid_entry': return 'Local assistant memory is unavailable or needs attention. Nothing was saved.';
  }
}

function inspect(snapshot: StillToolSnapshot, selectedIds: readonly string[] = [], canvasOnly = false): StillWorkspaceInspection & {selectedWidgetIds:string[];targetScopes:Record<string,string>} {
  const widgets = snapshot.workspace.widgets.map(widget => ({
    id: widget.id,
    type: widget.type,
    title: widget.title || `${widget.type} ${widget.instanceNumber}`,
    timerEligible: widget.type==='focus'||widget.clockPluginEnabled,
    minimized: widget.minimized,
    tagColor: widget.tagColor ?? null,
    linkedWidgetId: widget.linkedWidgetId ?? null,
    linkedWidgetSide: widget.linkedWidgetSide ?? null,
    ...(widget.type === 'notes' ? { openNoteTitles: widget.noteDocuments.map(document => document.title) } : {}),
    ...(widget.type === 'timetable' ? { schedule: widget.schedule.slice(0, 80).map(entry => ({
      id: entry.id, title: entry.title, day: entry.day, time: entry.time, location:entry.location,
    })) } : {}),
    ...(widget.type === 'calendar' ? {calendarEvents:widget.calendarEvents.slice(0,80).map(({id,date,title,time,category})=>({id,date,title,time,category}))} : {}),
  }));
  return {
    widgetTypes: widgetTypes.map(id=>({id,names:[...new Set(widgetNames(id))],description:widgetCatalog[id].description})),
    revision: snapshot.revision,
    activeWorkspace: {
      id: snapshot.workspace.id,
      name: snapshot.workspace.name,
      fixedCanvas: snapshot.workspace.role === 'dashboard' || snapshot.workspace.role === 'library',
    },
    workspaces: snapshot.workspaces.map(({ id, name }) => ({ id, name })),
    selectedWidgetIds: widgets.filter(widget=>selectedIds.includes(widget.id)).map(widget=>widget.id),
    targetScopes: {
      widgets:'Live components instantiated on the active canvas. Canvas operations take IDs from this list.',
      savedItems:'Tray records and templates. They are not live canvas targets.',
      workbench:'Supplemental data. Use only for operations on those resource types.',
      timer:'Use set_timer and control_timer only on widgets marked timerEligible. To start a timer when none exists, propose adding a Focus widget first.',
    },
    ...(canvasOnly?{groupActions:{
      collect:{type:'collect_group_widget' as const,ids:['canvasGroups[].id','widgets[].id']},
      restore:{type:'restore_group_widget' as const,ids:['canvasGroups[].id','canvasGroups[].collectedWidgets[].id']},
    }}:{}),
    savedItems: (canvasOnly ? [] : snapshot.savedTrayItems).map(({ id, name, type, kind }) => ({ id, name, type, kind })),
    canvasGroups: snapshot.workspace.groups.filter(group=>snapshot.workspace.widgets.some(widget=>widget.type==='group'&&widget.groupId===group.id)).map(group=>({id:group.id,title:group.name,collectedWidgets:group.widgets.filter(entry=>entry.kind==='collected').map(({id,name,type})=>({id,name,type}))})),
    widgets,
  };
}

function emptyObject(input: unknown): boolean {
  return !!input && typeof input === 'object' && !Array.isArray(input) && Object.keys(input).length === 0;
}

function parseSafeWorkspaceAction(input: unknown): { revision: string; action: SafeWorkspaceAction } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected a workspace action proposal.');
  const value = input as Record<string, unknown>;
  if (Object.keys(value).some(key => key !== 'snapshotRevision' && key !== 'action')
    || typeof value.snapshotRevision !== 'string' || !value.snapshotRevision || value.snapshotRevision.length > 256
    || !value.action || typeof value.action !== 'object' || Array.isArray(value.action)) {
    throw new Error('A workspace revision and one supported action are required.');
  }
  const raw = value.action as Record<string, unknown>;
  const type = raw.type;
  if (typeof type !== 'string') throw new Error('Choose one supported workspace action.');
  const ids = raw.ids;
  const validWidgetId = (id: unknown): id is string => typeof id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(id);
  const keys = Object.keys(raw);
  const onlyKeys = (...allowed: string[]) => keys.every(key => allowed.includes(key));
  if(type==='restore_group_widget'||type==='collect_group_widget'){
    if(!onlyKeys('type','ids')||!Array.isArray(ids)||ids.length!==2||!validWidgetId(ids[0])||!validWidgetId(ids[1])||ids[0]===ids[1])throw new Error('Choose a Group ID and a widget ID.');
    return {revision:value.snapshotRevision,action:{type,ids:[ids[0],ids[1]]}};
  }
  if (type === 'minimize' || type === 'restore' || type === 'remove_widget') {
    if (!onlyKeys('type','ids') || !Array.isArray(ids) || ids.length < 1 || ids.length > 100
      || ids.some(id => !validWidgetId(id)) || new Set(ids).size !== ids.length) throw new Error('Choose one or more distinct current widgets for this action.');
    return {revision:value.snapshotRevision,action:{type,ids:[...ids]}};
  }
  if(type==='edit_widget'){
    const color=raw.tagColor;
    if(!onlyKeys('type','ids','tagColor')||!Array.isArray(ids)||ids.length!==1||!validWidgetId(ids[0])
      || typeof color!=='string'||(color!=='none'&&!widgetTagColors.some(item=>item===color)))throw new Error('Choose one widget and a supported tag color.');
    return {revision:value.snapshotRevision,action:{type,ids:[ids[0]],tagColor:color}};
  }
  if(type==='add_widget'){
    if(!onlyKeys('type','ids')||!Array.isArray(ids)||ids.length!==1||!widgetTypes.includes(ids[0]))throw new Error('Choose one built-in widget type.');
    return {revision:value.snapshotRevision,action:{type,ids:[ids[0]]}};
  }
  if(type==='link_widget'){
    if(!onlyKeys('type','ids','side')||!Array.isArray(ids)||ids.length!==2||ids.some(id=>!validWidgetId(id))||ids[0]===ids[1]||!['left','right','top','bottom'].includes(String(raw.side)))throw new Error('Choose two workspace widgets and their relative side.');
    return {revision:value.snapshotRevision,action:{type,ids:[ids[0],ids[1]],side:raw.side as LinkSide}};
  }
  if(type==='unlink_widget'){
    if(!onlyKeys('type','ids')||!Array.isArray(ids)||ids.length<1||ids.length>2||ids.some(id=>!validWidgetId(id))||new Set(ids).size!==ids.length)throw new Error('Choose one linked widget or both members of a linked pair.');
    return {revision:value.snapshotRevision,action:{type,ids:[...ids]}};
  }
  if (type === 'set_timer') {
    if (!onlyKeys('type','ids','seconds') || !Array.isArray(ids) || ids.length !== 1 || !validWidgetId(ids[0])
      || !Number.isSafeInteger(raw.seconds) || (raw.seconds as number) < 1 || (raw.seconds as number) > 31536000) throw new Error('Choose one timer widget and a duration from one second to one year.');
    return {revision:value.snapshotRevision,action:{type,ids:[ids[0]],seconds:raw.seconds as number}};
  }
  if (type === 'control_timer') {
    if (!onlyKeys('type','ids','operation') || !Array.isArray(ids) || ids.length !== 1 || !validWidgetId(ids[0])
      || !['pause','resume','reset'].includes(String(raw.operation))) throw new Error('Choose one timer and pause, resume, or reset it.');
    return {revision:value.snapshotRevision,action:{type,ids:[ids[0]],operation:raw.operation as 'pause'|'resume'|'reset'}};
  }
  if (type === 'set_ui_visibility') {
    if (!onlyKeys('type','ids','enabled') || !Array.isArray(ids) || ids.length !== 1
      || !['sidebar','apps-bar'].includes(String(ids[0])) || typeof raw.enabled !== 'boolean') throw new Error('Choose the formā sidebar or Apps bar and set its visibility.');
    return {revision:value.snapshotRevision,action:{type,ids:[ids[0] as 'sidebar'|'apps-bar'],enabled:raw.enabled}};
  }
  if (type === 'create_note_document') {
    if (!onlyKeys('type','ids','title','text') || !Array.isArray(ids) || ids.length !== 1 || !validWidgetId(ids[0])
      || typeof raw.title !== 'string' || !raw.title.trim() || raw.title.length > 60
      || !Object.hasOwn(raw, 'text')
      || raw.text !== null && (typeof raw.text !== 'string' || raw.text.length > 12000)) throw new Error('Choose one Notes widget, a title up to 60 characters, and note text or null up to 12,000 characters.');
    return {revision:value.snapshotRevision,action:{type,ids:[ids[0]],title:raw.title.trim(),...(typeof raw.text === 'string' ? {text:raw.text} : {})}};
  }
  throw new Error('This action is not available to the agent tool.');
}

function freezeSafeAction(action: SafeWorkspaceAction): Readonly<SafeWorkspaceAction> {
  return Object.freeze({...action,ids:Object.freeze([...action.ids])}) as Readonly<SafeWorkspaceAction>;
}

function cloneSafeAction(action: Readonly<SafeWorkspaceAction>): SafeWorkspaceAction {
  return {...action,ids:[...action.ids]} as SafeWorkspaceAction;
}

function parseAddWidgetInput(input: unknown): string {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected an add Notes widget request.');
  const value = input as Record<string, unknown>;
  if (Object.keys(value).some(key => key !== 'widgetType' && key !== 'snapshotRevision')
    || value.widgetType !== 'notes'
    || typeof value.snapshotRevision !== 'string'
    || !value.snapshotRevision
    || value.snapshotRevision.length > 256) {
    throw new Error('Only one Notes widget can be proposed using a revision from the latest workspace inspection.');
  }
  return value.snapshotRevision;
}

function failed(error: string, mutation: 'none' | 'unknown' = 'none'): AgentToolExecution {
  return { status: 'failed', mutation, error };
}

function message(error: unknown): string { return error instanceof Error ? error.message : String(error); }
