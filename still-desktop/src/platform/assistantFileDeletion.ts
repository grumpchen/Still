import type { FileEntry } from './files.ts';

export function fileDeletionArgument(request: string): string | undefined {
  return request.trim().match(/^(?:please\s+|(?:can|could|would) you\s+)?(?:delete|remove)\s+([^\r\n]+)$/i)?.[1]
    ?? request.trim().match(/^(?:请)?(?:删除|删掉|移除)\s*(.+)$/)?.[1];
}

export function fileNameAnswer(answer: string): string | undefined {
  const name = answer.trim().replace(/^(?:the file|the one named)\s+/i, '').replace(/^["“\x60]|["”\x60]$/g, '');
  if (name.length > 120 || /[/\\:"<>|?*\r\n]/.test(name) || name === '.' || name === '..') return;
  return /\.[\p{L}\p{N}_-]+$/u.test(name) ? name : undefined;
}

export function resolveFileDeletion(
  entries: readonly FileEntry[],
  argument: string,
  allowInference: boolean,
  truncated: boolean,
): FileEntry | undefined {
  const requested = argument.trim().replace(/[.。！!]$/, '').replace(/^the file\s+/i, '').replace(/^["“\x60]|["”\x60]$/g,'');
  if (!requested || /[/\\]/.test(requested)) return;
  const normalized = requested.toLowerCase();
  const files = entries.filter(entry => !entry.directory && !entry.blocked);
  const exact = files.filter(entry => entry.name.toLowerCase() === normalized);
  if (exact.length === 1) return exact[0];
  if (exact.length || truncated || !allowInference || requested.includes('.')) return;
  const matches = files.filter(entry => {
    const dot = entry.name.lastIndexOf('.');
    return dot > 0 && entry.name.slice(0, dot).toLowerCase() === normalized;
  });
  return matches.length === 1 ? matches[0] : undefined;
}
