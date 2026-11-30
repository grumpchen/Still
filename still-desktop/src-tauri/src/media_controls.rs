use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NowPlaying {
    title: String,
    artist: String,
    is_playing: bool,
    can_skip_next: bool,
}

#[cfg(windows)]
struct WinRtApartment(bool);

#[cfg(windows)]
impl WinRtApartment {
    fn initialize() -> Result<Self, String> {
        use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};
        match unsafe { RoInitialize(RO_INIT_MULTITHREADED) } {
            Ok(()) => Ok(Self(true)),
            Err(error) if error.code().0 == 0x80010106u32 as i32 => Ok(Self(false)),
            Err(error) => Err(format!("Windows media controls could not start: {error}")),
        }
    }
}

#[cfg(windows)]
impl Drop for WinRtApartment {
    fn drop(&mut self) {
        if self.0 {
            unsafe { windows::Win32::System::WinRT::RoUninitialize() };
        }
    }
}

#[cfg(windows)]
fn current_session() -> Result<Option<windows::Media::Control::GlobalSystemMediaTransportControlsSession>, String> {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager as SessionManager;
    use windows_future::r#async::Async;

    let manager = SessionManager::RequestAsync()
        .map_err(|error| format!("Windows media controls could not start: {error}"))?
        .join()
        .map_err(|error| format!("Windows media controls could not start: {error}"))?;
    Ok(manager.GetCurrentSession().ok())
}

#[tauri::command]
pub async fn media_current() -> Result<Option<NowPlaying>, String> {
    #[cfg(windows)]
    {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus as PlaybackStatus;
        use windows_future::r#async::Async;

        let _apartment = WinRtApartment::initialize()?;
        let Some(session) = current_session()? else { return Ok(None) };
        let Ok(properties) = session.TryGetMediaPropertiesAsync().and_then(|operation| operation.join()) else { return Ok(None) };
        let title = properties.Title().map(|value| value.to_string()).unwrap_or_default();
        let artist = properties.Artist().map(|value| value.to_string()).unwrap_or_default();
        if title.trim().is_empty() && artist.trim().is_empty() { return Ok(None) }

        let playback = session.GetPlaybackInfo().ok();
        let is_playing = playback.as_ref()
            .and_then(|info| info.PlaybackStatus().ok())
            .map(|status| status == PlaybackStatus::Playing)
            .unwrap_or(false);
        let can_skip_next = playback.as_ref()
            .and_then(|info| info.Controls().ok())
            .and_then(|controls| controls.IsNextEnabled().ok())
            .unwrap_or(false);
        return Ok(Some(NowPlaying { title, artist, is_playing, can_skip_next }));
    }

    #[cfg(not(windows))]
    Ok(None)
}

#[tauri::command]
pub async fn media_next() -> Result<bool, String> {
    #[cfg(windows)]
    {
        use windows_future::r#async::Async;

        let _apartment = WinRtApartment::initialize()?;
        let Some(session) = current_session()? else { return Ok(false) };
        let can_skip = session.GetPlaybackInfo().ok()
            .and_then(|info| info.Controls().ok())
            .and_then(|controls| controls.IsNextEnabled().ok())
            .unwrap_or(false);
        if !can_skip { return Ok(false) }
        return session.TrySkipNextAsync()
            .map_err(|error| format!("Could not skip to the next track: {error}"))?
            .join()
            .map_err(|error| format!("Could not skip to the next track: {error}"));
    }

    #[cfg(not(windows))]
    Ok(false)
}
