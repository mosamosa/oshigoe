import assert from "node:assert/strict";
import test from "node:test";
import {
  controlsMayHide, mediaPauseAction, pauseShown, playerPauseAction, playerPlayAction, playViewAction, reportsPause,
  settlePauseRequest
} from "../../src/frontend/player-rules.mjs";

const playing = {ready: true, phase: "playing", paused: false, attached: true, playerPaused: false};
const video = {id: 4, phase: "playing", duration: 600, pause_requested: false};

test("Play button joins the received stream when this device is not playing", () => {
  assert.equal(playViewAction({...playing, attached: false}), "join");
  assert.equal(playViewAction({...playing, playerPaused: true}), "join");
  assert.equal(playViewAction(playing), null);
});

test("Play button resumes a shared pause at any phase, even on a device that is still playing", () => {
  for (const phase of ["paused", "pausing", "seeking"]) {
    assert.equal(playViewAction({...playing, phase, paused: true}), "resume");
  }
  assert.equal(playViewAction({...playing, paused: true, playerPaused: true}), "resume");
});

test("Play button stays hidden until connected and while the broadcast stops", () => {
  assert.equal(playViewAction({...playing, ready: false, attached: false}), null);
  assert.equal(playViewAction({...playing, phase: "stopping", paused: true}), null);
});

test("this device shows its own pause request until the server reports it", () => {
  const request = {paused: true, broadcastId: 4};
  assert.equal(pauseShown(video, request), true);
  assert.equal(settlePauseRequest(request, video, true), request);

  const reported = {...video, phase: "pausing", pause_requested: true};
  assert.equal(settlePauseRequest(request, reported, true), null);
  assert.equal(pauseShown(reported, null), true);
});

test("a pause request is dropped after a reconnection or for another broadcast", () => {
  const request = {paused: true, broadcastId: 4};
  assert.equal(settlePauseRequest(request, video, false), null);
  assert.equal(settlePauseRequest(request, {...video, id: 5}, true), null);
  assert.equal(pauseShown({...video, id: 5}, request), false);
});

test("pause buttons outside the page pause a video for everyone and a live stream locally", () => {
  assert.equal(mediaPauseAction(video), "shared");
  assert.equal(mediaPauseAction({...video, duration: null}), "local");
  assert.equal(mediaPauseAction(null), "local");
});

test("only the main device reports pauses, and only for a video", () => {
  assert.equal(reportsPause({mainDevice: true, broadcast: video}), true);
  assert.equal(reportsPause({mainDevice: true, broadcast: {...video, phase: "seeking"}}), true);
  assert.equal(reportsPause({mainDevice: false, broadcast: video}), false);
  assert.equal(reportsPause({mainDevice: true, broadcast: {...video, duration: null}}), false);
  assert.equal(reportsPause({mainDevice: true, broadcast: {...video, phase: "stopping"}}), false);
  assert.equal(reportsPause({mainDevice: true, broadcast: null}), false);
});

test("a player pause in picture-in-picture pauses a video for everyone from any device", () => {
  const pause = {pageInitiated: false, pictureInPicture: true, mainDevice: false, broadcast: video};
  assert.equal(playerPauseAction(pause), "shared");
  assert.equal(playerPauseAction({...pause, broadcast: {...video, duration: null}}), null);
  assert.equal(playerPauseAction({...pause, pageInitiated: true}), null);
});

test("other player pauses are automatic and only the main device reports them", () => {
  const pause = {pageInitiated: false, pictureInPicture: false, mainDevice: true, broadcast: video};
  assert.equal(playerPauseAction(pause), "report");
  assert.equal(playerPauseAction({...pause, mainDevice: false}), null);
  assert.equal(playerPauseAction({...pause, pageInitiated: true}), null);
});

test("a player play resumes the shared playback only from the picture-in-picture window", () => {
  const play = {pageInitiated: false, pictureInPicture: true, paused: true};
  assert.equal(playerPlayAction(play), "resume");
  assert.equal(playerPlayAction({...play, pageInitiated: true}), null);
  assert.equal(playerPlayAction({...play, pictureInPicture: false}), null);
  assert.equal(playerPlayAction({...play, paused: false}), null);
});

test("controls hide only while this device plays and no pause is requested", () => {
  assert.equal(controlsMayHide(playing), true);
  assert.equal(controlsMayHide({...playing, playerPaused: true}), false);
  assert.equal(controlsMayHide({...playing, attached: false}), false);
  assert.equal(controlsMayHide({...playing, paused: true}), false);
  assert.equal(controlsMayHide({...playing, phase: "paused"}), false);
});
