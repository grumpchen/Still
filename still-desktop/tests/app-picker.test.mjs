import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterAppWindows,filterInstalledApps,refreshedAppSelection,managedAppWidget,appIconData} from '../src/domain/appPicker.ts';
import {createInitialState,parseState} from '../src/domain/workspaces.ts';
const appSource=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');

test('open app search distinguishes document windows and keeps attached windows marked after available choices',()=>{
 const windows=[{hwnd:1,pid:10,appName:'Word',title:'CHEM111 notes — Word',attached:false,minimized:false},{hwnd:2,pid:10,appName:'Word',title:'Engineering report — Word',attached:true,minimized:false},{hwnd:3,pid:20,appName:'Excel',title:'Lab results — Excel',attached:false,minimized:true}];
 assert.deepEqual(filterAppWindows(windows,'word chem').map(w=>w.hwnd),[1]);
 assert.deepEqual(filterAppWindows(windows,'WORD').map(w=>w.hwnd),[1,2]);
 assert.equal(filterAppWindows(windows,'report')[0].attached,true);
 assert.equal(filterAppWindows(windows,'excel')[0].minimized,true);
 assert.deepEqual(filterAppWindows(windows,'no match'),[]);
});
test('refresh keeps the exact selected HWND/PID and adopts its latest title and icon',()=>{
 const selected={hwnd:41,pid:7,appName:'Word',title:'Draft.docx',attached:false,minimized:false};
 const refreshed={...selected,title:'Final.docx',icon:[1,2,3]};
 const otherWindow={...selected,hwnd:42,title:'Other.docx'};
 assert.equal(refreshedAppSelection(selected,[otherWindow,refreshed]),refreshed);
 assert.equal(refreshedAppSelection(selected,[{...refreshed,attached:true}]),null);
 assert.equal(refreshedAppSelection(selected,[]),null);
});
test('installed app search filters by app name and keeps the real icon with the selected item',()=>{
 const icon=[137,80,78,71,13,10,26,10,1,2,3],apps=[{id:'installed-word',name:'Microsoft Word',icon},{id:'installed-edge',name:'Microsoft Edge',icon:[...icon,4]}];
 assert.deepEqual(filterInstalledApps(apps,'microsoft e').map(app=>app.id),['installed-edge']);
 assert.equal(filterInstalledApps(apps,'')[0].icon[0],137);
 assert.deepEqual(filterInstalledApps(apps,'no match'),[]);
});
test('attaching a chosen app saves its grant and name without persisting native window handles',()=>{
 const selected={sourceId:'app-word',name:'Microsoft Word',hwnd:77,pid:99};
 const widget=managedAppWidget(selected,'Chem notes',[],undefined,1000,false);
 assert.equal(widget.appKey,'app-word');assert.equal(widget.title,'Chem notes');assert.equal(widget.appPanelOpen,true);assert.equal(widget.appReuseExisting,false);
 const second=managedAppWidget(selected,'Word',[widget],undefined,1000,true);
 assert.notEqual(second.id,widget.id);assert.equal(second.appReuseExisting,true);
 const state=createInitialState();state.workspaces[0].widgets.push(widget,second);
 const saved=JSON.stringify(state);assert.ok(!saved.includes('"hwnd"'));assert.ok(!saved.includes('"pid"'));
 const restored=parseState(saved).workspaces[0].widgets;
 assert.equal(restored.at(-1).appReuseExisting,true);assert.equal(restored.at(-2).appReuseExisting,false);
});

test('selected app icon bytes are bounded PNG data and never store native window identity',()=>{
 const bytes=[137,80,78,71,13,10,26,10,1,2,3];
 const icon=appIconData(bytes);assert.ok(icon?.startsWith('data:image/png;base64,iVBORw0KGgo'));
 assert.equal(appIconData([1,2,3]),undefined);
 assert.equal(appIconData([...bytes,...Array(280_001).fill(0)]),undefined);
 const widget=managedAppWidget({sourceId:'app-word',name:'Word'},'Chem notes',[],undefined,undefined,false,bytes);
 assert.equal(widget.appIconData,icon);assert.equal(JSON.stringify(widget).includes('hwnd'),false);assert.equal(JSON.stringify(widget).includes('pid'),false);
});

test('browser Apps start with a roomy native viewport without shrinking other apps',()=>{
 const firefox=managedAppWidget({sourceId:'firefox-grant',name:'Mozilla Firefox'},'Firefox',[]);
 const chrome=managedAppWidget({sourceId:'chrome-grant',name:'Google Chrome'},'Chrome',[]);
 const word=managedAppWidget({sourceId:'word-grant',name:'Microsoft Word'},'Word',[]);
 assert.deepEqual({width:firefox.placement.width,height:firefox.placement.height},{width:620,height:400});
 assert.deepEqual({width:chrome.placement.width,height:chrome.placement.height},{width:620,height:400});
 assert.deepEqual({width:word.placement.width,height:word.placement.height},{width:360,height:280});
});

test('large supported icon data is encoded without exceeding the JavaScript argument limit',()=>{
 const bytes=[137,80,78,71,13,10,26,10,...Array(260_000).fill(0)];
 const encoded=appIconData(bytes);
 assert.ok(encoded?.startsWith('data:image/png;base64,iVBORw0KGgo'));
 assert.ok(encoded.length>340_000);
});

test('saved Apps presets retain only validated PNG data URLs when reopened',()=>{
 const icon='data:image/png;base64,iVBORw0KGgoBAgM=';
 const widget=managedAppWidget({sourceId:'app-word',name:'Word'},'Chem notes',[],undefined,undefined,true,icon);
 assert.equal(widget.appIconData,icon);
 assert.equal(managedAppWidget({sourceId:'app-word',name:'Word'},'Chem notes',[],undefined,undefined,true,'data:image/svg+xml;base64,AA==').appIconData,undefined);
});

test('a captured external window creates a source-free transient Apps widget without persisting HWND/PID',()=>{
 const bytes=[137,80,78,71,13,10,26,10,1,2,3],icon=appIconData(bytes);
 const widget=managedAppWidget({sourceId:null,name:'Lecture window'},'Lecture window',[],undefined,undefined,false,bytes);
 assert.equal(widget.type,'apps');assert.equal(widget.appKey,null);assert.equal(widget.appPanelOpen,true);assert.equal(widget.appReuseExisting,false);
 assert.equal(widget.appIconData,icon,'the native app logo is retained on the attached widget');
 const state=createInitialState();state.workspaces[0].widgets.push(widget);
 const saved=JSON.stringify(state);assert.ok(!saved.includes('"hwnd"'));assert.ok(!saved.includes('"pid"'));
 const restored=parseState(saved).workspaces[0].widgets.at(-1);
 assert.equal(restored.appKey,null);assert.equal(restored.appPanelOpen,false,'a transient native handle must not be restored after restart');
});

test('quick attach fetches the icon for the exact captured HWND/PID and passes it into the widget',()=>{
 assert.match(appSource,/appPanel\.icon\(\{hwnd:result\.hwnd,pid:result\.pid\}\)/);
 assert.match(appSource,/managedAppWidget\(\{sourceId:null,name:title\},title,owner\.widgets,undefined,undefined,false,icon\)/);
});
