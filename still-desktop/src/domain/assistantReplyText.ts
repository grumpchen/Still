function envelopeText(text: string): string | undefined {
  const candidate = text.trim();
  if (!candidate.startsWith('{') || !candidate.endsWith('}')) return;
  try {
    const value = JSON.parse(candidate);
    if (typeof value?.reply === 'string'
      && ['chat', 'clarification', 'workspace_action', 'layout'].includes(value.intent)
      && Object.hasOwn(value, 'layout') && Array.isArray(value.actions)) {
      return value.reply.trim();
    }
  } catch {
    // Ordinary prose and code are valid chat text.
  }
}

/** Clean display text only. The surrounding response owns all action fields. */
export function assistantReplyText(text: string): string {
  const asText = envelopeText(text);
  if (asText !== undefined) return asText;

  const withoutFences = text.replace(/(?:^|\n)[ \t]*```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```(?=[ \t]*(?:\r?\n|$))/gi,
    (block, contents: string, offset: number) => {
      const reply = envelopeText(contents);
      if (reply === undefined) return block;
      if (!reply || text.slice(0, offset).trimEnd().endsWith(reply)) return '';
      return (offset === 0 ? '' : '\n') + reply;
    });
  const starts = [...withoutFences.matchAll(/(?:^|\n)[ \t]*(?=\{)/g)];
  for (const match of starts) {
    const offset = match.index! + match[0].length;
    const reply = envelopeText(withoutFences.slice(offset));
    if (reply === undefined) continue;
    const prefix = withoutFences.slice(0, match.index).trimEnd();
    if (!prefix) return reply;
    if (!reply || prefix.endsWith(reply)) return prefix;
    return prefix + '\n\n' + reply;
  }
  return withoutFences;
}
