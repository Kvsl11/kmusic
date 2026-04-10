import { openDB, IDBPDatabase } from 'idb';

const DB_NAME = 'kmusic-db';
const DB_VERSION = 2;

let dbInstance: IDBPDatabase | null = null;
let memoryFallback: any[] = [];
let showsMemoryFallback: any[] = [];
let historyMemoryFallback: any[] = [];
let useMemoryFallback = false;
let nextId = 1;
let nextShowId = 1;
let nextHistoryId = 1;

export const initDB = async () => {
  if (useMemoryFallback) return null;
  if (dbInstance) return dbInstance;
  
  try {
    dbInstance = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion, newVersion, transaction) {
        if (!db.objectStoreNames.contains('songs')) {
          db.createObjectStore('songs', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('shows')) {
          db.createObjectStore('shows', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('showHistory')) {
          db.createObjectStore('showHistory', { keyPath: 'id', autoIncrement: true });
        }
      },
    });
    return dbInstance;
  } catch (error) {
    console.warn("IndexedDB não disponível, usando armazenamento em memória (temporário).", error);
    useMemoryFallback = true;
    return null;
  }
};

export const addSong = async (song: any) => {
  const db = await initDB();
  if (useMemoryFallback) {
    const newSong = { ...song, id: nextId++ };
    memoryFallback.push(newSong);
    return newSong.id;
  }
  return db!.add('songs', song);
};

export const getAllSongs = async () => {
  const db = await initDB();
  if (useMemoryFallback) {
    return [...memoryFallback];
  }
  return db!.getAll('songs');
};

export const getSong = async (id: number) => {
  const db = await initDB();
  if (useMemoryFallback) {
    return memoryFallback.find(s => s.id === id);
  }
  return db!.get('songs', id);
};

export const updateSong = async (song: any) => {
  const db = await initDB();
  if (useMemoryFallback) {
    const index = memoryFallback.findIndex(s => s.id === song.id);
    if (index !== -1) {
      memoryFallback[index] = song;
    }
    return song.id;
  }
  return db!.put('songs', song);
};

export const deleteSong = async (id: number) => {
  const db = await initDB();
  if (useMemoryFallback) {
    memoryFallback = memoryFallback.filter(s => s.id !== id);
    return;
  }
  return db!.delete('songs', id);
};

// Shows CRUD
export const addShow = async (show: any) => {
  const db = await initDB();
  if (useMemoryFallback) {
    const newShow = { ...show, id: nextShowId++ };
    showsMemoryFallback.push(newShow);
    return newShow.id;
  }
  return db!.add('shows', show);
};

export const getAllShows = async () => {
  const db = await initDB();
  if (useMemoryFallback) {
    return [...showsMemoryFallback];
  }
  return db!.getAll('shows');
};

export const updateShow = async (show: any) => {
  const db = await initDB();
  if (useMemoryFallback) {
    const index = showsMemoryFallback.findIndex(s => s.id === show.id);
    if (index !== -1) {
      showsMemoryFallback[index] = show;
    }
    return show.id;
  }
  return db!.put('shows', show);
};

export const deleteShow = async (id: number) => {
  const db = await initDB();
  if (useMemoryFallback) {
    showsMemoryFallback = showsMemoryFallback.filter(s => s.id !== id);
    return;
  }
  return db!.delete('shows', id);
};

// Show History CRUD
export const addShowHistory = async (history: any) => {
  const db = await initDB();
  if (useMemoryFallback) {
    const newHistory = { ...history, id: nextHistoryId++ };
    historyMemoryFallback.push(newHistory);
    return newHistory.id;
  }
  return db!.add('showHistory', history);
};

export const getAllShowHistory = async () => {
  const db = await initDB();
  if (useMemoryFallback) {
    return [...historyMemoryFallback];
  }
  return db!.getAll('showHistory');
};

export const deleteShowHistory = async (id: number) => {
  const db = await initDB();
  if (useMemoryFallback) {
    historyMemoryFallback = historyMemoryFallback.filter(s => s.id !== id);
    return;
  }
  return db!.delete('showHistory', id);
};

