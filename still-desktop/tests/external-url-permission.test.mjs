import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('the main webview can open Group links in the default browser',()=>{
 const capability=JSON.parse(readFileSync(new URL('../src-tauri/capabilities/main.json',import.meta.url),'utf8'));
 assert.ok(capability.permissions.includes('opener:allow-open-url'));
});
