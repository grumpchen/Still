import {expect,test} from '@playwright/test';

test('Still AI opens a named Windows app without a provider and asks when the name is ambiguous',async({page})=>{
 const launched:string[]=[],attached:string[]=[];
 await page.exposeFunction('recordAppAttachment',(id:string)=>attached.push(id));
 await page.exposeFunction('recordAppLaunch',(id:string)=>{
  if(id==='vlc')throw new Error('Windows could not open VLC.');
  launched.push(id);
 });
 await page.addInitScript(()=>{
  localStorage.setItem('still-first-run-tutorial-v1','done');
  Object.assign(window,{
   isTauri:true,
   __TAURI_INTERNALS__:{
    transformCallback:()=>1,
    unregisterCallback:()=>{},
    metadata:{currentWindow:{label:'main'},currentWebview:{label:'main'}},
    invoke:async(command:string,args:{id:string})=>{
     if(command==='app_picker_installed')return [
      {id:'chrome',name:'Google Chrome',icon:[],plainLaunch:true},
      {id:'chrome-custom',name:'Google Chrome',icon:[],plainLaunch:false},
      {id:'chrome-beta',name:'Google Chrome Beta',icon:[]},
      {id:'studio',name:'Visual Studio',icon:[]},
      {id:'code',name:'Visual Studio Code',icon:[]},
      {id:'vlc',name:'VLC',icon:[]},
      {id:'portable',name:'Portable Viewer',fileName:'viewer-portable.exe',icon:[]},
     ];
     if(command==='app_picker_select_installed'&&args.id==='chrome')return {kind:'app',sourceId:'chrome-source',name:'chrome'};
     if(command==='app_panel_prepare_launch')return {hwnd:1223,pid:11,title:'Google Chrome'};
     if(command==='app_panel_attach'){
      await (window as unknown as {recordAppAttachment:(id:string)=>Promise<void>}).recordAppAttachment(args.id);
      return {hwnd:1223,pid:11,minWidth:200,minHeight:150,shown:true};
     }
     if(command==='app_panel_present')return {hwnd:1223,pid:11,minWidth:200,minHeight:150,shown:true};
     if(command==='app_picker_launch_installed')return (window as unknown as {recordAppLaunch:(id:string)=>Promise<void>}).recordAppLaunch(args.id);
     return null;
    },
   },
   __TAURI_EVENT_PLUGIN_INTERNALS__:{unregisterListener:()=>{}},
  });
 });
 await page.setViewportSize({width:1024,height:768});
 await page.goto('/design-preview.html');
 await page.getByRole('button',{name:'Ask AI',exact:true}).click();
 const assistant=page.locator('#ai-sidebar');
 const ask=async(prompt:string)=>{
  await assistant.getByLabel('Message Still AI').fill(prompt);
  await assistant.getByRole('button',{name:'Send',exact:true}).click();
 };
 await ask('帮我打开 Chrome');
 await expect(page.locator('.workspace-surface:not([hidden]) .widget-apps').getByText('Google Chrome',{exact:true}).first()).toBeVisible();
 await expect.poll(()=>attached).toHaveLength(1);
 const activeCanvas=page.locator('.workspace-surface:not([hidden]) .canvas-viewport');
 const panel=activeCanvas.locator('.app-panel-host[data-native-app-id]');
 const [canvasBox,panelBox]=await Promise.all([activeCanvas.boundingBox(),panel.boundingBox()]);
 expect(panelBox!.x-canvasBox!.x).toBeLessThanOrEqual(2);
 expect(launched).toEqual([]);
 await ask('Open Chrome externally');
 await expect(assistant).toContainText('Asked Windows to open “Google Chrome”.');
 expect(launched).toEqual(['chrome']);
 await ask('Open app Studio');
 await expect(assistant).toContainText('Matching apps: Visual Studio, Visual Studio Code.');
 expect(launched).toEqual(['chrome']);
 await ask('Open app Visual Studio Code');
 await expect(assistant).toContainText('Asked Windows to open “Visual Studio Code”.');
 expect(launched).toEqual(['chrome','code']);
 await ask('Open viewer-portable.exe');
 await expect(assistant).toContainText('Asked Windows to open “Portable Viewer”.');
 expect(launched).toEqual(['chrome','code','portable']);
 await ask('Open app VLC');
 await expect(assistant).toContainText('Windows could not open VLC.');
 await expect(assistant).not.toContainText('Asked Windows to open “VLC”.');
 await expect(page.locator('.workspace-surface:not([hidden]) .widget-apps')).toHaveCount(1);
});
