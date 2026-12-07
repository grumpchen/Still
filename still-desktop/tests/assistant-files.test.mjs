import test from 'node:test';
import assert from 'node:assert/strict';
import {localFiles} from '../src/platform/files.ts';
import {readAssistantFiles} from '../src/platform/assistantFiles.ts';

test('the assistant reads the current folder and searches subfolders only on request', async()=>{
  const originalList=localFiles.list;
  const calls=[];
  localFiles.list=async(_id,folder)=>{
    calls.push(folder);
    const entries=folder==='course'?[{name:'notes',path:'course/notes',directory:true,size:0,blocked:false}]:[{name:'lesson.txt',path:'course/notes/lesson.txt',directory:false,size:3,blocked:false}];
    return {rootName:'root',location:folder,entries,truncated:false};
  };
  try {
    const view=()=>({widgetId:'files',folder:'course'});
    const args={operation:'search',path:'',query:'lesson',recursive:false};
    const shallow=await readAssistantFiles(args,view);
    assert.equal(shallow.status,'succeeded');
    assert.deepEqual(shallow.result.entries,[]);
    assert.deepEqual(calls,['course']);
    const recursive=await readAssistantFiles({...args,recursive:true},view);
    assert.equal(recursive.result.entries[0].path,'notes/lesson.txt');
    assert.deepEqual(calls,['course','course','course/notes']);
    const outside=await readAssistantFiles({...args,path:'../outside'},view);
    assert.equal(outside.status,'failed');
  } finally {localFiles.list=originalList;}
});

test('reading a file returns its content and rejects a changed folder',async()=>{
  const originalPreview=localFiles.preview;
  try {
    localFiles.preview=async()=>new Blob(['hello']);
    const args={operation:'read',path:'lesson.txt',query:'',recursive:false};
    const result=await readAssistantFiles(args,()=>({widgetId:'files',folder:'course'}));
    assert.equal(result.result.text,'hello');
    let count=0;
    const changed=await readAssistantFiles(args,()=>({widgetId:'files',folder:count++?'other':'course'}));
    assert.equal(changed.status,'failed');
  } finally {localFiles.preview=originalPreview;}
});
