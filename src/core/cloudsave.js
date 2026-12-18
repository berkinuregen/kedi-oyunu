// iCloud'daki kayıtla telefondaki kayıttan hangisinin kullanılacağı (eklentiden bağımsız, test edilebilir).
// Ölçü toplam (sahiplendirmelerle sıfırlanmayan) kazanç: hangi kayıt daha çok oynanmışsa o ileridedir.
import { deserialize } from './state.js';

function read(text, now) {
  if (text == null || text === '') return null;
  const r = deserialize(text, now);
  return r.corrupt ? null : r.state;
}

/** { use: 'local' | 'cloud' | 'ask', summary? }: 'ask' iken oyuncuya iCloud kaydının özeti gösterilir. */
export function chooseSave(localText, cloudText, now) {
  const cloud = read(cloudText, now);
  if (!cloud) return { use: 'local' };
  const local = read(localText, now);
  if (!local || local.lifetimeEarned <= 0) return { use: 'cloud' };
  if (cloud.lifetimeEarned > local.lifetimeEarned) {
    return { use: 'ask', summary: { lifetime: cloud.lifetimeEarned, breeds: cloud.breeds.length } };
  }
  return { use: 'local' };
}
