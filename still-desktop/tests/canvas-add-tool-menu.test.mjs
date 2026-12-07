import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=path=>readFileSync(new URL(path,import.meta.url),'utf8');

test('right-clicking the canvas opens the add-tool menu instead of the webview menu',()=>{
 const canvas=source('../src/WorkspaceCanvas.tsx');
 assert.match(canvas,/onContextMenu=\{canvasContextMenu\}/);
 assert.match(canvas,/function canvasContextMenu\(event:ReactMouseEvent<HTMLDivElement>\)/);
 assert.match(canvas,/event\.preventDefault\(\);event\.stopPropagation\(\)/,'the native context menu is suppressed');
 assert.match(canvas,/setAddMenu\(\{x:event\.clientX,y:event\.clientY\}\)/);
 assert.match(canvas,/closest\('input,textarea,select,\[contenteditable="true"\]'\)/,'text fields keep their own menu');
});

test('choosing a tool adds it to the current workspace at the pointer',()=>{
 const canvas=source('../src/WorkspaceCanvas.tsx');
 assert.match(canvas,/<AddToolContextMenu target=\{addMenu\} close=\{closeAddMenu\}/);
 assert.match(canvas,/const at=canvasPoint\(addMenu\.x,addMenu\.y\)/);
 assert.match(canvas,/type==='apps'\?pickApp\(undefined,at,extent\):add\(type,at,extent\)/);
});

test('the add-tool menu lists every widget type, favorites first, and saved shortcuts',()=>{
 const menu=source('../src/AddToolContextMenu.tsx');
 assert.match(menu,/widgetTypes\.filter/,'all widget types come from the catalog');
 assert.match(menu,/favoriteTypes\.map/,'favorites stay at the top');
 assert.match(menu,/otherTypes\.map/,'the remaining tools are still listed');
 assert.match(menu,/presets\.map\(preset=><button/);
 assert.match(menu,/<Icon name=\{widgetCatalog\[type\]\.icon\}\/>/);
 assert.match(menu,/t\('widget_'\+type\)/);
 assert.match(menu,/t\('allWidgets'\)/,'the panel has an all-tools heading');
 assert.match(menu,/role="menu"/);
 assert.match(menu,/role="menuitem"/);
 assert.match(menu,/event\.key==='Escape'/);
});

test('the add-tool menu opens the offline fx-570 calculator as a normal widget',()=>{
 const catalog=source('../src/domain/widgetCatalog.ts');
 assert.match(catalog,/fx570:\s*\{name:'fx-570 Calculator'/,'the calculator is part of the widget catalog');
 const registry=source('../src/widgets.tsx');
 assert.match(registry,/fx570:Fx570CalculatorWidget/,'the calculator has a renderer');
 const calculator=source('../src/Fx570CalculatorWidget.tsx');
 assert.match(calculator,/className="card-body fx570-widget"/);
 assert.match(calculator,/aria-label=\{cn\?'fx-570 科学计算器':'fx-570 scientific calculator'\}/);
 const menu=source('../src/AddToolContextMenu.tsx');
 assert.doesNotMatch(menu,/onOpenFx570/,'the menu no longer needs the CASIO activation flow');
 assert.doesNotMatch(menu,/CASIO/,'no subscription or emulator prompt in the tool panel');
 const app=source('../src/App.tsx');
 assert.doesNotMatch(app,/openFx570Calculator/,'the old emulator launcher is retired');
});

test('the add-tool menu is styled like the existing canvas menus',()=>{
 const styles=source('../src/canvas.css');
 assert.match(styles,/\.add-tool-context-menu\{position:fixed/);
 assert.match(styles,/\.add-tool-context-menu button:hover/);
 assert.match(styles,/\.add-tool-context-menu\.tool-launcher\{/);
 assert.match(styles,/\.tool-launcher-grid\{/);
});
