import { t } from "/i18n.mjs";

const idleDelay = 3000;
const stuckDelay = 3000;

// Safari can stop completing picture-in-picture requests for a player after it switches between full screen
// and picture-in-picture. onPictureInPictureStuck reports whether the last request is stuck in that state.
export function createPlayerOverlay({
  container, controls, player, pictureInPictureButton, fullscreenButton, mayHide, onPictureInPictureStuck
}) {
  const [enterIcon, exitIcon] = fullscreenButton.querySelectorAll("path");
  const pictureInPictureSupported = document.pictureInPictureEnabled === true &&
    typeof player.requestPictureInPicture === "function";
  let idleTimer = null;
  let pictureInPictureRequest = null;

  function sleep() {
    idleTimer = null;
    if (!mayHide()) return;
    if (controls.querySelector(":focus-visible")) {
      idleTimer = setTimeout(sleep, idleDelay);
      return;
    }
    controls.classList.add("idle");
  }

  function wake() {
    controls.classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(sleep, idleDelay);
  }

  // The Fullscreen API is unavailable for elements on iPhone, so the player covers the page instead.
  function covering() {
    return container.classList.contains("fullscreen");
  }

  function isFullscreen() {
    return document.fullscreenElement === container || covering();
  }

  function setCovering(enabled) {
    container.classList.toggle("fullscreen", enabled);
    renderFullscreen();
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement === container) {
      await document.exitFullscreen().catch(() => {});
    } else if (covering()) {
      setCovering(false);
    } else if (document.fullscreenEnabled && container.requestFullscreen) {
      await container.requestFullscreen().catch(() => setCovering(true));
    } else {
      setCovering(true);
    }
  }

  function renderFullscreen() {
    renderPictureInPictureAvailability();
    const enabled = isFullscreen();
    enterIcon.toggleAttribute("hidden", enabled);
    exitIcon.toggleAttribute("hidden", !enabled);
    fullscreenButton.dataset.i18nLabel = enabled ? "exitFullscreen" : "fullscreen";
    const label = t(fullscreenButton.dataset.i18nLabel);
    fullscreenButton.setAttribute("aria-label", label);
    fullscreenButton.title = label;
  }

  function inPictureInPicture() {
    return document.pictureInPictureElement === player;
  }

  function togglePictureInPicture() {
    if (inPictureInPicture()) {
      void document.exitPictureInPicture().catch(() => {});
      return;
    }
    if (pictureInPictureRequest) {
      onPictureInPictureStuck(true);
      return;
    }
    const request = pictureInPictureRequest = {timer: setTimeout(() => onPictureInPictureStuck(true), stuckDelay)};
    void player.requestPictureInPicture().then(() => onPictureInPictureStuck(false), error => {
      // The click allows the request, so Safari refuses it only while a stalled request blocks the player.
      if (error.name === "NotAllowedError") onPictureInPictureStuck(true);
    }).finally(() => {
      clearTimeout(request.timer);
      pictureInPictureRequest = null;
    });
  }

  // Safari can stop switching to picture-in-picture after the player enters it from full screen and returns.
  function renderPictureInPictureAvailability() {
    pictureInPictureButton.hidden = !pictureInPictureSupported || document.fullscreenElement === container;
    pictureInPictureButton.disabled = !player.srcObject;
  }

  function renderPictureInPicture() {
    pictureInPictureButton.dataset.i18nLabel = inPictureInPicture() ? "exitPictureInPicture" : "pictureInPicture";
    const label = t(pictureInPictureButton.dataset.i18nLabel);
    pictureInPictureButton.setAttribute("aria-label", label);
    pictureInPictureButton.title = label;
  }

  function renderLanguage() {
    renderFullscreen();
    renderPictureInPicture();
  }

  function render() {
    if (controls.hidden) {
      if (document.fullscreenElement === container) void document.exitFullscreen().catch(() => {});
      if (covering()) setCovering(false);
      if (inPictureInPicture()) void document.exitPictureInPicture().catch(() => {});
    }
    renderPictureInPictureAvailability();
    if (!mayHide()) {
      clearTimeout(idleTimer);
      idleTimer = null;
      controls.classList.remove("idle");
    } else if (idleTimer === null && !controls.classList.contains("idle")) {
      idleTimer = setTimeout(sleep, idleDelay);
    }
  }

  container.addEventListener("pointermove", wake);
  container.addEventListener("pointerdown", wake);
  container.addEventListener("focusin", wake);
  fullscreenButton.addEventListener("click", () => void toggleFullscreen());
  pictureInPictureButton.addEventListener("click", togglePictureInPicture);
  player.addEventListener("enterpictureinpicture", renderPictureInPicture);
  player.addEventListener("leavepictureinpicture", renderPictureInPicture);
  document.addEventListener("fullscreenchange", renderFullscreen);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && covering()) setCovering(false);
  });
  renderLanguage();

  return {render, renderLanguage};
}
