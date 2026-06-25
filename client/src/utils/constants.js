export const MAX_PARTICIPANTS = 4;
export const MAX_NAME_LENGTH = 30;
export const MAX_MESSAGE_LENGTH = 1000;
export const NAME_REGEX = /^[a-zA-Z0-9\s\-_а-яА-ЯёЁ\u0400-\u04FF]+$/u;

export const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};
