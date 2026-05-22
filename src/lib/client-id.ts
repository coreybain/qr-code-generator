const CLIENT_ID_KEY = "qr-studio-client-id";
export const SHARED_CLIENT_ID = "qr-studio-shared-workspace";

export function getClientId() {
  return SHARED_CLIENT_ID;
}

export function getLegacyClientId() {
  return window.localStorage.getItem(CLIENT_ID_KEY);
}

export function rememberSharedClientId() {
  window.localStorage.setItem(CLIENT_ID_KEY, SHARED_CLIENT_ID);
}
