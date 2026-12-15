/* 比赛资产持久化：录音（MP3 base64）与双方讲稿体量大，localStorage 装不下多场，
 * 走 IndexedDB 按比赛 id 存取——关掉页面再打开仍可回看讲稿、下载录音 */
import type { SpeechRecording } from './speech'
import type { SpeechRecord } from './types'

const DB_NAME = 'wbd-recordings'
const REC_STORE = 'recordings'
const SPH_STORE = 'speeches'
const DB_VERSION = 2

let dbPromise: Promise<IDBDatabase> | null = null

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(REC_STORE)) db.createObjectStore(REC_STORE)
        if (!db.objectStoreNames.contains(SPH_STORE)) db.createObjectStore(SPH_STORE)
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    } catch (e) { reject(e) }
  })
  return dbPromise
}

/** 保存一场比赛的录音（按比赛 id 覆盖） */
export async function saveRecordings(matchId: string, recordings: SpeechRecording[]): Promise<void> {
  try {
    const db = await openDB()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(REC_STORE, 'readwrite')
      tx.objectStore(REC_STORE).put({ matchId, recordings, savedAt: Date.now() }, matchId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch { /* IndexedDB 不可用时静默放弃 */ }
}

/** 读取一场比赛的录音 */
export async function loadRecordings(matchId: string): Promise<SpeechRecording[]> {
  try {
    const db = await openDB()
    return await new Promise<SpeechRecording[]>((resolve, reject) => {
      const tx = db.transaction(REC_STORE, 'readonly')
      const req = tx.objectStore(REC_STORE).get(matchId)
      req.onsuccess = () => resolve((req.result as { recordings?: SpeechRecording[] })?.recordings ?? [])
      req.onerror = () => reject(req.error)
    })
  } catch { return [] }
}

/** 删除一场比赛的录音 */
export async function deleteRecordings(matchId: string): Promise<void> {
  try {
    const db = await openDB()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(REC_STORE, 'readwrite')
      tx.objectStore(REC_STORE).delete(matchId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch { /* ignore */ }
}

/** 保存一场比赛的双方讲稿（按比赛 id 覆盖） */
export async function saveSpeeches(matchId: string, speeches: SpeechRecord[]): Promise<void> {
  try {
    const db = await openDB()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SPH_STORE, 'readwrite')
      tx.objectStore(SPH_STORE).put({ matchId, speeches, savedAt: Date.now() }, matchId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch { /* ignore */ }
}

/** 读取一场比赛的双方讲稿 */
export async function loadSpeeches(matchId: string): Promise<SpeechRecord[]> {
  try {
    const db = await openDB()
    return await new Promise<SpeechRecord[]>((resolve, reject) => {
      const tx = db.transaction(SPH_STORE, 'readonly')
      const req = tx.objectStore(SPH_STORE).get(matchId)
      req.onsuccess = () => resolve((req.result as { speeches?: SpeechRecord[] })?.speeches ?? [])
      req.onerror = () => reject(req.error)
    })
  } catch { return [] }
}
