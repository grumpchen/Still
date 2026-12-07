import type { Workspace } from '../domain/workspaces.ts';

const focusedFiles = new Map<string, string>();
const lastFocusedWidget = new Map<string, string>();

export function recordWorkspaceWidgetFocus(workspaceId:string,widgetId:string,isFiles:boolean){
  lastFocusedWidget.set(workspaceId,widgetId);
  if(isFiles)focusFilesView(workspaceId,widgetId);
}

export function currentWorkspaceWidget(workspace:Workspace){
  return workspace.widgets.find(widget=>widget.id===lastFocusedWidget.get(workspace.id)&&!widget.minimized);
}

export function focusFilesView(workspaceId: string, widgetId: string) {
  focusedFiles.set(workspaceId, widgetId);
}

/** The page with the most visible area in the active PDF viewer. */
export function visiblePdfPage(view:HTMLElement):number|undefined{
  const scroller=view.querySelector('.pdf-keyword-view');
  if(!scroller)return;
  const viewport=scroller.getBoundingClientRect();
  let mostVisible=0,current:number|undefined;
  for(const page of scroller.querySelectorAll<HTMLElement>('[data-pdf-page]')){
    const bounds=page.getBoundingClientRect(),number=Number(page.dataset.pdfPage);
    const height=Math.min(viewport.bottom,bounds.bottom)-Math.max(viewport.top,bounds.top);
    const width=Math.min(viewport.right,bounds.right)-Math.max(viewport.left,bounds.left);
    if(height>0&&width>0&&height*width>mostVisible&&Number.isInteger(number)&&number>0){
      mostVisible=height*width;
      current=number;
    }
  }
  return current;
}

export function currentFilesView(workspace: Workspace, selectedIds: string[] = []) {
  const visibleViews = Array.from(document.querySelectorAll<HTMLElement>(
    '.workspace-surface:not([hidden]) .files-widget[data-files-location]',
  ));
  const candidates = visibleViews.flatMap(view => {
    const card = view.closest<HTMLElement>('.canvas-card:not(.widget-minimized)');
    const widgetId = card?.dataset.widgetId;
    const folder = view.dataset.filesLocation;
    if (widgetId === undefined || folder === undefined) return [];
    const widget = workspace.widgets.find(item => item.id === widgetId && item.type === 'files');
    if (!widget || widget.fileKey) return [];
    const pdfPage=view.dataset.filesSelected?visiblePdfPage(view):undefined;
    return [{
      widgetId, folder, folderName: view.dataset.filesRoot ?? '',
      selectedFile: view.dataset.filesSelected,
      onlyFile: view.dataset.filesOnly,
      ...(pdfPage===undefined?{}:{pdfPage}),
    }];
  });
  const selected = candidates.filter(view => selectedIds.includes(view.widgetId));
  if (selected.length === 1) return selected[0];
  if (selected.length > 1 || workspace.widgets.some(widget => widget.type === 'files' && selectedIds.includes(widget.id))) return undefined;
  return candidates.find(view => view.widgetId === focusedFiles.get(workspace.id))
    ?? (candidates.length === 1 ? candidates[0] : undefined);
}

const polite = /^(?:(?:please|(?:can|could|would) (?:you|u))\s+)+/i;

export function isFilesLocationQuestion(input: string) {
  const prompt = input.trim().replace(polite, '').replace(/[.!?。？！]+$/, '').replace(/\s+/g, ' ');
  if(!/\bfiles\b|文件夹|目录|文件/i.test(prompt))return false;
  return /^(?:(?:what|which) (?:page|folder|directory|file) (?:am i (?:on|in|viewing)|is (?:open|this))|where am i)(?: (?:in|on) (?:the )?files(?: widget)?)?$/i.test(prompt)
    || /^(?:请问\s*)?(?:我)?(?:现在|当前)?(?:在|打开的是|正在查看)?\s*(?:Files\s*(?:组件)?(?:里|中|的)?\s*)?(?:哪个|哪一)(?:文件夹|目录|页面|页|文件)$/i.test(prompt);
}

export function currentFileRequest(input: string) {
  const prompt = input.trim().replace(polite, '').replace(/[。?？]$/, '').trim();
  const rename = prompt.match(/^(?:rename (?:this|the selected|the current) file|(?:把)?(?:这个|当前|选中的)文件(?:重命名|改名))(?:\s*(?:to\s+|为|成)\s*(.+))?$/i);
  const renameZh = prompt.match(/^(?:请)?(?:重命名|改名)(?:这个|当前|选中的)文件(?:\s*(?:为|成)\s*(.+))?$/);
  if (rename || renameZh) return { kind: 'rename' as const, name: (rename ?? renameZh)?.[1]?.trim() };
  const create = prompt.match(/^(?:add|create|make) (?:one |an? )?(?:(?:md|markdown|txt|text) file(?: (?:named|called|and name it) (.+?))?|[“"']?([^\r\n/\\]+?\.(?:md|txt))[”"']?)(?: (?:here|in (?:the )?current (?:page(?: of (?:the )?files widget)?|folder|directory)))?$/i);
  if (create) {
    const extension = /^(?:add|create|make) (?:one |an? )?(?:txt|text) file\b/i.test(prompt) ? 'txt' : 'md';
    const name = (create[1] ?? create[2])?.trim().replace(/^[“"']|[”"']$/g, '') || 'Untitled';
    return { kind: 'create' as const, name: name.includes('.') ? name : `${name}.${extension}` };
  }
  const createZh = prompt.match(/^(?:请)?(?:在(?:当前目录|当前文件夹|这里))?(?:新建|创建)(?:一个)?\s*(Markdown|MD|TXT|文本)\s*文件(?:\s*(?:叫|命名为)\s*(.+))?$/i);
  if (createZh) {
    const extension = /^(?:TXT|文本)$/i.test(createZh[1]) ? 'txt' : 'md';
    const name = createZh[2]?.trim().replace(/^[“"']|[”"']$/g, '') || 'Untitled';
    return { kind: 'create' as const, name: name.includes('.') ? name : `${name}.${extension}` };
  }
  return undefined;
}
