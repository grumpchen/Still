import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantCommandExecutionCheck,assistantCommandExecutionDecision,isFastAssistantCommandActionSet,parseAssistantCommandExecutionDecision,rememberAssistantCommandExecutionDecision} from '../src/domain/assistantCommandExecution.ts';

test('the AI Command classifier fails closed unless the model returns one exact decision',()=>{
 assert.equal(parseAssistantCommandExecutionDecision('fast'),'fast');
 assert.equal(parseAssistantCommandExecutionDecision(' REVIEW\n'),'review');
 assert.equal(parseAssistantCommandExecutionDecision('fast because this looks easy'),null);
 assert.equal(parseAssistantCommandExecutionDecision('maybe fast'),null);
 const prompt=assistantCommandExecutionCheck('add four blank Notes widgets');
 assert.match(prompt,/up to four identical blank widgets/);
 assert.match(prompt,/Command:\nadd four blank Notes widgets/);
});

test('only one explicit batch of up to four identical blank widgets qualifies for fast execution',()=>{
 const add=(ids,extra={})=>[{type:'add_widget',ids,...extra}];
 assert.equal(isFastAssistantCommandActionSet(['add_widget'],add(['notes','notes','notes','notes'])),true);
 assert.equal(isFastAssistantCommandActionSet(['add_widget'],add(['notes','files'])),false);
 assert.equal(isFastAssistantCommandActionSet(['add_widget'],add(['notes','notes','notes','notes','notes'])),false);
 assert.equal(isFastAssistantCommandActionSet(['add_widget'],add(['notes'],{text:'write study notes'})),false);
 assert.equal(isFastAssistantCommandActionSet(['add_widget','edit_widget'],add(['notes'])),false);
 assert.equal(isFastAssistantCommandActionSet(['remove_widget'],[{type:'remove_widget',ids:['notes']}]),false);
});

test('AI Command decisions persist only for the exact command, widget, and workspace',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),values=new Map();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}});
 try{
  assert.equal(assistantCommandExecutionDecision('workspace-1','command-1','Add four Notes'),null);
  assert.equal(rememberAssistantCommandExecutionDecision('workspace-1','command-1',' Add   four Notes ','fast'),true);
  assert.equal(assistantCommandExecutionDecision('workspace-1','command-1','add four notes'),'fast');
  assert.equal(assistantCommandExecutionDecision('workspace-1','command-2','add four notes'),null);
  assert.equal(assistantCommandExecutionDecision('workspace-2','command-1','add four notes'),null);
  assert.equal(assistantCommandExecutionDecision('workspace-1','command-1','add three notes'),null);
  assert.equal(rememberAssistantCommandExecutionDecision('workspace-1','command-1','add four notes','review'),true);
  assert.equal(assistantCommandExecutionDecision('workspace-1','command-1','add four notes'),'review');
 }finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage}
});
