export const volumeQuestions={en:'What system volume level would you like? Give a percentage from 0 to 100.', 'zh-CN':'系统音量要调到多少？请给出 0 到 100 的百分比。'} as const;

export function isAssistantVolumeQuestion(text:string):boolean{
 const question=text.trim();
 return Object.values(volumeQuestions).some(value=>value===question)
  || /^(?:sure[ ,!.—-]+\s+)?(?:what|which) (?:system |windows )?volume (?:level |percentage )?(?:would you like|should i set|do you want)\?(?:\s+(?:give|please give|enter|please enter).*)?$/i.test(question);
}

type VolumeRequest={kind:'clarification'}|{kind:'set';percent:number};

const command=/^(?:(?:please|can you|could you|would you|will you)\s+)*(?:set|adjust|change|turn (?:up|down)|raise|lower)\s+(?:(?:the|my|windows)\s+)*(?:system\s+)?volume(?:\s+to\s+([+-]?\d+(?:\.\d+)?)\s*(?:%|percent)?)?(?:\s+please)?[.!?]*$/i;

export function assistantVolumeRequest(text:string,waitingForLevel=false):VolumeRequest|null{
 const match=command.exec(text.trim())??/^(?:请)?(?:把)?(?:电脑|Windows)?(?:系统)?音量(?:调|设|设置|改)(?:到|为|成)\s*(\d+)\s*[%％]?[。！？]?$/i.exec(text.trim())??(waitingForLevel?/^(?:to\s+)?([+-]?\d+(?:\.\d+)?)\s*(?:%|percent)?(?:\s+please)?[.!?]*$/i.exec(text.trim()):null);
 if(!match)return /^(?:请)?(?:帮我)?(?:调一下|调整|调节)(?:电脑|系统)?音量[。！？]?$/.test(text.trim())?{kind:'clarification'}:null;
 const percent=match[1]===undefined?NaN:Number(match[1]);
 return Number.isInteger(percent)&&percent>=0&&percent<=100?{kind:'set',percent}:{kind:'clarification'};
}
