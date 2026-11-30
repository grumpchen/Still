use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NowPlaying {
    title: String,
    artist: String,
    is_playing: bool,
    can_play_pause: bool,
    can_skip_previous: bool,
    can_skip_next: bool,
    artwork: Option<String>,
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
        if self.0 { unsafe { windows::Win32::System::WinRT::RoUninitialize() }; }
    }
}

#[cfg(windows)]
fn current_session() -> Result<Option<windows::Media::Control::GlobalSystemMediaTransportControlsSession>, String> {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager as SessionManager;
    let manager = SessionManager::RequestAsync()
        .map_err(|error| format!("Windows media controls could not start: {error}"))?
        .join()
        .map_err(|error| format!("Windows media controls could not start: {error}"))?;
    Ok(manager.GetCurrentSession().ok())
}

#[cfg(windows)]
fn thumbnail_data_uri(properties: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties) -> Option<String> {
    use base64::{engine::general_purpose::STANDARD, Engine as _};
    use windows::Storage::Streams::DataReader;

    let reference = properties.Thumbnail().ok()?;
    let stream = reference.OpenReadAsync().ok()?.join().ok()?;
    let size = stream.Size().ok()?;
    if size == 0 || size > 8 * 1024 * 1024 { return None; }
    let input = stream.GetInputStreamAt(0).ok()?;
    let reader = DataReader::CreateDataReader(&input).ok()?;
    reader.LoadAsync(size as u32).ok()?.join().ok()?;
    let mut bytes = vec![0; size as usize];
    reader.ReadBytes(&mut bytes).ok()?;
    let mime = stream.ContentType().ok().map(|value| value.to_string()).filter(|value| value.starts_with("image/")).unwrap_or_else(|| "image/jpeg".into());
    Some(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
}

#[tauri::command]
pub async fn media_current() -> Result<Option<NowPlaying>, String> {
    #[cfg(windows)]
    {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus as PlaybackStatus;

        let _apartment = WinRtApartment::initialize()?;
        let Some(session) = current_session()? else { return Ok(None) };
        let Ok(properties) = session.TryGetMediaPropertiesAsync().and_then(|operation| operation.join()) else { return Ok(None) };
        let title = properties.Title().map(|value| value.to_string()).unwrap_or_default();
        let artist = properties.Artist().map(|value| value.to_string()).unwrap_or_default();
        if title.trim().is_empty() && artist.trim().is_empty() { return Ok(None) }

        let playback = session.GetPlaybackInfo().ok();
        let status = playback.as_ref().and_then(|info| info.PlaybackStatus().ok());
        let is_playing = status == Some(PlaybackStatus::Playing);
        let controls = playback.as_ref().and_then(|info| info.Controls().ok());
        let can_play_pause = controls.as_ref().is_some_and(|controls| {
            if is_playing { controls.IsPauseEnabled().unwrap_or(false) } else { controls.IsPlayEnabled().unwrap_or(false) }
        });
        let can_skip_previous = controls.as_ref().and_then(|controls| controls.IsPreviousEnabled().ok()).unwrap_or(false);
        let can_skip_next = controls.as_ref().and_then(|controls| controls.IsNextEnabled().ok()).unwrap_or(false);
        let artwork = thumbnail_data_uri(&properties);
        return Ok(Some(NowPlaying { title, artist, is_playing, can_play_pause, can_skip_previous, can_skip_next, artwork }));
    }

    #[cfg(not(windows))]
    Ok(None)
}

#[tauri::command]
pub async fn media_toggle() -> Result<bool, String> {
    #[cfg(windows)]
    {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus as PlaybackStatus;
        let _apartment = WinRtApartment::initialize()?;
        let Some(session) = current_session()? else { return Ok(false) };
        let playback = session.GetPlaybackInfo().ok();
        let is_playing = playback.as_ref().and_then(|info| info.PlaybackStatus().ok()) == Some(PlaybackStatus::Playing);
        let controls = playback.and_then(|info| info.Controls().ok());
        let enabled = controls.as_ref().is_some_and(|controls| if is_playing { controls.IsPauseEnabled().unwrap_or(false) } else { controls.IsPlayEnabled().unwrap_or(false) });
        if !enabled { return Ok(false) }
        let operation = if is_playing { session.TryPauseAsync() } else { session.TryPlayAsync() }
            .map_err(|error| format!("Could not change playback: {error}"))?;
        operation.join().map_err(|error| format!("Could not change playback: {error}"))?;
        return Ok(true);
    }
    #[cfg(not(windows))]
    Ok(false)
}

#[tauri::command]
pub async fn media_previous() -> Result<bool, String> {
    #[cfg(windows)]
    {
        let _apartment = WinRtApartment::initialize()?;
        let Some(session) = current_session()? else { return Ok(false) };
        let can_skip = session.GetPlaybackInfo().ok().and_then(|info| info.Controls().ok()).and_then(|controls| controls.IsPreviousEnabled().ok()).unwrap_or(false);
        if !can_skip { return Ok(false) }
        session.TrySkipPreviousAsync().map_err(|error| format!("Could not skip to the previous track: {error}"))?.join().map_err(|error| format!("Could not skip to the previous track: {error}"))?;
        return Ok(true);
    }
    #[cfg(not(windows))]
    Ok(false)
}

#[tauri::command]
pub async fn media_next() -> Result<bool, String> {
    #[cfg(windows)]
    {
        let _apartment = WinRtApartment::initialize()?;
        let Some(session) = current_session()? else { return Ok(false) };
        let can_skip = session.GetPlaybackInfo().ok().and_then(|info| info.Controls().ok()).and_then(|controls| controls.IsNextEnabled().ok()).unwrap_or(false);
        if !can_skip { return Ok(false) }
        session.TrySkipNextAsync().map_err(|error| format!("Could not skip to the next track: {error}"))?.join().map_err(|error| format!("Could not skip to the next track: {error}"))?;
        return Ok(true);
    }
    #[cfg(not(windows))]
    Ok(false)
}
