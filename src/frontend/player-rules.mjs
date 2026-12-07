// Player decisions that depend only on state, kept apart from the DOM so tests can cover them.

export function isVideo(broadcast) {
  return Number.isFinite(broadcast?.duration) && broadcast.duration > 0;
}

// Whether the shared playback shows as paused: this device's own latest request until the server
// reports it, otherwise the latest request the server holds.
export function pauseShown(broadcast, request) {
  if (request && request.broadcastId === broadcast?.id) return request.paused;
  return broadcast?.pause_requested === true;
}

// Keeps this device's request until a state from the same connection reports it.
export function settlePauseRequest(request, broadcast, wasReady) {
  if (!request || !wasReady || broadcast?.id !== request.broadcastId) return null;
  return broadcast.pause_requested === request.paused ? null : request;
}

// The center Play button resumes the shared playback, or shows the received stream on this device only.
export function playViewAction({ready, phase, paused, attached, playerPaused}) {
  if (!ready || phase === "stopping") return null;
  if (paused) return "resume";
  return !attached || playerPaused ? "join" : null;
}

// Pause buttons outside the page, such as picture-in-picture or media keys, pause a video for everyone.
// A live stream cannot pause on the server, so they pause only this device.
export function mediaPauseAction(broadcast) {
  return isVideo(broadcast) ? "shared" : "local";
}

// Only the main device reports its player's pauses, and only a video can pause for everyone.
export function reportsPause({mainDevice, broadcast}) {
  return Boolean(mainDevice) && isVideo(broadcast) && broadcast.phase !== "stopping";
}

// A player pause that the page did not start comes from the browser. In picture-in-picture it is the
// window's pause button, which pauses a video for everyone; otherwise it is an automatic pause, which
// the main device reports.
export function playerPauseAction({pageInitiated, pictureInPicture, mainDevice, broadcast}) {
  if (pageInitiated) return null;
  if (pictureInPicture) return mediaPauseAction(broadcast) === "shared" ? "shared" : null;
  return reportsPause({mainDevice, broadcast}) ? "report" : null;
}

// A player play that the page did not start comes from the picture-in-picture window's play button
// when picture-in-picture is open, and resumes the shared playback.
export function playerPlayAction({pageInitiated, pictureInPicture, paused}) {
  return !pageInitiated && pictureInPicture && paused ? "resume" : null;
}

// The controls hide only while the video plays on this device.
export function controlsMayHide({phase, paused, attached, playerPaused}) {
  return phase === "playing" && !paused && attached && !playerPaused;
}
