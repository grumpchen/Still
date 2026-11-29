export type RepeatRequest = {kind:'interval';prompt:string;intervalMs:number;durationMs?:number;count:number;unit:'seconds'|'minutes'|'hours'};
export type EventRequest = {kind:'click'|'open';prompt:string;target:string};
export type AutomaticRequest = RepeatRequest|EventRequest;

const counts=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
const units={second:1,minute:60,hour:3600} as const;
const cadence=/^(.+?)\s+every\s+(\d{1,6}|[a-z]+)\s+(seconds?|secs?|minutes?|mins?|hours?|hrs?)(?:\s+for\s+(\d{1,6}|[a-z]+)\s+(seconds?|secs?|minutes?|mins?|hours?|hrs?))?[.!]?$/is;

export function parseRepeatRequest(draft:string):RepeatRequest|undefined{
  const text=draft.trim();
  if(/^(?:(?:explain|tell me) (?:how|what|when|why) |how|what|when|why|who|which|is|does|do|don't|never|stop)\b/i.test(text)||text.endsWith('?')&&!/^can you\b/i.test(text))return;
  const match=text.replace(/\?$/,'').match(cadence);
  if(!match)return;
  const [,instruction,quantity,rawUnit,length,lengthUnit]=match;
  const normalizeUnit=(value:string):keyof typeof units=>value.toLowerCase().startsWith('s')?'second':value.toLowerCase().startsWith('m')?'minute':'hour';
  const unit=normalizeUnit(rawUnit);
  const count=/^\d/.test(quantity)?Number(quantity):counts.indexOf(quantity.toLowerCase());
  if(count<0)return;
  const intervalMs=count*units[unit]*1000;
  const durationCount=length?( /^\d/.test(length)?Number(length):counts.indexOf(length.toLowerCase())):undefined;
  const durationMs=durationCount===undefined?undefined:durationCount*units[normalizeUnit(lengthUnit)]*1000;
  return {kind:'interval',prompt:instruction.trim(),intervalMs,...(durationMs===undefined?{}:{durationMs}),count,unit:`${unit}s`};
}

export function parseAutomaticRequest(draft:string):AutomaticRequest|undefined{
  const text=draft.trim();
  const active=text.match(/^(?:when|whenever|if)\s+(?:i|you)\s+(click|open)\s+(?:on\s+)?(.+?)[,，]\s*(.+)$/is);
  const passive=text.match(/^(?:when|whenever|if)\s+(.+?)\s+is\s+(open(?:ed)?|clicked)[,，]\s*(.+)$/is);
  if(!active&&!passive)return parseRepeatRequest(text);
  const [kind,label,prompt]=active?active.slice(1):[passive![2],passive![1],passive![3]];
  const target=label.trim().replace(/^(?:["“]|@)|["”]$/g,'').trim();
  if(!target||!prompt.trim())return;
  return {kind:kind.toLowerCase().startsWith('open')?'open':'click',target,prompt:prompt.trim()};
}

export function matchesAutomaticTarget(label:string,target:string):boolean{
  const normalize=(value:string)=>value.trim().replace(/\s+/g,' ').toLocaleLowerCase();
  return normalize(label)===normalize(target);
}

export function isStopRepeatRequest(draft:string):boolean{
  return /^(?:please\s+)?stop (?:repeating|watching|(?:the )?automation|(?:the )?automatic (?:task|checks?)|(?:the )?recurring (?:task|checks?))[.!]?$/i.test(draft.trim());
}
