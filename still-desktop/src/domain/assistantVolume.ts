type VolumeRequest={kind:'clarification'}|{kind:'set';percent:number};

const command=/^(?:(?:please|can you|could you|would you|will you)\s+)*(?:set|adjust|change|turn (?:up|down)|raise|lower)\s+(?:(?:the|my|windows)\s+)*(?:system\s+)?volume(?:\s+to\s+([+-]?\d+(?:\.\d+)?)\s*(?:%|percent)?)?(?:\s+please)?[.!?]*$/i;

export function assistantVolumeRequest(text:string,waitingForLevel=false):VolumeRequest|null{
 const match=command.exec(text.trim())??(waitingForLevel?/^(?:to\s+)?([+-]?\d+(?:\.\d+)?)\s*(?:%|percent)?(?:\s+please)?[.!?]*$/i.exec(text.trim()):null);
 if(!match)return null;
 const percent=match[1]===undefined?NaN:Number(match[1]);
 return Number.isInteger(percent)&&percent>=0&&percent<=100?{kind:'set',percent}:{kind:'clarification'};
}
