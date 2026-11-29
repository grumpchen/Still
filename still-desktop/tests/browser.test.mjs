import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGlobalWorkspaceLayout,createInitialState,createWidget,migratePreview,parseState,widgetTypes} from '../src/domain/workspaces.ts';
import {shortcut,parseWebShortcuts} from '../src/domain/webShortcuts.ts';
import {widgetPreset,parsePresets} from '../src/domain/presets.ts';
import {normalizeUrl} from '../src/domain/browser.ts';

test('Browser is retired and current shortcuts survive workspace, template, group and preset migration',()=>{
  const state=createInitialState(),dashboard=state.workspaces.find(workspace=>workspace.role==='dashboard'),library=state.workspaces.find(workspace=>workspace.role==='library');
  assert.equal(widgetTypes.includes('browser'),false);
  const browser=createWidget('browser');browser.title='Course browser';browser.browserUrl='https://example.com/course';
  browser.shortcuts=[{id:'lecture',name:'Lecture',url:'https://example.com/lecture',icon:'L'}];
  const template=createGlobalWorkspaceLayout('Course setup',dashboard,state);
  dashboard.widgets.push(browser);
  dashboard.dashboardLayout={order:[browser.id,...dashboard.widgets.filter(widget=>widget!==browser).map(widget=>widget.id)],sizes:{}};
  const groupBrowser={...browser,id:'collected-browser',title:'Collected browser',browserUrl:'https://example.com/collected'};
  dashboard.groups.push({id:'saved-group',name:'Resources',expanded:false,shortcuts:[],widgets:[
    {id:groupBrowser.id,type:'browser',name:'Collected browser',kind:'collected',instance:groupBrowser},
  ]});
  state.globalLayouts=[{...template,widgets:[...template.widgets,browser],dashboardLayout:dashboard.dashboardLayout}];
  state.presets=[{id:'old-browser-preset',type:'browser',name:'Old site',url:'https://example.com/saved'}];

  const restored=parseState(JSON.stringify(state)),newDashboard=restored.workspaces.find(workspace=>workspace.id===dashboard.id);
  const urls=groups=>groups.flatMap(group=>group.shortcuts.map(link=>link.url));
  assert.equal(newDashboard.widgets.some(widget=>widget.type==='browser'),false);
  assert.equal(newDashboard.dashboardLayout.order.includes(browser.id),false);
  assert.equal(newDashboard.groups.find(group=>group.id==='saved-group').widgets.length,0);
  assert.ok(urls(newDashboard.groups).includes('https://example.com/collected'));
  assert.ok(urls(newDashboard.groups).includes('https://example.com/lecture'));
  assert.ok(urls(newDashboard.groups).includes('https://example.com/course'));
  assert.equal(restored.globalLayouts[0].widgets.some(widget=>widget.type==='browser'),false);
  assert.ok(urls(restored.globalLayouts[0].groups).includes('https://example.com/course'));
  assert.deepEqual(urls(restored.workspaces.find(workspace=>workspace.id===library.id).groups),['https://example.com/saved']);
  assert.deepEqual(restored.presets,[]);
  assert.deepEqual(urls(parseState(restored).workspaces.find(workspace=>workspace.id===dashboard.id).groups),urls(newDashboard.groups));
  assert.equal(widgetTypes.includes('apps'),true);
  assert.equal(widgetPreset({id:'app',type:'apps',name:'App',appSourceId:'app-id',appName:'App.exe'}).type,'apps');
  assert.deepEqual(parsePresets(state.presets),[]);
});

test('legacy Browser bookmarks and last page migrate into a saved Group',()=>{
  const state=createInitialState(),workspace=state.workspaces[0];
  state.version=6;
  workspace.widgets.push({id:'legacy-browser-1',type:'browser',title:'Course browser',url:'https://example.com/course',bookmarks:[
    {id:'course-link',name:'Course page',url:'https://example.com/lectures'},
    {id:'unsafe-link',name:'Unsafe link',url:'javascript:alert(1)'},
  ],shortcuts:[{id:'duplicate-page',name:'Duplicate current page',url:'https://example.com/course'}]});

  const restored=parseState(state),migrated=restored.workspaces[0];
  assert.equal(migrated.widgets.some(widget=>widget.type==='browser'),false);
  assert.equal(migrated.groups.length,1);
  assert.equal(migrated.groups[0].name,'Course browser');
  assert.deepEqual(migrated.groups[0].shortcuts.map(({name,url})=>({name,url})),[
    {name:'Course page',url:'https://example.com/lectures'},
    {name:'Duplicate current page',url:'https://example.com/course'},
  ]);
});

test('original preview migration also preserves legacy Browser links',()=>{
  const restored=migratePreview({active:'Study',theme:'dark',density:'comfortable',background:'solid',workspaces:{Study:[
    {id:'old-browser',type:'browser',title:'Research',url:'https://example.com/current',bookmarks:[{name:'Paper',url:'https://example.com/paper'}]},
  ]}});
  const study=restored.workspaces.find(workspace=>workspace.name==='Study');assert.ok(study);
  assert.equal(study.widgets.some(widget=>widget.type==='browser'),false);
  assert.deepEqual(study.groups[0].shortcuts.map(({name,url})=>({name,url})),[
    {name:'Paper',url:'https://example.com/paper'},
    {name:'Research',url:'https://example.com/current'},
  ]);
});

test('saved Group links remain valid external website shortcuts',()=>{
  const item=shortcut({name:' Course ',url:'example.com/lectures'});
  assert.equal(item.name,'Course');assert.equal(item.url,'https://example.com/lectures');
  assert.deepEqual(parseWebShortcuts([item]),[item]);
  for(const url of ['javascript:alert(1)','file:///c:/secret','http://example.com','https://user:pass@example.com'])assert.throws(()=>normalizeUrl(url));
});
