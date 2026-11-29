export type RepeatRequest = {prompt:string;intervalMs:number;count:number;unit:'seconds'|'minutes'|'hours'};

const counts=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
const units={second:1,minute:60,hour:3600} as const;
const cadence=/^(.+?)\s+every\s+(\d{1,6}|[a-z]+)\s+(second|minute|hour)s?[.!]?$/is;

export function parseRepeatRequest(draft:string):RepeatRequest|undefined{
  const text=draft.trim();
  if(/^(?:(?:explain|tell me) (?:how|what|when|why) |how|what|when|why|who|which|is|does|do|don't|never|stop)\b/i.test(text)||text.endsWith('?')&&!/^can you\b/i.test(text))return;
  const match=text.replace(/\?$/,'').match(cadence);
  if(!match)return;
  const [,instruction,quantity,rawUnit]=match;
  const unit=rawUnit.toLowerCase() as keyof typeof units;
  const count=/^\d/.test(quantity)?Number(quantity):counts.indexOf(quantity.toLowerCase());
  if(count<0)return;
  const intervalMs=count*units[unit]*1000;
  return {prompt:instruction.trim(),intervalMs,count,unit:`${unit}s`};
}

export function isStopRepeatRequest(draft:string):boolean{
  return /^(?:please\s+)?stop (?:repeating|(?:the )?automatic (?:task|checks?)|(?:the )?recurring (?:task|checks?))[.!]?$/i.test(draft.trim());
}
