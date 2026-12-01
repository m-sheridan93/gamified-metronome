import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'

/**
 * Storage adapter for the iOS / Android app (see storage.js for the interface).
 *
 * Each key is a JSON file in the app's data folder (Documents on iOS, which device and
 * iCloud backups include). The OS may clear a web view's localStorage to free space; it
 * doesn't clear these files.
 *
 * Writes go to a temporary file that is then renamed over the real one, so a crash
 * mid-write can't leave a half-written file. Every write is also copied to
 * localStorage. That copy is never older than the file, which makes the move from
 * localStorage safe (the first read finds no file and returns the localStorage data,
 * and the next save creates the file), and it's a fallback if a file can't be read.
 */

const DIR = Directory.Data
const FOLDER = 'storage'

const filePath = (key, suffix = '') => `${FOLDER}/${key}.json${suffix}`

async function readFile(path) {
  try {
    const { data } = await Filesystem.readFile({ path, directory: DIR, encoding: Encoding.UTF8 })
    return data
  } catch {
    return null // missing (e.g. first launch) or unreadable: the caller falls back
  }
}

async function deleteFile(path) {
  await Filesystem.deleteFile({ path, directory: DIR }).catch(() => {}) // fine if missing
}

export const fileStorageAdapter = {
  async get(key) {
    // A temp file only matters if a save was cut off between deleting the old file and
    // renaming the new one into place; by then the temp file was completely written.
    return (await readFile(filePath(key)))
      ?? (await readFile(filePath(key, '.tmp')))
      ?? localStorage.getItem(key)
  },

  async set(key, value) {
    try {
      localStorage.setItem(key, value)
    } catch {
      // Full or unavailable: the file is the copy that counts.
    }
    const tmp = filePath(key, '.tmp')
    await Filesystem.writeFile({
      path: tmp, data: value, directory: DIR, encoding: Encoding.UTF8, recursive: true,
    })
    await deleteFile(filePath(key)) // rename won't replace an existing file on every platform
    await Filesystem.rename({ from: tmp, to: filePath(key), directory: DIR })
  },

  async remove(key) {
    localStorage.removeItem(key)
    await deleteFile(filePath(key))
    await deleteFile(filePath(key, '.tmp'))
  },
}
