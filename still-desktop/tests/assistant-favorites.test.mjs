import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isClearAllFavoriteItemsCommand,withoutFavoriteAppShortcuts} from '../src/domain/assistantFavorites.ts';

test('clear-all matching is specific to Favorites and never treats a bare all as confirmation',()=>{
 assert.equal(isClearAllFavoriteItemsCommand('remove all items in my Favorites'),true);
 assert.equal(isClearAllFavoriteItemsCommand('clear all Favorites'),true);
 assert.equal(isClearAllFavoriteItemsCommand('all'),false);
 assert.equal(isClearAllFavoriteItemsCommand('remove the Lock add-on'),false);
 assert.equal(isClearAllFavoriteItemsCommand('What is in Favorites?'),false);
 assert.equal(isClearAllFavoriteItemsCommand("don't clear all Favorites"),false);
});

test('clearing Favorites removes app shortcuts only and preserves other saved shortcuts and plugin state',()=>{
 const saved=[{id:'app-shortcut',type:'apps'},{id:'notes-shortcut',type:'notes'},{id:'browser-shortcut',type:'browser'}];
 const settings={globalPluginEnabled:{lock:true,'clock-timer':false},widgetTypeAddonDefaults:{notes:['sticky-note']}};
 const result=withoutFavoriteAppShortcuts(saved);
 assert.deepEqual(result,[saved[1],saved[2]]);
 assert.deepEqual(settings,{globalPluginEnabled:{lock:true,'clock-timer':false},widgetTypeAddonDefaults:{notes:['sticky-note']}});
 assert.equal(saved.length,3,'the original saved list is unchanged');
});
