import { defineMessages } from 'react-intl';
import intlHolder from '/imports/ui/core/singletons/intlHolder';
import logger from '/imports/startup/client/logger';
import { notify } from './index';

const messages = defineMessages({
  fullscreen: {
    id: 'app.actionError.fullscreen',
    defaultMessage: 'Could not switch browser fullscreen mode. Try again.',
  },
  screenshareView: {
    id: 'app.actionError.screenshareView',
    defaultMessage: 'Could not open the shared screen. Check your connection and rejoin the meeting if needed.',
  },
  screenshareAudio: {
    id: 'app.actionError.screenshareAudio',
    defaultMessage: 'Could not change the shared screen audio output. Check your audio settings.',
  },
  notesLoad: {
    id: 'app.actionError.notesLoad',
    defaultMessage: 'Could not open shared notes. Check your connection and reopen the notes.',
  },
  notesPin: {
    id: 'app.actionError.notesPin',
    defaultMessage: 'Could not change the shared notes display. Try again.',
  },
  chatEdit: {
    id: 'app.actionError.chatEdit',
    defaultMessage: 'Could not edit the message. Check your connection and try again.',
  },
  chatSend: {
    id: 'app.chat.errorOnSendMessage',
    defaultMessage: 'Could not send the message. Check your connection and try again.',
  },
});

// Only call on a confirmed failure, not on loading, cancellation, or automatic retries.
// Stable IDs let the existing notification service deduplicate concurrent failures.
// Named to make the error-only purpose explicit at call sites.
// eslint-disable-next-line import/prefer-default-export
export const notifyActionError = (operation, error) => {
  const message = messages[operation];
  if (!message) return;
  logger.error({
    logCode: `action_${operation}_failed`,
    extraInfo: { errorName: error?.name, errorMessage: error?.message },
  }, `User action failed: ${operation}`);
  const intl = intlHolder.getIntl();
  notify(intl ? intl.formatMessage(message) : message.defaultMessage, 'error', undefined, {
    toastId: `action-error-${operation}`,
    autoClose: 8000,
    closeButton: true,
  });
};
