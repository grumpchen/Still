import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {currentFileRequest,currentFilesView,focusFilesView,visiblePdfPage} from '../src/platform/currentFilesView.ts';
import {fileDeletionArgument,fileNameAnswer,resolveFileDeletion} from '../src/platform/assistantFileDeletion.ts';

test('a deletion can use a unique filename stem or a clarified filename, but never guesses between matches',()=>{
 const txt={name:'test.txt',path:'Current/test.txt',directory:false};
 const md={name:'test.md',path:'Current/test.md',directory:false};
 const request=fileDeletionArgument('delete test');
 assert.equal(resolveFileDeletion([txt],request,true,false),txt);
 assert.equal(resolveFileDeletion([txt,md],request,true,false),undefined);
 assert.equal(resolveFileDeletion([txt],request,true,true),undefined);
 assert.equal(resolveFileDeletion([txt,md],fileNameAnswer('test.txt'),true,false),txt);
 assert.equal(resolveFileDeletion([txt],fileDeletionArgument('delete text.txt'),true,false),undefined);
});

test('the file commands reported by a tester resolve without needing a provider',()=>{
 assert.deepEqual(currentFileRequest('can u add one md file in current page of files widget'),{kind:'create',name:'Untitled.md'});
 assert.deepEqual(currentFileRequest('can u rename this file'),{kind:'rename',name:undefined});
 assert.deepEqual(currentFileRequest('rename this file to lecture notes.txt'),{kind:'rename',name:'lecture notes.txt'});
 assert.equal(currentFileRequest('explain how to rename this file'),undefined);
 assert.equal(currentFileRequest('create a markdown file in another folder'),undefined);
});

test('file context uses only the active workspace and requires focus or a unique Files view',()=>{
 const dom=new JSDOM(`
   <div class="workspace-surface" hidden>
     <article class="canvas-card" data-widget-id="hidden"><div class="files-widget" data-files-location="different"></div></article>
   </div>
   <div class="workspace-surface">
     <article class="canvas-card" data-widget-id="first"><div class="files-widget" data-files-location="" data-files-only="solo.txt"></div></article>
     <article class="canvas-card" data-widget-id="second"><div class="files-widget" data-files-location="Week 1" data-files-selected="Week 1/lecture.txt"></div></article>
   </div>`);
 const previous=globalThis.document;
 globalThis.document=dom.window.document;
 try{
  const workspace={id:'study-fixture',widgets:['hidden','first','second'].map(id=>({id,type:'files'}))};
  assert.equal(currentFilesView(workspace),undefined);
  assert.equal(currentFilesView(workspace,['hidden']),undefined);
  focusFilesView(workspace.id,'second');
  assert.equal(currentFilesView(workspace)?.selectedFile,'Week 1/lecture.txt');
  assert.equal(currentFilesView(workspace,['first'])?.onlyFile,'solo.txt');
  dom.window.document.querySelector('[data-widget-id=second]').classList.add('widget-minimized');
  assert.equal(currentFilesView(workspace)?.widgetId,'first');
 }finally{
  if(previous===undefined)delete globalThis.document;
  else globalThis.document=previous;
  dom.window.close();
 }
});


test('PDF view reports the mostly visible rendered page and omits the page when hidden',()=>{
 const dom=new JSDOM('<div class="files-widget"><div class="pdf-keyword-view"><div data-pdf-page="2"></div><div data-pdf-page="3"></div></div></div>');
 try{
  const view=dom.window.document.querySelector('.files-widget');
  const [scroller,second,third]=view.querySelectorAll('div');
  const rect=(top,bottom)=>({top,bottom,left:0,right:600});
  scroller.getBoundingClientRect=()=>rect(100,500);
  second.getBoundingClientRect=()=>rect(-300,180);
  third.getBoundingClientRect=()=>rect(190,670);
  assert.equal(visiblePdfPage(view),3);
  scroller.getBoundingClientRect=()=>rect(0,0);
  assert.equal(visiblePdfPage(view),undefined);
 }finally{dom.window.close()}
});
