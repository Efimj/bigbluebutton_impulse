import { notifyActionError } from '/imports/ui/services/notification/action-errors';

function getFullscreenElement() {
  if (document.fullscreenElement) return document.fullscreenElement;
  if (document.webkitFullscreenElement) return document.webkitFullscreenElement;
  if (document.mozFullScreenElement) return document.mozFullScreenElement;
  if (document.msFullscreenElement) return document.msFullscreenElement;
  return null;
}

const isFullScreen = (element) => {
  if (getFullscreenElement() && getFullscreenElement() === element) {
    return true;
  }
  return false;
};

function cancelFullScreen() {
  if (document.exitFullscreen) {
    return document.exitFullscreen();
  }
  if (document.mozCancelFullScreen) {
    return document.mozCancelFullScreen();
  }
  if (document.webkitExitFullscreen) {
    return document.webkitExitFullscreen();
  }
  throw new Error('Fullscreen exit is not supported');
}

function fullscreenRequest(element) {
  let request;
  if (element.requestFullscreen) {
    request = element.requestFullscreen();
  } else if (element.mozRequestFullScreen) {
    request = element.mozRequestFullScreen();
  } else if (element.webkitRequestFullscreen) {
    request = element.webkitRequestFullscreen();
  } else if (element.msRequestFullscreen) {
    request = element.msRequestFullscreen();
  } else {
    throw new Error('Fullscreen is not supported');
  }
  document.activeElement?.blur();
  element.focus();
  return request;
}

const toggleFullScreen = async (ref = null) => {
  const element = ref || document.documentElement;
  try {
    // Request synchronously during the click, preserving browser user activation.
    if (isFullScreen(element)) {
      await cancelFullScreen();
    } else {
      await fullscreenRequest(element);
    }
    return true;
  } catch (error) {
    notifyActionError('fullscreen', error);
    return false;
  }
};

export default {
  toggleFullScreen,
  isFullScreen,
  getFullscreenElement,
};
