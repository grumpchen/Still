import {useRef,useState,type KeyboardEvent} from 'react';
import type {WidgetProps} from './widgets.tsx';
import {useLocale} from './localization.tsx';
import {calculate,formatNumber,prettyExpression,type AngleMode} from './domain/calculator.ts';

type Key={label:string;aria?:string;className?:string;span?:number;run:()=>void};

const STARTS_ENTRY=/^(?:[0-9.]|\(|π|e$|Ans|sin\(|cos\(|tan\(|asin\(|acos\(|atan\(|log\(|ln\(|sqrt\(|abs\(|exp\()/;

export default function Fx570CalculatorWidget(_props:WidgetProps){
 const cn=useLocale()==='zh-CN';
 const root=useRef<HTMLDivElement>(null);
 const [expression,setExpression]=useState('');
 const [result,setResult]=useState('0');
 const [error,setError]=useState('');
 const [angle,setAngle]=useState<AngleMode>('DEG');
 const [memory,setMemory]=useState(0);
 const [lastAnswer,setLastAnswer]=useState(0);
 const [justEvaluated,setJustEvaluated]=useState(false);

 function insert(token:string){
  setError('');if(result==='Error')setResult('0');
  setExpression(current=>justEvaluated&&!STARTS_ENTRY.test(token)?formatNumber(lastAnswer)+token:(justEvaluated?token:current+token));
  setJustEvaluated(false);
 }
 function clear(){setExpression('');setResult('0');setError('');setJustEvaluated(false)}
 function removeLast(){setError('');if(result==='Error')setResult('0');setExpression(current=>current.slice(0,-1));setJustEvaluated(false)}
 function toggleSign(){
  setError('');if(result==='Error')setResult('0');setJustEvaluated(false);
  setExpression(current=>{
   const match=/(\d+\.?\d*)$/.exec(current);
   if(!match)return current?current+'-':'-';
   const start=match.index;
   if(start>0&&current[start-1]==='-')return current.slice(0,start-1)+current.slice(start);
   return current.slice(0,start)+'-'+current.slice(start);
  });
 }
 function equals(){
  const source=expression.trim();
  if(!source)return;
  try{
   const value=calculate(source,angle,lastAnswer);
   if(!Number.isFinite(value))throw new Error(cn?'结果超出范围。':'The result is out of range.');
   setLastAnswer(value);setResult(formatNumber(value));setError('');setJustEvaluated(true);
  }catch(reason){
   setResult('Error');setError(reason instanceof Error?reason.message:(cn?'无法计算。':'This expression could not be calculated.'));setJustEvaluated(false);
  }
 }
 function addMemory(sign:1|-1){setMemory(current=>current+sign*lastAnswer)}
 function recallMemory(){insert(formatNumber(memory))}
 function angleLabel(){return angle==='DEG'?(cn?'角度':'DEG'):(cn?'弧度':'RAD')}

 const keys:Key[][]=[
  [
   {label:angle,aria:cn?'切换角度单位':'Toggle angle unit',className:'fx570-mode',run:()=>setAngle(current=>current==='DEG'?'RAD':'DEG')},
   {label:'MC',aria:cn?'清除记忆':'Memory clear',run:()=>setMemory(0)},
   {label:'MR',aria:cn?'读取记忆':'Memory recall',run:recallMemory},
   {label:'M+',aria:cn?'加入记忆':'Add to memory',run:()=>addMemory(1)},
   {label:'M−',aria:cn?'从记忆中减去':'Subtract from memory',run:()=>addMemory(-1)},
  ],
  [
   {label:'sin',aria:cn?'正弦':'Sine',run:()=>insert('sin(')},
   {label:'cos',aria:cn?'余弦':'Cosine',run:()=>insert('cos(')},
   {label:'tan',aria:cn?'正切':'Tangent',run:()=>insert('tan(')},
   {label:'log',aria:cn?'常用对数':'Logarithm base 10',run:()=>insert('log(')},
   {label:'ln',aria:cn?'自然对数':'Natural logarithm',run:()=>insert('ln(')},
  ],
  [
   {label:'sin⁻¹',aria:cn?'反正弦':'Inverse sine',run:()=>insert('asin(')},
   {label:'cos⁻¹',aria:cn?'反余弦':'Inverse cosine',run:()=>insert('acos(')},
   {label:'tan⁻¹',aria:cn?'反正切':'Inverse tangent',run:()=>insert('atan(')},
   {label:'√',aria:cn?'平方根':'Square root',run:()=>insert('sqrt(')},
   {label:'x!',aria:cn?'阶乘':'Factorial',run:()=>insert('!')},
  ],
  [
   {label:'x²',aria:cn?'平方':'Square',run:()=>insert('^2')},
   {label:'xʸ',aria:cn?'乘方':'Power',run:()=>insert('^')},
   {label:'π',aria:cn?'圆周率':'Pi',run:()=>insert('π')},
   {label:'e',aria:cn?'自然常数':'Euler number',run:()=>insert('e')},
   {label:'1/x',aria:cn?'倒数':'Reciprocal',run:()=>insert('^-1')},
  ],
  [
   {label:'(',aria:cn?'左括号':'Open parenthesis',run:()=>insert('(')},
   {label:')',aria:cn?'右括号':'Close parenthesis',run:()=>insert(')')},
   {label:'%',aria:cn?'百分比':'Percent',run:()=>insert('%')},
   {label:'Ans',aria:cn?'上次结果':'Last answer',run:()=>insert('Ans')},
   {label:'AC',aria:cn?'全部清除':'All clear',className:'fx570-clear',run:clear},
  ],
  [
   {label:'7',aria:'7',run:()=>insert('7')},
   {label:'8',aria:'8',run:()=>insert('8')},
   {label:'9',aria:'9',run:()=>insert('9')},
   {label:'×',aria:cn?'乘':'Multiply',run:()=>insert('*')},
   {label:'÷',aria:cn?'除':'Divide',run:()=>insert('/')},
  ],
  [
   {label:'4',aria:'4',run:()=>insert('4')},
   {label:'5',aria:'5',run:()=>insert('5')},
   {label:'6',aria:'6',run:()=>insert('6')},
   {label:'+',aria:cn?'加':'Add',run:()=>insert('+')},
   {label:'−',aria:cn?'减':'Subtract',run:()=>insert('-')},
  ],
  [
   {label:'1',aria:'1',run:()=>insert('1')},
   {label:'2',aria:'2',run:()=>insert('2')},
   {label:'3',aria:'3',run:()=>insert('3')},
   {label:'.',aria:cn?'小数点':'Decimal point',run:()=>insert('.')},
   {label:'DEL',aria:cn?'删除上一个字符':'Delete last character',run:removeLast},
  ],
  [
   {label:'0',aria:'0',span:2,run:()=>insert('0')},
   {label:'±',aria:cn?'改变符号':'Change sign',run:toggleSign},
   {label:'=',aria:cn?'等于':'Equals',span:2,className:'fx570-equals',run:equals},
  ],
 ];

 function keyDown(event:KeyboardEvent<HTMLDivElement>){
  const target=event.target as HTMLElement;
  if(target.tagName==='BUTTON'&&(event.key==='Enter'||event.key===' '))return;
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  const key=event.key;
  if(/^[0-9]$/.test(key)){insert(key);event.preventDefault();return}
  if(key==='.'||key===','){insert('.');event.preventDefault();return}
  if(key==='+'){insert('+');event.preventDefault();return}
  if(key==='-'){insert('-');event.preventDefault();return}
  if(key==='*'||key==='x'||key==='X'){insert('*');event.preventDefault();return}
  if(key==='/'){insert('/');event.preventDefault();return}
  if(key==='^'){insert('^');event.preventDefault();return}
  if(key==='('||key===')'){insert(key);event.preventDefault();return}
  if(key==='%'){insert('%');event.preventDefault();return}
  if(key==='!'){insert('!');event.preventDefault();return}
  if(key==='Enter'||key==='='){equals();event.preventDefault();return}
  if(key==='Backspace'){removeLast();event.preventDefault();return}
  if(key==='Escape'||key==='Delete'){clear();event.preventDefault();return}
 }

 return <div ref={root} className="card-body fx570-widget" tabIndex={0} role="group" aria-label={cn?'fx-570 科学计算器':'fx-570 scientific calculator'} onKeyDown={keyDown}>
  <div className="fx570-display" onClick={()=>root.current?.focus()}>
   <div className="fx570-indicators"><span>{angleLabel()}</span>{memory!==0&&<span aria-label={cn?'记忆中有数值':'Memory contains a value'}>M</span>}<span className="fx570-model">fx-570</span></div>
   <div className="fx570-expression" aria-label={cn?'表达式':'Expression'}>{prettyExpression(expression)||'\u00a0'}</div>
   <div className={error?'fx570-result fx570-error':'fx570-result'} role="status" aria-live="polite">{error||result}</div>
  </div>
  <div className="fx570-keypad">
   {keys.map((row,rowIndex)=><div className="fx570-row" key={rowIndex}>{row.map(key=><button key={key.label} type="button" className={['fx570-key',key.className??''].filter(Boolean).join(' ')} style={key.span?{gridColumn:'span '+key.span}:undefined} aria-label={key.aria??key.label} onClick={key.run}>{key.label}</button>)}</div>)}
  </div>
 </div>;
}
