import {invoke,isTauri} from '@tauri-apps/api/core';

export interface NowPlayingInfo {title:string;artist:string;isPlaying:boolean;canPlayPause:boolean;canSkipPrevious:boolean;canSkipNext:boolean;artwork:string|null}

export const systemMedia={
 available:isTauri(),
 current:()=>invoke<NowPlayingInfo|null>('media_current'),
 toggle:()=>invoke<boolean>('media_toggle'),
 previous:()=>invoke<boolean>('media_previous'),
 next:()=>invoke<boolean>('media_next'),
};
