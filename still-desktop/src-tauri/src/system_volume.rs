#[derive(serde::Serialize)]
pub struct VolumeState {
    percent: u8,
    muted: bool,
}

#[tauri::command]
pub async fn system_volume(caller: tauri::Webview, percent: Option<u8>, muted: Option<bool>) -> Result<VolumeState, String> {
    crate::security::authorize(&caller)?;
    if percent.is_some_and(|value| value > 100) {
        return Err("Volume must be between 0 and 100.".into());
    }
    tauri::async_runtime::spawn_blocking(move || endpoint_volume(percent, muted))
        .await
        .map_err(|error| error.to_string())?
}

#[cfg(not(windows))]
fn endpoint_volume(_: Option<u8>, _: Option<bool>) -> Result<VolumeState, String> {
    Err("System volume is available in Still for Windows.".into())
}

#[cfg(windows)]
fn endpoint_volume(percent: Option<u8>, muted: Option<bool>) -> Result<VolumeState, String> {
    use windows::Win32::Media::Audio::{
        eMultimedia, eRender, Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator,
        MMDeviceEnumerator,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
    };

    struct ComApartment;
    impl Drop for ComApartment {
        fn drop(&mut self) {
            unsafe { CoUninitialize() };
        }
    }
    unsafe {
        CoInitializeEx(None, COINIT_MULTITHREADED)
            .ok()
            .map_err(|error| error.to_string())?;
        let _apartment = ComApartment;
        let read_or_update = || -> windows::core::Result<VolumeState> {
            let devices: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let output = devices.GetDefaultAudioEndpoint(eRender, eMultimedia)?;
            let volume: IAudioEndpointVolume = output.Activate(CLSCTX_ALL, None)?;
            if let Some(percent) = percent {
                volume.SetMasterVolumeLevelScalar(f32::from(percent) / 100.0, std::ptr::null())?;
            }
            if let Some(muted) = muted {
                volume.SetMute(muted, std::ptr::null())?;
            }
            Ok(VolumeState {
                percent: (volume.GetMasterVolumeLevelScalar()? * 100.0).round() as u8,
                muted: volume.GetMute()?.as_bool(),
            })
        };
        read_or_update().map_err(|error| format!("Windows audio output is unavailable: {error}"))
    }
}
