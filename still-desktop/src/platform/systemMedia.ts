import {invoke,isTauri} from '@tauri-apps/api/core';

export interface NowPlayingInfo {title:string;artist:string;isPlaying:boolean;canSkipNext:boolean}

export const systemMedia={
 available:isTauri(),
 current:()=>invoke<NowPlayingInfo|null>('media_current'),
 next:()=>invoke<boolean>('media_next'),
};
