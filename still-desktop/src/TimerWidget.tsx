import {useEffect,useRef,useState} from 'react';
import type {KeyboardEvent,WheelEvent} from 'react';
import type {WidgetInstance} from './domain/workspaces.ts';
import {useLocale,useT} from './localization.tsx';

interface TimerWidgetProps {
 widget:WidgetInstance;
 variant:'focus'|'clock';
 workspaceActive?:boolean;
 update:(patch:Partial<WidgetInstance>)=>void;
 notify:(message:string)=>void;
}

const pad=(value:number)=>String(value).padStart(2,'0');

export default function TimerWidget({widget,variant,workspaceActive=true,update,notify}:TimerWidgetProps){
 const t=useT(),zh=useLocale()==='zh-CN';
 const alarmArmed=!!widget.end&&widget.alarmEnd===widget.end;
 const [alarmMode,setAlarmMode]=useState(alarmArmed);
 const [alarmTime,setAlarmTime]=useState(()=>{
  const date=new Date(alarmArmed?widget.end!:Date.now()+60_000);
  return pad(date.getHours())+':'+pad(date.getMinutes());
 });
 function armAlarm(){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(alarmTime))return;
  const now=new Date(),target=new Date(now),[hours,minutes]=alarmTime.split(':').map(Number);
  target.setHours(hours,minutes,0,0);
  if(target<=now)target.setDate(target.getDate()+1);
  const end=target.getTime();
  update({end,alarmEnd:end});
 }

 const [now,setNow]=useState(Date.now());
 const [selected,setSelected]=useState(widget.remaining);
 const completedEnd=useRef<number|null>(null);
 useEffect(()=>{
  if(!widget.end)return;
  setNow(Date.now());
  const interval=setInterval(()=>setNow(Date.now()),1000);
  return()=>clearInterval(interval);
 },[widget.end]);
 const remaining=widget.end?Math.max(0,Math.ceil((widget.end-now)/1000)):widget.remaining;
 useEffect(()=>{if(!widget.end)setSelected(widget.remaining)},[widget.end,widget.remaining]);
 useEffect(()=>{
  if(variant==='focus'&&widget.end&&!alarmArmed&&remaining===0&&completedEnd.current!==widget.end){
   completedEnd.current=widget.end;
   window.dispatchEvent(new CustomEvent('still-timer-finished',{detail:{widgetId:widget.id}}));
   update({end:null,remaining:0});
   notify(variant==='focus'?t('focusComplete'):t('clockTimerComplete'));
  }
 },[remaining,widget.end,alarmArmed,variant,update,notify,t]);

 const running=!!widget.end;
 const showAlarm=variant==='focus'&&(alarmArmed||alarmMode&&!running);
 const stopwatchRunning=variant==='clock'&&typeof widget.clockStopwatchStartedAt==='number';
 const stopwatchElapsed=(widget.clockStopwatchElapsed??0)+(stopwatchRunning?Math.max(0,Math.floor((now-widget.clockStopwatchStartedAt!)/1000)):0);
 const maxHour=showAlarm?23:12;
 const countdownRunning=running&&!showAlarm;
 const hours=showAlarm?Number(alarmTime.slice(0,2)):countdownRunning?Math.floor(remaining/3600):Math.min(12,Math.floor(selected/3600));
 const minutes=showAlarm?Number(alarmTime.slice(3)):countdownRunning?Math.floor(remaining%3600/60):Math.floor(selected%3600/60);
 const secondsPart=showAlarm?0:countdownRunning?remaining%60:Math.floor(selected%60);
 const duration=Math.max(0,selected);
 function setPart(next:number,unit:'hour'|'minute'|'second'){
  if(showAlarm){
   setAlarmTime(pad(unit==='hour'?Math.max(0,Math.min(maxHour,next)):hours)+':'+pad(unit==='minute'?Math.max(0,Math.min(59,next)):minutes));
   return;
  }
  const nextHours=unit==='hour'?Math.max(0,Math.min(12,next)):hours;
  const nextMinutes=unit==='minute'?Math.max(0,Math.min(59,next)):minutes;
  const nextSeconds=unit==='second'?Math.max(0,Math.min(59,next)):secondsPart;
  setSelected(nextHours*3600+nextMinutes*60+nextSeconds);
 }
 function handlePickerWheel(event:WheelEvent<HTMLDivElement>,unit:'hour'|'minute'|'second'){
  if(running||event.deltaY===0)return;
  event.preventDefault();
  const currentValue=unit==='hour'?hours:unit==='minute'?minutes:secondsPart;
  setPart(currentValue+(event.deltaY>0?1:-1),unit);
 }
 function handlePickerKeyDown(event:KeyboardEvent<HTMLDivElement>,unit:'hour'|'minute'|'second'){
  if(running)return;
  const currentValue=unit==='hour'?hours:unit==='minute'?minutes:secondsPart;
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();
   setPart(currentValue+(event.key==='ArrowDown'?1:-1),unit);
  }else if(event.key==='PageDown'||event.key==='PageUp'){
   event.preventDefault();
   setPart(currentValue+(event.key==='PageDown'?5:-5),unit);
  }else if(event.key==='Home'){
   event.preventDefault();
   setPart(0,unit);
  }else if(event.key==='End'){
   event.preventDefault();
   setPart(unit==='hour'?maxHour:59,unit);
  }
 }
 function cancelSelection(){setSelected(widget.end?remaining:widget.remaining)}
 function toggleTimer(){
  if(widget.end){update({end:null,remaining});completedEnd.current=null;return}
  const seconds=duration||1500;
  update({remaining:seconds,end:Date.now()+seconds*1000});
 }
 function reset(){completedEnd.current=null;setSelected(1500);update({end:null,remaining:1500})}
 function toggleStopwatch(){
  if(stopwatchRunning)update({clockStopwatchElapsed:stopwatchElapsed,clockStopwatchStartedAt:null});
  else update({clockStopwatchStartedAt:Date.now()});
 }
 function resetStopwatch(){update({clockStopwatchElapsed:0,clockStopwatchStartedAt:null})}
 const displayed=running?remaining:duration;
 const displayHours=Math.floor(displayed/3600),displayMinutes=Math.floor(displayed%3600/60),displaySeconds=displayed%60;
 function pickerValues(unit:'hour'|'minute'|'second'){
  const value=unit==='hour'?hours:unit==='minute'?minutes:secondsPart;
  if(countdownRunning&&unit!=='hour')return Array.from({length:5},(_,index)=>(value+index-2+60)%60);
  return Array.from({length:5},(_,index)=>value+index-2).filter(mark=>mark>=0&&mark<=(unit==='hour'?maxHour:59));
 }
 function valuePicker(unit:'hour'|'minute'|'second'){
  const value=unit==='hour'?hours:unit==='minute'?minutes:secondsPart;
  const label=unit==='hour'?t('timerHour'):unit==='minute'?t('timerMinuteShort'):t('timerSecondsShort');
  return <div className="timer-value-column"><span className="timer-value-label">{label}</span><div className="timer-value-wheel" data-countdown-running={countdownRunning||undefined} role="listbox" tabIndex={running?-1:0} aria-label={unit==='hour'?t('timerHours'):unit==='minute'?t('timerMinutes'):t('timerSecondsShort')} aria-disabled={running} onWheel={event=>handlePickerWheel(event,unit)} onKeyDown={event=>handlePickerKeyDown(event,unit)}>
   {pickerValues(unit).map(mark=>{
    const distance=Math.abs(mark-value);
    const accessibleLabel=unit==='hour'?t('setTimerHour').replace('{count}',String(mark)).replace('(s)',mark===1?'':'s'):unit==='minute'?t('setTimerMinutes').replace('{count}',pad(mark)):`${pad(mark)} ${t('timerSecondsShort')}`;
    return <button key={`${unit}-${mark}-${countdownRunning&&mark===value?`current-${value}`:''}`} type="button" role="option" aria-label={accessibleLabel} aria-selected={mark===value} className="timer-value-option" data-distance={distance} disabled={running} onClick={()=>setPart(mark,unit)}>{unit==='hour'?String(mark):pad(mark)}</button>;
   })}
  </div></div>;
 }
 function stopwatchColumn(unit:'hour'|'minute'|'second',value:number,label:string){
  const limit=unit==='hour'?100:60,current=unit==='hour'?value%limit:value%limit;
  const values=Array.from({length:5},(_,index)=>(current+index-2+limit)%limit);
  return <div className="timer-value-column stopwatch-column" key={unit} aria-label={label}><span className="timer-value-label">{label}</span><div className="timer-value-wheel stopwatch-value-wheel" role="list" aria-label={`${label}: ${pad(current)}`}>
   {values.map((mark,index)=>{const distance=index-2;return <span key={`${unit}-${mark}-${index}`} className="timer-value-option" data-distance={Math.abs(distance)} aria-current={distance===0?'time':undefined}>{pad(mark)}</span>})}
  </div></div>;
 }

 const modeButton=variant==='focus'&&!running&&<button type="button" onClick={()=>setAlarmMode(!showAlarm)}>{showAlarm?(zh?'倒计时':'Timer'):(zh?'闹钟':'Alarm')}</button>;

 return <div className={`card-body timer-widget timer-widget-${variant}`}>
  <div className="timer-widget-top"><span>{variant==='focus'?t('focusSession'):t('clockTimer')}</span><span>{showAlarm?(alarmArmed?(zh?'已设置':'Armed'):(zh?'设置时间':'Set alarm time')):running?t('timerRunning'):t('timerSetDuration')}</span>{modeButton}</div>
  <div className="timer-duration-editor" role="group" aria-label={t('setTimerDuration')} aria-disabled={running}>
   <div className="timer-duration-readout" aria-live="polite"><strong>{showAlarm?alarmTime:pad(displayHours)+':'+pad(displayMinutes)}</strong><span>{showAlarm?(zh?'闹钟':'Alarm'):running?pad(displaySeconds)+' '+t('timerSecondsShort'):variant==='focus'?t('focusLabel'):t('timerLabel')}</span></div>
   {valuePicker('hour')}
   {valuePicker('minute')}
   {variant==='focus'&&!showAlarm&&valuePicker('second')}
   <span className="timer-wheel-hint" aria-hidden="true">{t('timerScrollHint')}</span>
  </div>
  <div className="timer-widget-actions">
   {variant==='focus'&&<button type="button" onClick={()=>showAlarm?alarmArmed?update({end:null,alarmEnd:null}):setAlarmMode(false):cancelSelection()} disabled={running&&!alarmArmed}>{t('cancel')}</button>}
   {variant==='focus'&&showAlarm&&<button type="button" className="timer-set-button" onClick={armAlarm} disabled={running}>{zh?'设置闹钟':'Set alarm'}</button>}
   <button type="button" className="timer-start-button" onClick={showAlarm?armAlarm:toggleTimer} disabled={alarmArmed}>{running?t('pauseTimer'):t('startTimer')}</button>
   <button type="button" className="timer-reset-button" onClick={()=>showAlarm?setAlarmTime('07:00'):reset()} disabled={alarmArmed}>{t('resetTimer')}</button>
  </div>
  {variant==='clock'&&<section className="clock-stopwatch" aria-label={zh?'秒表':'Stopwatch'}>
   <div className="clock-stopwatch-heading"><span>{zh?'秒表':'Stopwatch'}</span><span>{stopwatchRunning?t('timerRunning'):''}</span></div>
   <div className="clock-stopwatch-columns" aria-live="off">
    {stopwatchColumn('hour',Math.floor(stopwatchElapsed/3600),'H')}
    {stopwatchColumn('minute',Math.floor(stopwatchElapsed%3600/60),'MIN')}
    {stopwatchColumn('second',stopwatchElapsed%60,'SEC')}
   </div>
   <div className="clock-stopwatch-actions">
    <button type="button" className="timer-start-button" onClick={toggleStopwatch}>{stopwatchRunning?t('pauseTimer'):t('startTimer')}</button>
    <button type="button" className="timer-reset-button" onClick={resetStopwatch} disabled={stopwatchElapsed===0&&!stopwatchRunning}>{t('resetTimer')}</button>
   </div>
  </section>}
 </div>;
}
