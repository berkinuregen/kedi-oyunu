// "Kediler seni özledi" bildiriminin kuralları (eklentiden bağımsız, test edilebilir).
import { offlineCapSec } from './perks.js';

/** Bildirim, oyun kapalıyken kazancın dolduğu ana kurulur: daha erken gelirse oyuncuyu boşuna çağırır. */
export function returnDelaySec(state) {
  return offlineCapSec(state);
}

/** İzin bir kez sorulur: uygulamada, ilk taşınmadan sonra (oyuncu oyunu tanımış olur), daha önce sorulmadıysa. */
export function shouldAskNotify(state, { native, venue }) {
  return Boolean(native && venue && state.settings.notify === null);
}
