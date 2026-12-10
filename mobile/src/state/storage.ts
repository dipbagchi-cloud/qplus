// MMKV instances + a string storage adapter shared by TanStack Query's persister
// and (later) zustand's `persist` middleware.
//
// react-native-mmkv v4 has NO `new MMKV()` — use the createMMKV factory. Two
// separate instances so a query-cache clear can't touch other persisted state.
import { createMMKV, type MMKV } from "react-native-mmkv";

function createInMemoryFallback(): MMKV {
  const store = new Map<string, string>();
  return {
    getString: (key: string) => store.get(key),
    set: (key: string, value: string | number | boolean) => {
      store.set(key, String(value));
    },
    remove: (key: string) => store.delete(key),
    contains: (key: string) => store.has(key),
    clearAll: () => store.clear(),
    getAllKeys: () => Array.from(store.keys()),
  } as unknown as MMKV;
}

function safeCreateMMKV(id: string): MMKV {
  try {
    return createMMKV({ id });
  } catch (err) {
    console.warn(`MMKV(${id}) initialization failed; using in-memory store`, err);
    return createInMemoryFallback();
  }
}

export const appStorage: MMKV = safeCreateMMKV("onyx.app");
export const queryStorage: MMKV = safeCreateMMKV("onyx.query-cache");

export function makeMmkvStorage(mmkv: MMKV) {
  return {
    getItem: (name: string): string | null => mmkv.getString(name) ?? null,
    setItem: (name: string, value: string): void => {
      mmkv.set(name, value);
    },
    removeItem: (name: string): void => {
      mmkv.remove(name);
    },
  };
}
