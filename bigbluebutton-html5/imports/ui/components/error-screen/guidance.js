// Only known reason codes reach the UI. Never render server messages, URLs or tokens.
export const SUPPORT_URL = 'https://impulse-lms.com/';

const reasons = {
  server: ['500', '502', '503', '504', 'internal_error', 'server_closed',
    'system_requested_eject_reason', 'ENDED_DUE_TO_SERVICE_INTERRUPTION'],
  access: ['403', '4403', 'acl-not-allowed', 'not_enough_permission_eject_reason'],
  session: ['401', 'session_missing', 'validate_token_failed_eject_reason', 'user_not_found', 'session_closed'],
  replaced: ['409', 'session_token_replaced', 'joined_another_window_reason',
    'duplicate_user_in_meeting_eject_reason'],
  network: ['408', 'request_timeout', 'connection_timeout', 'network_error',
    'able_to_rejoin_user_disconnected_reason'],
  link: ['400', '404', 'param_missing'],
  ended: ['410', '430', 'meeting_ended'],
  missing: ['meeting_not_found'],
  removed: ['user_requested_eject_reason'],
  banned: ['banned_user_rejoining_reason'],
  waiting: ['guest_deny', 'guest_deny_reason'],
  full: ['max_participants_reason'],
  connections: ['429', 'too_many_connections'],
  inactive: ['user_inactivity_eject_reason'],
  logout: ['user_logged_out_reason'],
  settings: ['client_settings_failed', 'user_settings_failed', 'connection_settings_failed'],
};

const copy = {
  server: {
    ru: ['Сбой сервиса ВКС', 'Сервис прервал сеанс или не смог обработать запрос.',
      'Попробуйте войти в занятие заново. Если ошибка сохраняется, обратитесь в техническую поддержку.'],
    en: ['Video service error', 'The service interrupted the session or could not process the request.',
      'Open the lesson again. If the error persists, contact technical support.'],
    support: true,
  },
  access: {
    ru: ['Не удалось подтвердить доступ', 'Сервис не подтвердил право входа в это занятие.',
      'Откройте занятие заново из личного кабинета. Если у вас есть доступ, но ошибка повторяется, обратитесь в техническую поддержку.'],
    en: ['Access could not be verified', 'The service could not verify access to this lesson.',
      'Open the lesson again from your account. If you have access and the error persists, contact technical support.'],
    support: true,
  },
  session: {
    ru: ['Сеанс входа недействителен', 'Ссылка входа или данные сеанса больше не действуют.',
      'Вернитесь в личный кабинет и снова нажмите кнопку входа в занятие. Если новая ссылка не помогает, обратитесь в техническую поддержку.'],
    en: ['Sign-in session is no longer valid', 'The join link or session credentials are no longer valid.',
      'Return to your account and open the lesson again. If a new link does not help, contact technical support.'],
    support: true,
  },
  replaced: {
    ru: ['Обнаружен повторный вход', 'Для этой учётной записи открыли другой сеанс или превысили число одновременных входов.',
      'Продолжите в последней открытой вкладке. Закройте лишние вкладки занятия; при необходимости войдите заново из личного кабинета.'],
    en: ['Another sign-in was detected', 'Another session was opened for this account, or its simultaneous sign-in limit was reached.',
      'Continue in the most recently opened tab. Close extra lesson tabs and, if needed, rejoin from your account.'],
  },
  network: {
    ru: ['Не удалось установить связь с ВКС', 'Ответ от сервиса не получен вовремя. Причиной может быть соединение или временная недоступность сервиса.',
      'Проверьте, открываются ли другие сайты, и повторите вход. Если интернет работает, а ошибка остаётся, обратитесь в техническую поддержку.'],
    en: ['Could not connect to the video service', 'The service did not respond in time. The connection or the service may be temporarily unavailable.',
      'Check whether other websites open, then try again. If your internet works but the error persists, contact technical support.'],
    support: true,
  },
  offline: {
    ru: ['Браузер сообщает об отсутствии сети', 'Сейчас браузер не видит подключения к интернету.',
      'Восстановите подключение к Wi-Fi или мобильной сети, затем откройте занятие из личного кабинета.'],
    en: ['Your browser reports no network connection', 'The browser is currently offline.',
      'Reconnect to Wi-Fi or mobile data, then open the lesson from your account.'],
  },
  link: {
    ru: ['Не удалось открыть занятие по этой ссылке', 'Адрес входа неполный, недействителен или больше не доступен.',
      'Откройте занятие через личный кабинет или запросите актуальную ссылку у преподавателя. Если ошибка возникает и по новой ссылке, обратитесь в техническую поддержку.'],
    en: ['This join link could not be opened', 'The join address is incomplete, invalid or no longer available.',
      'Open the lesson from your account or ask your teacher for a current link. If the new link also fails, contact technical support.'],
    support: true,
  },
  ended: {
    ru: ['Занятие завершено', 'Эта конференция больше не активна.', 'Вернитесь в личный кабинет. Если занятие должно продолжаться, уточните ссылку у преподавателя.'],
    en: ['The lesson has ended', 'This conference is no longer active.', 'Return to your account. If the lesson should still be running, ask your teacher for the current link.'],
  },
  missing: {
    ru: ['Комната занятия не найдена', 'Занятие ещё не началось, уже завершилось или ссылка устарела.', 'Проверьте время занятия и откройте его из личного кабинета. Если преподаватель уже начал урок, уточните у него ссылку.'],
    en: ['Lesson room not found', 'The lesson has not started, has ended, or its link is out of date.', 'Check the lesson time and open it from your account. If your teacher has started it, ask for the current link.'],
  },
  removed: {
    ru: ['Ведущий удалил вас из занятия', 'Сервис получил команду ведущего завершить ваш сеанс.', 'Если это произошло по ошибке, свяжитесь с преподавателем для повторного входа.'],
    en: ['The moderator removed you from the lesson', 'The service received a moderator request to end your session.', 'If this was a mistake, contact your teacher to rejoin.'],
  },
  banned: {
    ru: ['Повторный вход ограничен ведущим', 'Для вашей учётной записи установлен запрет повторного входа в эту конференцию.', 'Свяжитесь с преподавателем или администратором школы, чтобы уточнить доступ.'],
    en: ['Rejoining is restricted by the moderator', 'This account has been blocked from rejoining this conference.', 'Contact your teacher or school administrator about access.'],
  },
  waiting: {
    ru: ['Вход не одобрен ведущим', 'Ведущий не разрешил присоединиться к этой конференции.', 'Уточните у преподавателя, в ту ли комнату вы входите, и запросите допуск.'],
    en: ['The moderator did not approve entry', 'The moderator did not allow entry to this conference.', 'Check the room link with your teacher and ask to be admitted.'],
  },
  full: {
    ru: ['В комнате нет свободных мест', 'Достигнут лимит участников этой конференции.', 'Сообщите преподавателю или администратору школы. Они могут освободить места или изменить лимит комнаты.'],
    en: ['The room is full', 'The participant limit for this conference has been reached.', 'Tell your teacher or school administrator. They can free up seats or change the room limit.'],
  },
  connections: {
    ru: ['Достигнут лимит подключений', 'Сервис сейчас не может принять ещё одно подключение.', 'Закройте лишние вкладки занятия и повторите вход немного позже. Если это не помогает, обратитесь в техническую поддержку.'],
    en: ['Connection limit reached', 'The service cannot accept another connection right now.', 'Close extra lesson tabs and try again shortly. If this does not help, contact technical support.'],
    support: true,
  },
  inactive: {
    ru: ['Сеанс закрыт из-за отсутствия активности', 'Сервис завершил неактивное подключение.', 'Если занятие продолжается, откройте его заново из личного кабинета.'],
    en: ['Session closed due to inactivity', 'The service ended an inactive connection.', 'If the lesson is still running, open it again from your account.'],
  },
  logout: {
    ru: ['Вы вышли из занятия', 'Ваш сеанс завершён.', 'Если занятие продолжается, вы можете снова войти из личного кабинета.'],
    en: ['You left the lesson', 'Your session has ended.', 'If the lesson is still running, you can rejoin from your account.'],
  },
  settings: {
    ru: ['Не удалось загрузить данные занятия', 'Клиент ВКС не смог получить данные, необходимые для подключения. Это не означает, что преподаватель исключил вас.', 'Откройте занятие заново из личного кабинета. Если ошибка повторяется, обратитесь в техническую поддержку.'],
    en: ['Could not load lesson data', 'The video client could not load the data needed to connect. This does not mean your teacher removed you.', 'Open the lesson again from your account. If the error persists, contact technical support.'],
    support: true,
  },
  unknown: {
    ru: ['Не удалось продолжить работу ВКС', 'Произошла непредвиденная ошибка. По имеющимся данным определить её причину не удалось.', 'Попробуйте снова открыть занятие из личного кабинета. Если ошибка повторяется, обратитесь в техническую поддержку.'],
    en: ['The video client could not continue', 'An unexpected error occurred. Its cause could not be determined from the available information.', 'Try opening the lesson again from your account. If the error persists, contact technical support.'],
    support: true,
  },
};

