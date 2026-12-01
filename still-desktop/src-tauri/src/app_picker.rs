use serde::Serialize;
use std::{collections::{HashMap,HashSet},path::{Path,PathBuf},sync::{atomic::{AtomicUsize,Ordering},Mutex}};
use tauri::{AppHandle,Manager,Webview};
use windows::{core::PCWSTR,Win32::{Foundation::{HWND,LPARAM,RECT,WPARAM},Graphics::Gdi::*,Storage::{FileSystem::*,Xps::{PrintWindow,PRINT_WINDOW_FLAGS}},System::Com::*,UI::{Controls::{IImageList,ILD_TRANSPARENT},Shell::{ExtractIconExW,FOLDERID_Desktop,FOLDERID_PublicDesktop,KNOWN_FOLDER_FLAG,SHFILEINFOW,SHGetFileInfoW,SHGetImageList,SHGetKnownFolderPath,SHIL_JUMBO,SHGFI_SYSICONINDEX},WindowsAndMessaging::*}}};

fn wide(text:&str)->Vec<u16>{text.encode_utf16().chain(Some(0)).collect()}
fn handle(value:usize)->HWND{HWND(value as *mut _)}
fn window_pid(hwnd:HWND)->u32{let mut value=0;unsafe{GetWindowThreadProcessId(hwnd,Some(&mut value));}value}
fn window_matches(hwnd:usize,pid:u32)->bool{pid!=0&&unsafe{IsWindow(Some(handle(hwnd))).as_bool()}&&window_pid(handle(hwnd))==pid}
fn title(hwnd:HWND)->String{unsafe{let mut text=vec![0;GetWindowTextLengthW(hwnd).clamp(0,4096) as usize+1];let length=GetWindowTextW(hwnd,&mut text).max(0) as usize;String::from_utf16_lossy(&text[..length])}}
fn clean_name(text:&str)->String{text.chars().map(|c|if c.is_control()||c=='/'||c=='\\'{' '}else{c}).take(200).collect::<String>().trim().to_owned()}

#[derive(Serialize)]#[serde(rename_all="camelCase")]
pub struct PickerWindow{hwnd:usize,pid:u32,app_name:String,title:String,attached:bool,minimized:bool,icon:Vec<u8>}

