const DB_NAME = "purestream_db";
const DB_VERSION = 1;
const STORE_AUDIO = "audio_files";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function saveLocalAudioBlob(
  trackId: string,
  file: Blob
): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, "readwrite");
    const store = tx.objectStore(STORE_AUDIO);
    store.put(file, trackId);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Failed to save audio file locally"));
  });
}

export async function getLocalAudioBlob(
  trackId: string
): Promise<Blob | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, "readonly");
    const store = tx.objectStore(STORE_AUDIO);
    const req = store.get(trackId);
    req.onsuccess = () => resolve(req.result as Blob | undefined);
    req.onerror = () =>
      reject(req.error ?? new Error("Failed to read audio file"));
  });
}

export async function deleteLocalAudioBlob(trackId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, "readwrite");
    const store = tx.objectStore(STORE_AUDIO);
    store.delete(trackId);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Failed to delete audio file"));
  });
}

export function probeAudioDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const cleanup = () => {
      URL.revokeObjectURL(url);
      audio.src = "";
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve(0);
    }, 4000);
    audio.onloadedmetadata = () => {
      clearTimeout(timer);
      const dur = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
      cleanup();
      resolve(dur);
    };
    audio.onerror = () => {
      clearTimeout(timer);
      cleanup();
      resolve(0);
    };
    audio.src = url;
  });
}
