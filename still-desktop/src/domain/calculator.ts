export type AngleMode='DEG'|'RAD';

const FUNCTIONS=new Set(['sin','cos','tan','asin','acos','atan','log','ln','sqrt','abs','exp']);

function toRadians(value:number,angle:AngleMode){return angle==='DEG'?value*Math.PI/180:value}
function fromRadians(value:number,angle:AngleMode){return angle==='DEG'?value*180/Math.PI:value}

function factorial(value:number):number{
 if(!Number.isInteger(value)||value<0||value>170)throw new Error('Factorial needs a whole number from 0 to 170.');
 let result=1;for(let index=2;index<=value;index++)result*=index;return result;
}

function applyFunction(name:string,argument:number,angle:AngleMode):number{
 switch(name){
  case 'sin':return Math.sin(toRadians(argument,angle));
  case 'cos':return Math.cos(toRadians(argument,angle));
  case 'tan':return Math.tan(toRadians(argument,angle));
  case 'asin':return fromRadians(Math.asin(argument),angle);
  case 'acos':return fromRadians(Math.acos(argument),angle);
  case 'atan':return fromRadians(Math.atan(argument),angle);
  case 'log':return Math.log10(argument);
  case 'ln':return Math.log(argument);
  case 'sqrt':return Math.sqrt(argument);
  case 'abs':return Math.abs(argument);
  case 'exp':return Math.exp(argument);
  default:throw new Error('Unknown function "'+name+'".');
 }
}

/** Recursive-descent parser so calculator text is never evaluated as JavaScript. */
class ExpressionParser{
 private index=0;
 constructor(private readonly input:string,private readonly angle:AngleMode,private readonly answer:number){}
 parse(){const value=this.expression();this.skipSpace();if(this.index<this.input.length)throw new Error('Unexpected "'+this.input[this.index]+'".');return value}
 private skipSpace(){while(this.index<this.input.length&&/\s/.test(this.input[this.index]!))this.index++}
 private peek(){this.skipSpace();return this.input[this.index]??''}
 private expression():number{
  let value=this.term();
  for(;;){const char=this.peek();if(char!=='+'&&char!=='-')break;this.index++;const right=this.term();value=char==='+'?value+right:value-right}
  return value;
 }
 private term():number{
  let value=this.unary();
  for(;;){
   const char=this.peek();
   if(char==='*'||char==='/'){this.index++;const right=this.unary();value=char==='*'?value*right:value/right}
   else if(this.startsValue(char))value*=this.unary();
   else break;
  }
  return value;
 }
 private unary():number{
  const char=this.peek();
  if(char==='+'||char==='-'){this.index++;const value=this.unary();return char==='-'?-value:value}
  return this.power();
 }
 private power():number{
  let value=this.postfix();
  if(this.peek()==='^'){this.index++;value=Math.pow(value,this.unary())}
  return value;
 }
 private postfix():number{
  let value=this.primary();
  for(;;){const char=this.peek();if(char==='!'){this.index++;value=factorial(value)}else if(char==='%'){this.index++;value/=100}else break}
  return value;
 }
 private primary():number{
  this.skipSpace();
  const char=this.input[this.index];
  if(char===undefined)throw new Error('The expression is incomplete.');
  if(char==='('){this.index++;const value=this.expression();if(this.peek()!==')')throw new Error('Missing closing parenthesis.');this.index++;return value}
  if(char==='π'){this.index++;return Math.PI}
  if(/[0-9.]/.test(char)){
   const match=/^(?:\d+(?:\.\d*)?|\.\d+)/.exec(this.input.slice(this.index));
   if(!match)throw new Error('Invalid number.');
   this.index+=match[0].length;return Number(match[0]);
  }
  if(/[a-zA-Z]/.test(char)){
   const match=/^[a-zA-Z]+/.exec(this.input.slice(this.index));
   if(!match)throw new Error('Invalid name.');
   const name=match[0];this.index+=name.length;
   if(name==='Ans'||name==='ans')return this.answer;
   if(name==='pi')return Math.PI;
   if(name==='e')return Math.E;
   if(!FUNCTIONS.has(name))throw new Error('Unknown name "'+name+'".');
   if(this.peek()==='('){
    this.index++;const argument=this.expression();
    if(this.peek()!==')')throw new Error('Missing closing parenthesis.');
    this.index++;return applyFunction(name,argument,this.angle);
   }
   return applyFunction(name,this.unary(),this.angle);
  }
  throw new Error('Unexpected "'+char+'".');
 }
 private startsValue(char:string):boolean{return char!==''&&(/[0-9.]/.test(char)||char==='('||char==='π'||/[a-zA-Z]/.test(char))}
}

export function calculate(source:string,angle:AngleMode,answer=0):number{
 return new ExpressionParser(source,angle,answer).parse();
}

export function formatNumber(value:number):string{
 if(!Number.isFinite(value))return'Error';
 if(value===0)return'0';
 const rounded=Number(value.toPrecision(12)),absolute=Math.abs(rounded);
 if(absolute>=1e12||absolute<1e-9)return rounded.toExponential(8).replace(/\.?0+e/,'e').replace('e+','e');
 return String(rounded);
}

export function prettyExpression(source:string):string{
 return source.replace(/sqrt\(/g,'√(').replace(/pi/g,'π').replace(/\*/g,'×').replace(/\//g,'÷').replace(/-/g,'−');
}
