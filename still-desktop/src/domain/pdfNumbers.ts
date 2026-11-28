export function scanPdfNumbers(text:string):Array<{raw:string;value:number;start:number;end:number}>{
 const pattern=/(?<![\w.])[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?(?:\s*\/\s*\d+)?(?!\w|\.\d)/g;
 const found:Array<{raw:string;value:number;start:number;end:number}>=[];
 for(const match of text.matchAll(pattern)){
  const raw=match[0],normalized=raw.replace(/,/g,'').replace(/\s/g,'');
  const [numerator,denominator]=normalized.split('/');
  const top=Number(numerator),bottom=denominator===undefined?1:Number(denominator),value=top/bottom;
  if(!Number.isFinite(value)||bottom===0)continue;
  found.push({raw,value,start:match.index!,end:match.index!+raw.length});
 }
 return found;
}

