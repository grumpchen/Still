import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const component=await readFile(new URL('../src/FilesWidget.tsx',import.meta.url),'utf8');
const styles=await readFile(new URL('../src/canvas.css',import.meta.url),'utf8');

test('one search field sits above the toolbar and file rows',()=>{
 assert.match(component,/<div className="file-search-field">\s*<div className="file-search-input">\s*<input className="file-filter"[\s\S]*?className="file-search-clear"[\s\S]*?<div className="files-toolbar"[\s\S]*?<div className="file-list"/);
 assert.match(component,/file\.path===selected\?\.path\|\|batchSelection\?\.has\(file\.path\)\?' selected':''/);
 assert.match(styles,/\.files-content-browse>\.files-selection-list\{flex:1;max-width:none;border-right:0\}/);
});