const categoryByCode = Object.fromEntries(Object.entries(reasons)
  .flatMap(([category, codes]) => codes.map((code) => [code, category])));

export const connectionErrorCode = (error, fallback = 'unknown') => {
  const candidates = [error?.cause, error?.response?.status, error?.status, error?.code];
  const known = candidates.find((candidate) => Object.hasOwn(categoryByCode, String(candidate)));
  if (known !== undefined) return String(known);
  if (error?.name === 'AbortError') return 'request_timeout';
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) return 'network_error';
  return fallback;
};

export const getErrorGuidance = (code, locale = 'ru', offline = false) => {
  const safeCode = Object.hasOwn(categoryByCode, String(code)) ? String(code) : 'unknown';
  let category = categoryByCode[safeCode] || 'unknown';
  if (offline && ['unknown', 'network', 'settings'].includes(category)) category = 'offline';
  const lang = !locale || locale.toLowerCase().startsWith('ru') ? 'ru' : 'en';
  const entry = copy[category];
  const [title, description, action] = entry[lang];
  return {
    title, description, action, support: Boolean(entry.support), code: safeCode, category, lang,
  };
};

// A rejected retry can have a generic code; keep the original disconnect reason.
export const sessionEndReason = ({ loggedOut, joinErrorCode, ejectReasonCode }) => {
  if (loggedOut) return 'user_logged_out_reason';
  if (ejectReasonCode && ejectReasonCode !== 'not_eject_reason') return ejectReasonCode;
  if (joinErrorCode === 'user_requested_eject_reason') return 'session_closed';
  return joinErrorCode || '';
};