#[derive(Serialize)]#[serde(rename_all="camelCase")]
pub struct InstalledApp{ id:String,name:String,icon:Vec<u8>,plain_launch:bool,#[serde(skip_serializing_if="Option::is_none")]file_name:Option<String> }

#[derive(Default)]
pub struct InstalledAppCatalog(Mutex<HashMap<String,PathBuf>>);

struct Com(bool);
impl Com{fn initialize()->Self{Self(unsafe{CoInitializeEx(None,COINIT_APARTMENTTHREADED).is_ok()})}}
impl Drop for Com{fn drop(&mut self){if self.0{unsafe{CoUninitialize();}}}}

fn version_name(path:&str)->Option<String>{unsafe{
 let filename=wide(path);let size=GetFileVersionInfoSizeW(PCWSTR(filename.as_ptr()),None);if size==0||size>1024*1024{return None}
 let mut data=vec![0u8;size as usize];GetFileVersionInfoW(PCWSTR(filename.as_ptr()),None,size,data.as_mut_ptr().cast()).ok()?;
 let mut pointer=std::ptr::null_mut();let mut length=0;let key=wide("\\VarFileInfo\\Translation");let mut languages=Vec::new();
 if VerQueryValueW(data.as_ptr().cast(),PCWSTR(key.as_ptr()),&mut pointer,&mut length).as_bool()&&!pointer.is_null(){for i in 0..(length/4).min(8){let p=pointer.cast::<u16>().add(i as usize*2);languages.push((std::ptr::read_unaligned(p),std::ptr::read_unaligned(p.add(1))));}}
 languages.push((0x0409,0x04b0));
 for (language,page) in languages{for field in ["FileDescription","ProductName"]{let key=wide(&format!("\\StringFileInfo\\{language:04x}{page:04x}\\{field}"));pointer=std::ptr::null_mut();length=0;
  if VerQueryValueW(data.as_ptr().cast(),PCWSTR(key.as_ptr()),&mut pointer,&mut length).as_bool()&&!pointer.is_null()&&length>1{
   let words=(0..length.min(512) as usize).map(|i|std::ptr::read_unaligned(pointer.cast::<u16>().add(i))).take_while(|v|*v!=0).collect::<Vec<_>>();
   let name=clean_name(&String::from_utf16_lossy(&words));if !name.is_empty(){return Some(name)}
  }
 }}None
}}

struct Bitmap{desktop:HDC,memory:HDC,bitmap:HBITMAP,previous:HGDIOBJ,width:i32,height:i32}
impl Bitmap{
 fn new(width:i32,height:i32)->Result<Self,String>{unsafe{
  if width<1||height<1||width as i64*height as i64>16_000_000{return Err("This window is too large to preview.".into())}
  let desktop=GetDC(None);let memory=CreateCompatibleDC(Some(desktop));let bitmap=CreateCompatibleBitmap(desktop,width,height);
  if desktop.0.is_null()||memory.0.is_null()||bitmap.0.is_null(){if !bitmap.0.is_null(){let _=DeleteObject(HGDIOBJ(bitmap.0));}if !memory.0.is_null(){let _=DeleteDC(memory);}if !desktop.0.is_null(){ReleaseDC(None,desktop);}return Err("Preview is unavailable.".into())}
  let previous=SelectObject(memory,HGDIOBJ(bitmap.0));let result=Self{desktop,memory,bitmap,previous,width,height};
  FillRect(memory,&RECT{left:0,top:0,right:width,bottom:height},HBRUSH(GetStockObject(WHITE_BRUSH).0));Ok(result)
 }}
 fn image(&self)->Result<image::RgbaImage,String>{unsafe{
  SelectObject(self.memory,self.previous);let mut info=BITMAPINFO::default();info.bmiHeader=BITMAPINFOHEADER{biSize:std::mem::size_of::<BITMAPINFOHEADER>() as u32,biWidth:self.width,biHeight:-self.height,biPlanes:1,biBitCount:32,biCompression:BI_RGB.0,..Default::default()};
  let mut bytes=vec![0;(self.width*self.height*4) as usize];if GetDIBits(self.memory,self.bitmap,0,self.height as u32,Some(bytes.as_mut_ptr().cast()),&mut info,DIB_RGB_COLORS)!=self.height{return Err("Preview is unavailable.".into())}
  for pixel in bytes.chunks_exact_mut(4){pixel.swap(0,2);pixel[3]=255;}
  image::RgbaImage::from_raw(self.width as u32,self.height as u32,bytes).ok_or("Preview is unavailable.".into())
 }}
}
impl Drop for Bitmap{fn drop(&mut self){unsafe{SelectObject(self.memory,self.previous);let _=DeleteObject(HGDIOBJ(self.bitmap.0));let _=DeleteDC(self.memory);ReleaseDC(None,self.desktop);}}}
fn png(image:image::DynamicImage)->Result<Vec<u8>,String>{let mut bytes=std::io::Cursor::new(Vec::new());image.write_to(&mut bytes,image::ImageFormat::Png).map_err(|e|e.to_string())?;Ok(bytes.into_inner())}
const APP_ICON_SIZE:i32=256;
// Drawing over both backgrounds recovers transparency for modern and legacy icons.
unsafe fn icon_png(image:HICON)->Result<Vec<u8>,String>{
 let bitmap=Bitmap::new(APP_ICON_SIZE,APP_ICON_SIZE)?;
 DrawIconEx(bitmap.memory,0,0,image,APP_ICON_SIZE,APP_ICON_SIZE,0,None,DI_NORMAL).map_err(|_|"No app icon")?;
 let white=bitmap.image()?;
 SelectObject(bitmap.memory,HGDIOBJ(bitmap.bitmap.0));
 FillRect(bitmap.memory,&RECT{left:0,top:0,right:APP_ICON_SIZE,bottom:APP_ICON_SIZE},HBRUSH(GetStockObject(BLACK_BRUSH).0));
 DrawIconEx(bitmap.memory,0,0,image,APP_ICON_SIZE,APP_ICON_SIZE,0,None,DI_NORMAL).map_err(|_|"No app icon")?;
 let mut black=bitmap.image()?;
 for (dark,light) in black.pixels_mut().zip(white.pixels()){
  let delta=(0..3).map(|i|i32::from(light[i])-i32::from(dark[i])).sum::<i32>()/3;
  let alpha=(255-delta).clamp(0,255) as u8;
  for i in 0..3{dark[i]=if alpha==0{0}else{((u32::from(dark[i])*255+u32::from(alpha)/2)/u32::from(alpha)).min(255) as u8}}dark[3]=alpha;
 }
 png(image::DynamicImage::ImageRgba8(black))
}
unsafe fn jumbo_icon(path:&str)->Option<HICON>{
 let _com=Com::initialize();
 let filename=wide(path);let mut file_info=SHFILEINFOW::default();
 let index=SHGetFileInfoW(PCWSTR(filename.as_ptr()),FILE_FLAGS_AND_ATTRIBUTES(0),Some(&mut file_info),std::mem::size_of::<SHFILEINFOW>() as u32,SHGFI_SYSICONINDEX);
 if index==0{return None}
 SHGetImageList::<IImageList>(SHIL_JUMBO as i32).ok()?.GetIcon(file_info.iIcon,ILD_TRANSPARENT.0).ok()
}
fn icon(hwnd:HWND,path:Option<&str>)->Vec<u8>{unsafe{
 let mut owned=false;let mut image=HICON::default();
 if let Some(path)=path{if let Some(jumbo)=jumbo_icon(path){image=jumbo;owned=true}}
 if image.0.is_null(){if let Some(path)=path{let filename=wide(path);if ExtractIconExW(PCWSTR(filename.as_ptr()),0,Some(&mut image),None,1)>0{owned=true}}}
 if image.0.is_null(){let mut result=0;SendMessageTimeoutW(hwnd,WM_GETICON,WPARAM(ICON_SMALL2 as usize),LPARAM(0),SMTO_ABORTIFHUNG|SMTO_BLOCK,60,Some(&mut result));image=HICON(result as *mut _);}
 if image.0.is_null(){image=HICON(GetClassLongPtrW(hwnd,GCLP_HICONSM) as *mut _)}
 let result=if image.0.is_null(){Err("No app icon".into())}else{icon_png(image)};
 if owned{let _=DestroyIcon(image);}result.unwrap_or_default()
}}

fn start_menu_roots()->Vec<PathBuf>{
 let mut roots=Vec::new();
 if let Some(app_data)=std::env::var_os("APPDATA"){roots.push(PathBuf::from(app_data).join("Microsoft/Windows/Start Menu/Programs"));}
 if let Some(program_data)=std::env::var_os("ProgramData"){roots.push(PathBuf::from(program_data).join("Microsoft/Windows/Start Menu/Programs"));}
 roots
}
fn known_folder_path(folder:&windows::core::GUID)->Option<PathBuf>{unsafe{
 let path=SHGetKnownFolderPath(folder,KNOWN_FOLDER_FLAG(0),None).ok()?;
 let mut length=0usize;while *path.0.add(length)!=0{length+=1}
 use std::os::windows::ffi::OsStringExt;
 let value=PathBuf::from(std::ffi::OsString::from_wide(std::slice::from_raw_parts(path.0,length)));
 CoTaskMemFree(Some(path.0 as *const std::ffi::c_void));Some(value)
}}
fn shortcut_roots()->Vec<PathBuf>{
 let mut roots=start_menu_roots();
 for folder in [&FOLDERID_Desktop,&FOLDERID_PublicDesktop]{if let Some(path)=known_folder_path(folder){roots.push(path)}}
 roots
}
fn has_chrome_profile_argument(args:&str)->bool{args.split_whitespace().any(|arg|matches!(arg.trim_matches('"').split('=').next().unwrap_or("").to_ascii_lowercase().as_str(),"--profile-directory"|"--user-data-dir"))}
fn shortcut_identity(target:&Path,args:&str)->String{format!("{}\0{}",target.to_string_lossy().to_lowercase(),args.split_whitespace().collect::<Vec<_>>().join(" ").to_lowercase())}
fn app_files(root:&Path,depth:u8,remaining:&mut usize,extension:&str,items:&mut Vec<PathBuf>){
 if depth>8||*remaining==0{return}
 let Ok(entries)=std::fs::read_dir(root) else{return};
 for entry in entries.flatten(){if *remaining==0{break}*remaining-=1;let path=entry.path();let Ok(kind)=entry.file_type()else{continue};
  if kind.is_dir(){app_files(&path,depth+1,remaining,extension,items)}
  else if kind.is_file()&&path.extension().is_some_and(|ext|ext.eq_ignore_ascii_case(extension)){items.push(path)}
 }
}
fn installed_shortcuts()->Result<Vec<(String,PathBuf,bool)>,String>{
 let _com=Com::initialize();let mut files=Vec::new();let mut remaining=10_000;
 for root in shortcut_roots(){app_files(&root,0,&mut remaining,"lnk",&mut files)}
 files.sort_by_key(|path|path.to_string_lossy().to_lowercase());
 let mut seen=HashSet::new();let mut result=Vec::new();
 for path in files{
  if result.len()>=500{break}
  let resolved=crate::app_panel::shortcut_target(&path);
  let model_id=crate::app_panel::shortcut_user_model_id(&path).filter(|id|!id.trim().is_empty());
  let (key,name,plain_launch)=if let Some((target,args,_))=resolved{
   let target_text=target.to_string_lossy().into_owned();
   let profile_shortcut=target.file_name().is_some_and(|name|name.to_string_lossy().eq_ignore_ascii_case("chrome.exe"))&&has_chrome_profile_argument(&args);
   let name=if profile_shortcut{path.file_stem().map(|name|name.to_string_lossy().into_owned())}else{version_name(&target_text).filter(|name|!name.is_empty())}.or_else(||path.file_stem().map(|name|name.to_string_lossy().into_owned())).unwrap_or_else(||"Application".into());
   (shortcut_identity(&target,&args),name,args.trim().is_empty())
  }else if let Some(id)=model_id{
   // Packaged apps often have an AppUserModelID but no filesystem EXE target.
   let name=path.file_stem().map(|name|clean_name(&name.to_string_lossy())).filter(|name|!name.is_empty()).unwrap_or_else(||"Application".into());
   (format!("aumid:{}",id.to_lowercase()),name,true)
  }else{continue};
  if seen.insert(key){result.push((name,path,plain_launch));}
 }
 result.sort_by(|a,b|a.0.to_lowercase().cmp(&b.0.to_lowercase()));Ok(result)
}
fn downloads_root()->Option<PathBuf>{
 known_folder_path(&windows::Win32::UI::Shell::FOLDERID_Downloads)?.canonicalize().ok()
}
fn registered_chrome()->Option<PathBuf>{
 let path=crate::chrome::executable().ok()?.canonicalize().ok()?;
 path.file_name().is_some_and(|name|name.eq_ignore_ascii_case("chrome.exe")).then_some(path)
}
fn downloaded_apps()->Vec<(String,PathBuf,String)>{
 let Some(root)=downloads_root()else{return Vec::new()};
 let mut files=Vec::new();
 let mut remaining=10_000;
 app_files(&root,0,&mut remaining,"exe",&mut files);
 files.sort();
 files.into_iter().take(500).filter_map(|path|{
  let name=path.file_name()?.to_string_lossy().into_owned();
  let title=version_name(&path.to_string_lossy()).unwrap_or_else(||clean_name(&path.file_stem().unwrap_or_default().to_string_lossy()));
  Some((title,path,name))
 }).collect()
}

fn choices(app:&AppHandle,source_id:Option<&str>)->Result<Vec<PickerWindow>,String>{
 let expected=source_id.map(|id|app.state::<crate::dropped_files::AppGrants>().target(id)).transpose()?.and_then(|path|crate::app_panel::expected_executable(&path));
 let mut list=crate::app_panel::windows();let managed=crate::app_panel::managed_windows(app);
 for (hwnd,pid) in &managed{if window_matches(*hwnd,*pid){list.push(crate::app_panel::WindowInfo{hwnd:*hwnd,pid:*pid,title:title(handle(*hwnd)),executable:crate::app_panel::executable(*pid)});}}
 let mut cache=HashMap::<String,(String,Vec<u8>)>::new();let mut result=Vec::new();
 for window in list.into_iter().take(200){if expected.as_ref().is_some_and(|path|!crate::app_panel::matches_executable(&window,path)){continue}
  let (name,picture)=if let Some(path)=window.executable.as_ref(){cache.entry(path.clone()).or_insert_with(||(version_name(path).unwrap_or_else(||clean_name(&Path::new(path).file_stem().unwrap_or_default().to_string_lossy())),icon(handle(window.hwnd),Some(path)))).clone()}else{("App".into(),icon(handle(window.hwnd),None))};
  result.push(PickerWindow{hwnd:window.hwnd,pid:window.pid,app_name:name,title:window.title,attached:managed.contains(&(window.hwnd,window.pid)),minimized:unsafe{IsIconic(handle(window.hwnd)).as_bool()},icon:picture});
 }Ok(result)
}
fn selected_from(windows:Vec<crate::app_panel::WindowInfo>,hwnd:usize,pid:u32)->Result<crate::app_panel::WindowInfo,String>{
 windows.into_iter().find(|w|w.hwnd==hwnd&&w.pid==pid&&window_matches(hwnd,pid)).ok_or("This window is closed or already attached. Refresh the list.".into())
}
fn selected(hwnd:usize,pid:u32)->Result<crate::app_panel::WindowInfo,String>{
 selected_from(crate::app_panel::windows(),hwnd,pid)
}
fn selected_for_prepare_from(unmanaged:Vec<crate::app_panel::WindowInfo>,managed:Vec<crate::app_panel::WindowInfo>,hwnd:usize,pid:u32)->Result<crate::app_panel::WindowInfo,String>{
 if let Some(window)=managed.into_iter().find(|window|window.hwnd==hwnd&&window.pid==pid&&window_matches(hwnd,pid)){return Ok(window)}
 selected_from(unmanaged,hwnd,pid)
}
fn selected_for_prepare(app:&AppHandle,hwnd:usize,pid:u32)->Result<crate::app_panel::WindowInfo,String>{
 let managed=crate::app_panel::managed_windows(app).into_iter().map(|(hwnd,pid)|crate::app_panel::WindowInfo{hwnd,pid,title:title(handle(hwnd)),executable:crate::app_panel::executable(pid)}).collect();
 selected_for_prepare_from(crate::app_panel::windows(),managed,hwnd,pid)
}
#[tauri::command]
pub async fn app_picker_windows(app:AppHandle,webview:Webview,source_id:Option<String>)->Result<Vec<PickerWindow>,String>{
 crate::security::authorize(&webview)?;tauri::async_runtime::spawn_blocking(move||choices(&app,source_id.as_deref())).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub async fn app_picker_installed(app:AppHandle,webview:Webview,include_downloaded:Option<bool>)->Result<Vec<InstalledApp>,String>{
 crate::security::authorize(&webview)?;
 let found=tauri::async_runtime::spawn_blocking(move||->Result<Vec<_>,String>{
  let mut found=installed_shortcuts()?.into_iter().map(|(name,path,plain_launch)|(name,path,plain_launch,None)).collect::<Vec<_>>();
  if include_downloaded==Some(true){
   if let Some(chrome)=registered_chrome(){
    found.retain(|(name,_,_,_)|!name.eq_ignore_ascii_case("Google Chrome"));
    found.push(("Google Chrome".into(),chrome,true,None));
   }
   found.extend(downloaded_apps().into_iter().map(|(name,path,file_name)|(name,path,false,Some(file_name))));
  }
  Ok(found)
 }).await.map_err(|e|e.to_string())??;
 let state=app.state::<InstalledAppCatalog>();let mut catalog=state.0.lock().map_err(|_|"Installed app list is unavailable")?;
 if catalog.len()>5000{catalog.clear()}
 let mut by_path:HashMap<PathBuf,String>=catalog.iter().map(|(id,path)|(path.clone(),id.clone())).collect();let mut choices=Vec::new();
 for(name,path,plain_launch,file_name)in found{let id=if let Some(id)=by_path.get(&path){id.clone()}else{let id=crate::dropped_files::source_id()?;by_path.insert(path.clone(),id.clone());catalog.insert(id.clone(),path);id};choices.push(InstalledApp{id,name,icon:Vec::new(),plain_launch,file_name});}Ok(choices)
}
#[tauri::command]
pub async fn app_picker_installed_icon(app:AppHandle,webview:Webview,id:String)->Result<Vec<u8>,String>{
 crate::security::authorize(&webview)?;crate::files::valid_id(&id)?;
 tauri::async_runtime::spawn_blocking(move||{
  let path=app.state::<InstalledAppCatalog>().0.lock().map_err(|_|"Installed app list is unavailable")?.get(&id).cloned().ok_or("Refresh the installed app list and choose again")?;
  let picture=icon(handle(0),Some(&path.to_string_lossy()));if !picture.is_empty(){return Ok(picture)}
  let Some((target,_,_))=crate::app_panel::shortcut_target(&path) else{return Ok(Vec::new())};
  Ok(icon(handle(0),Some(&target.to_string_lossy())))
 }).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub async fn app_picker_launch_installed(app:AppHandle,webview:Webview,id:String)->Result<(),String>{
 crate::security::authorize(&webview)?;
 crate::files::valid_id(&id)?;
 tauri::async_runtime::spawn_blocking(move||{
  let path=app.state::<InstalledAppCatalog>().0.lock().map_err(|_|"Installed app list is unavailable")?
   .get(&id).cloned().ok_or("Refresh the installed app list and choose again")?;
  let (path,entry)=crate::dropped_files::classify(&path)?;
  let is_shortcut=path.extension().is_some_and(|ext|ext.eq_ignore_ascii_case("lnk"));
  let valid=if is_shortcut{crate::app_panel::expected_executable(&path).is_some()||crate::app_panel::shortcut_user_model_id(&path).is_some()}
   else{registered_chrome().as_ref()==Some(&path)||downloads_root().is_some_and(|root|path.starts_with(root))};
  if entry.kind!="app"||!valid{
   return Err("This installed app shortcut is no longer available.".into())
  }
  crate::dropped_files::open_app_target(&path)
 }).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub async fn app_picker_select_installed(app:AppHandle,webview:Webview,id:String)->Result<crate::dropped_files::DropEntry,String>{
 crate::security::authorize(&webview)?;crate::files::valid_id(&id)?;
 tauri::async_runtime::spawn_blocking(move||{
  let path=app.state::<InstalledAppCatalog>().0.lock().map_err(|_|"Installed app list is unavailable")?.get(&id).cloned().ok_or("Refresh the installed app list and choose again")?;
  let (entry_path,mut entry)=crate::dropped_files::classify(&path)?;if entry.kind!="app"{return Err("This installed app shortcut is no longer supported".into())}
  let grants=app.state::<crate::dropped_files::AppGrants>();let source_id=crate::dropped_files::source_id()?;entry=grants.register(&source_id,&entry_path)?;
  grants.persist(&app.path().app_data_dir().map_err(|e|e.to_string())?)?;Ok(entry)
 }).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub async fn app_picker_prepare(app:AppHandle,webview:Webview,hwnd:usize,pid:u32)->Result<crate::dropped_files::DropEntry,String>{
 crate::security::authorize(&webview)?;
 tauri::async_runtime::spawn_blocking(move||{let window=selected_for_prepare(&app,hwnd,pid)?;let path=window.executable.ok_or("Windows could not identify this app's executable. It may run at a different permission level.")?;
  let profile_arguments=crate::app_panel::chrome_profile_arguments(hwnd,&path).unwrap_or_default();
  let state=app.state::<crate::dropped_files::AppGrants>();let mut entry=state.register_with_args(&crate::dropped_files::source_id()?,Path::new(&path),profile_arguments)?;
  entry.name=version_name(&path).unwrap_or_else(||clean_name(&Path::new(&path).file_stem().unwrap_or_default().to_string_lossy()));
  state.persist(&app.path().app_data_dir().map_err(|e|e.to_string())?)?;Ok(entry)
 }).await.map_err(|e|e.to_string())?
}

#[tauri::command]
pub async fn app_picker_icon(app:AppHandle,webview:Webview,hwnd:usize,pid:u32)->Result<Vec<u8>,String>{
 crate::security::authorize(&webview)?;
 tauri::async_runtime::spawn_blocking(move||{
  let window=selected_for_prepare(&app,hwnd,pid)?;
  let bytes=icon(handle(hwnd),window.executable.as_deref());
  if bytes.is_empty(){return Err("Windows could not read this app's icon.".into())}
  Ok(bytes)
 }).await.map_err(|e|e.to_string())?
}

static PREVIEWS:AtomicUsize=AtomicUsize::new(0);
struct PreviewPermit;impl Drop for PreviewPermit{fn drop(&mut self){PREVIEWS.fetch_sub(1,Ordering::Relaxed);}}
fn render_preview(hwnd:usize,pid:u32)->Result<Vec<u8>,String>{unsafe{
 if !window_matches(hwnd,pid)||!IsWindowVisible(handle(hwnd)).as_bool()||IsIconic(handle(hwnd)).as_bool(){return Err("Restore this app window before previewing it.".into())}
 let mut rect=RECT::default();GetWindowRect(handle(hwnd),&mut rect).map_err(|e|e.to_string())?;
 let bitmap=Bitmap::new(rect.right-rect.left,rect.bottom-rect.top)?;
 if !PrintWindow(handle(hwnd),bitmap.memory,PRINT_WINDOW_FLAGS(0)).as_bool(){return Err("This app does not provide a window preview.".into())}
 let frame=bitmap.image()?;if frame.pixels().all(|p|p[0]==0&&p[1]==0&&p[2]==0){return Err("This app does not provide a window preview.".into())}
 png(image::DynamicImage::ImageRgba8(frame).thumbnail(320,180))
}}
fn preview(hwnd:usize,pid:u32)->Result<Vec<u8>,String>{
 selected(hwnd,pid)?;
 PREVIEWS.try_update(Ordering::Relaxed,Ordering::Relaxed,|n|(n<2).then_some(n+1)).map_err(|_|"Other previews are still responding. You can attach without a preview.")?;
 let permit=PreviewPermit;let (sender,receiver)=std::sync::mpsc::channel();
 std::thread::Builder::new().name("still-app-preview".into()).spawn(move||{let _permit=permit;let _=sender.send(render_preview(hwnd,pid));}).map_err(|e|e.to_string())?;
 receiver.recv_timeout(std::time::Duration::from_millis(1500)).map_err(|_|"This app did not provide a preview in time. You can still attach it.".to_string())?
}
#[tauri::command]
pub async fn app_picker_preview(webview:Webview,hwnd:usize,pid:u32)->Result<Vec<u8>,String>{crate::security::authorize(&webview)?;tauri::async_runtime::spawn_blocking(move||preview(hwnd,pid)).await.map_err(|e|e.to_string())?}

#[cfg(test)]mod tests{
 use super::*;
 use crate::app_panel::WindowInfo;
 #[test]fn names_are_safe_for_saved_app_references(){assert_eq!(clean_name("  Microsoft / Word\n "),"Microsoft   Word");assert!(clean_name(&"a".repeat(500)).len()<=200);}
 #[test]fn installed_catalog_walk_is_bounded_and_only_collects_shortcut_files(){
  let root=std::env::temp_dir().join(format!("still-app-catalog-test-{}",crate::dropped_files::source_id().unwrap()));
  let nested=root.join("Nested");let fake_directory=root.join("Folder.lnk");std::fs::create_dir_all(&nested).unwrap();std::fs::create_dir_all(&fake_directory).unwrap();
  let first=root.join("One.lnk");let second=nested.join("Two.LNK");std::fs::write(&first,b"fixture").unwrap();std::fs::write(&second,b"fixture").unwrap();
  let portable=nested.join("Portable.exe");std::fs::write(&portable,b"fixture").unwrap();
  let mut files=Vec::new();let mut remaining=100;app_files(&root,0,&mut remaining,"lnk",&mut files);files.sort();let mut expected=vec![first,second];expected.sort();assert_eq!(files,expected);
  let mut files=Vec::new();let mut remaining=100;app_files(&root,0,&mut remaining,"exe",&mut files);assert_eq!(files,vec![portable]);
  let _=std::fs::remove_dir_all(root);
 }
 #[test]fn distinct_chrome_profile_shortcuts_are_not_collapsed_to_one_installed_app(){
  let target=Path::new(r"C:\Program Files\Google\Chrome\Application\chrome.exe");
  assert_ne!(shortcut_identity(target,"--profile-directory=Default"),shortcut_identity(target,"--profile-directory=Profile 1"));
  assert_eq!(shortcut_identity(target,"--profile-directory=Default"),shortcut_identity(target," --profile-directory=default "));
  assert!(has_chrome_profile_argument("--profile-directory=Default"));
  assert!(!has_chrome_profile_argument("--incognito"));
 }
 #[test]fn installed_catalog_reads_only_named_entries(){
  let apps=installed_shortcuts().unwrap();assert!(apps.len()<=500);
  for(name,_,_)in apps{assert!(!name.trim().is_empty());}
 }
 #[test]fn icons_preserve_transparent_and_visible_pixels(){unsafe{
  let image=LoadIconW(None,IDI_APPLICATION).unwrap();let bytes=icon_png(image).unwrap();let decoded=image::load_from_memory(&bytes).unwrap().to_rgba8();
  assert!(decoded.pixels().any(|pixel|pixel[3]==0),"icon background should be transparent");
  assert!(decoded.pixels().any(|pixel|pixel[3]>0),"icon must contain visible pixels");
 }}
 #[test]fn bitmap_icon_rendering_encodes_real_pixels_and_rejects_unbounded_dimensions(){unsafe{
  assert!(Bitmap::new(0,20).is_err());assert!(Bitmap::new(20000,20000).is_err());
  let bitmap=Bitmap::new(APP_ICON_SIZE,APP_ICON_SIZE).unwrap();let image=LoadIconW(None,IDI_APPLICATION).unwrap();DrawIconEx(bitmap.memory,0,0,image,APP_ICON_SIZE,APP_ICON_SIZE,0,None,DI_NORMAL).unwrap();
  let bytes=png(image::DynamicImage::ImageRgba8(bitmap.image().unwrap())).unwrap();let decoded=image::load_from_memory(&bytes).unwrap();assert_eq!((decoded.width(),decoded.height()),(APP_ICON_SIZE as u32,APP_ICON_SIZE as u32));
 }}
 #[test]fn executable_icons_are_exported_at_high_dpi_resolution(){
  let source="C:\\Windows\\explorer.exe";let jumbo=unsafe{jumbo_icon(source)}.expect("Windows should provide a jumbo executable icon");
  unsafe{DestroyIcon(jumbo).unwrap()};
  let bytes=icon(handle(0),Some(source));assert!(!bytes.is_empty());
  let decoded=image::load_from_memory(&bytes).unwrap();assert_eq!((decoded.width(),decoded.height()),(APP_ICON_SIZE as u32,APP_ICON_SIZE as u32));
 }
 #[test]fn stale_process_identity_and_hidden_windows_are_rejected_before_previewing(){unsafe{
  let class=wide("STATIC");let caption=wide("Still app preview fixture");let hwnd=CreateWindowExW(WINDOW_EX_STYLE(0),PCWSTR(class.as_ptr()),PCWSTR(caption.as_ptr()),WS_OVERLAPPEDWINDOW,0,0,640,400,None,None,None,None).unwrap();
  let id=hwnd.0 as usize;let process=std::process::id();assert!(window_matches(id,process));assert!(!window_matches(id,process+1));
  assert!(render_preview(id,process).unwrap_err().contains("Restore"));let _=DestroyWindow(hwnd);assert!(!window_matches(id,process));assert!(render_preview(id,process).is_err());
 }}
 #[test]fn preparation_resolves_the_exact_window_identity_and_rejects_stale_handles(){unsafe{
  let class=wide("STATIC");let caption=wide("Still picker identity fixture");let hwnd=CreateWindowExW(WINDOW_EX_STYLE(0),PCWSTR(class.as_ptr()),PCWSTR(caption.as_ptr()),WS_OVERLAPPEDWINDOW,0,0,640,400,None,None,None,None).unwrap();
  let id=hwnd.0 as usize;let process=std::process::id();let other=WindowInfo{hwnd:id+1,pid:process,title:"Other document".into(),executable:None};
  let stale=WindowInfo{hwnd:id,pid:process+1,title:"Wrong process".into(),executable:None};let exact=WindowInfo{hwnd:id,pid:process,title:"Selected document".into(),executable:None};
  assert_eq!(selected_from(vec![other,stale,exact],id,process).unwrap().title,"Selected document");
  let _=DestroyWindow(hwnd);let gone=WindowInfo{hwnd:id,pid:process,title:"Closed document".into(),executable:None};
  assert!(selected_from(vec![gone],id,process).is_err());
 }}
 #[test]fn preparation_accepts_an_exact_already_managed_window_for_quick_save(){unsafe{
  let class=wide("STATIC");let caption=wide("Still managed picker fixture");let hwnd=CreateWindowExW(WINDOW_EX_STYLE(0),PCWSTR(class.as_ptr()),PCWSTR(caption.as_ptr()),WS_OVERLAPPEDWINDOW,0,0,640,400,None,None,None,None).unwrap();
  let id=hwnd.0 as usize;let process=std::process::id();let other=WindowInfo{hwnd:id+1,pid:process,title:"Other document".into(),executable:Some("other.exe".into())};let managed=WindowInfo{hwnd:id,pid:process,title:"Attached Chrome".into(),executable:Some("chrome.exe".into())};
  let selected=selected_for_prepare_from(vec![],vec![other,managed],id,process).unwrap();assert_eq!(selected.executable.as_deref(),Some("chrome.exe"));
  let _=DestroyWindow(hwnd);assert!(selected_for_prepare_from(vec![],vec![WindowInfo{hwnd:id,pid:process,title:"Closed".into(),executable:Some("chrome.exe".into())}],id,process).is_err());
 }}
}
