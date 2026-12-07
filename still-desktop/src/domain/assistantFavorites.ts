/** Detect an explicit request to clear the Favorites collection, not add-ons. */
export function isClearAllFavoriteItemsCommand(prompt:string):boolean{
 const text=prompt.trim();
 if(!text||/^(?:how|what|why|where|when|which)\b|^(?:如何|怎么|为什么|什么)/i.test(text))return false;
 if(/\b(?:do not|don't|never)\b|不要/i.test(text))return false;
 const mentionsFavorites=/\b(?:favorites?|favourites?|favorite list|favourite list)\b|常用|收藏/i.test(text);
 const removes=/\b(?:remove|clear|delete|empty|unfavorite|unfavourite)\b|移除|清空|删除|取消/i.test(text);
 const requestsAll=/\b(?:all|every|everything)\b|全部|所有|所有的/i.test(text);
 return mentionsFavorites&&removes&&requestsAll;
}

/** The Favorites collection contains app shortcuts; widget types are stored separately. */
export function withoutFavoriteAppShortcuts<T extends {type:string}>(items:T[]):T[]{
 return items.filter(item=>item.type!=='apps');
}
