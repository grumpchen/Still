import {widgetTypes,type WidgetType} from './widgetCatalog.ts';
const key='forma-favorite-widget-types';
export function readFavoriteWidgetTypes():WidgetType[]{
 try{const value=JSON.parse(localStorage.getItem(key)??'[]');return Array.isArray(value)?widgetTypes.filter(type=>value.includes(type)):[]}catch{return []}
}
export function toggleFavoriteWidgetType(type:WidgetType):void{
 const current=readFavoriteWidgetTypes();const next=current.includes(type)?current.filter(item=>item!==type):[...current,type];
 localStorage.setItem(key,JSON.stringify(next));window.dispatchEvent(new Event('forma-favorites-changed'));
}
export function clearFavoriteWidgetTypes():void{
 localStorage.setItem(key,'[]');window.dispatchEvent(new Event('forma-favorites-changed'));
}
