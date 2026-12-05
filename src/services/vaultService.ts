import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import type { RiffIdea } from '../types/melodysync'
import { getFirebaseDb } from './firebase'

const VAULT_COLLECTION = 'vault_riffs'
const GUEST_RIFFS_KEY = 'melodysync_guest_riffs'

export const TUNING_PRESETS = [
  'Standard E (E-A-D-G-B-E)',
  'Drop D (D-A-D-G-B-E)',
  'DADGAD',
  'Half Step Down (Eb-Ab-Db-Gb-Bb-Eb)',
  'Open D (D-A-D-F#-A-D)',
  'Open G (D-G-D-G-B-D)',
] as const

type GuestListener = (riffs: RiffIdea[]) => void
const guestListeners = new Set<GuestListener>()

function packChordsField(riff: Omit<RiffIdea, 'id'>): string {
  return [
    riff.progression,
    riff.tuning,
    String(riff.tempoBpm),
    riff.keySignature,
    riff.dateCreated,
  ].join('|||')
}

function docToRiffIdea(docId: string, data: Record<string, unknown>): RiffIdea {
  const title = typeof data.title === 'string' ? data.title : ''
  const chords = typeof data.chords === 'string' ? data.chords : ''
  const notes = typeof data.notes === 'string' ? data.notes : ''
  const parts = chords.split('|||')
  const parsedTempo = Number.parseInt(parts[2] ?? '', 10)

  return {
    id: docId,
    title,
    progression: parts[0]?.trim() ? parts[0] : chords,
    tuning: parts[1]?.trim() ? parts[1] : 'Standard E (E-A-D-G-B-E)',
    tempoBpm: Number.isFinite(parsedTempo) ? parsedTempo : 100,
    keySignature: parts[3]?.trim() ? parts[3] : 'E Minor',
    dateCreated: parts[4]?.trim() ? parts[4] : 'Saved in Cloud',
    notes,
    createdAtMs: typeof data.created_at_ms === 'number' ? data.created_at_ms : undefined,
  }
}

function readGuestRiffs(): RiffIdea[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(GUEST_RIFFS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as RiffIdea[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeGuestRiffs(riffs: RiffIdea[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(GUEST_RIFFS_KEY, JSON.stringify(riffs))
  guestListeners.forEach((listener) => listener(riffs))
}

export type NewRiffInput = Omit<RiffIdea, 'id' | 'dateCreated' | 'createdAtMs'> & {
  dateCreated?: string
}

export const vaultService = {
  subscribeToRiffs(
    ownerEmail: string,
    isGuest: boolean,
    onUpdate: (riffs: RiffIdea[]) => void,
    onError?: (err: Error) => void,
  ): Unsubscribe {
    if (isGuest) {
      const current = readGuestRiffs()
      onUpdate(current)
      guestListeners.add(onUpdate)
      return () => {
        guestListeners.delete(onUpdate)
      }
    }

    const db = getFirebaseDb()
    const normalizedOwner = ownerEmail.trim().toLowerCase()
    if (!db || !normalizedOwner) {
      onUpdate([])
      return () => {}
    }

    const riffsQuery = query(
      collection(db, VAULT_COLLECTION),
      where('owner_id', '==', normalizedOwner),
      orderBy('created_at_ms', 'desc'),
    )

    return onSnapshot(
      riffsQuery,
      (snapshot) => {
        const riffs = snapshot.docs.map((d) => docToRiffIdea(d.id, d.data()))
        onUpdate(riffs)
      },
      (err) => {
        onError?.(err)
      },
    )
  },

  async createRiff(
    input: NewRiffInput,
    ownerEmail: string,
    isGuest: boolean,
  ): Promise<RiffIdea> {
    const dateCreated =
      input.dateCreated?.trim() ||
      new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    const nowMs = Date.now()

    if (isGuest) {
      const newRiff: RiffIdea = {
        id: crypto.randomUUID(),
        title: input.title.trim(),
        tuning: input.tuning,
        progression: input.progression.trim(),
        tempoBpm: input.tempoBpm,
        keySignature: input.keySignature.trim() || 'Standard',
        notes: input.notes.trim() || 'No extra notes logged.',
        dateCreated,
        createdAtMs: nowMs,
      }
      const next = [newRiff, ...readGuestRiffs()]
      writeGuestRiffs(next)
      return newRiff
    }

    const db = getFirebaseDb()
    const normalizedOwner = ownerEmail.trim().toLowerCase()
    if (!db || !normalizedOwner) {
      throw new Error('Sign in to sync riffs to your cloud vault.')
    }

    const riffData: Omit<RiffIdea, 'id'> = {
      title: input.title.trim(),
      tuning: input.tuning,
      progression: input.progression.trim(),
      tempoBpm: input.tempoBpm,
      keySignature: input.keySignature.trim() || 'Standard',
      notes: input.notes.trim() || 'No extra notes logged.',
      dateCreated,
    }

    const newDocRef = doc(collection(db, VAULT_COLLECTION))
    await setDoc(newDocRef, {
      title: riffData.title,
      chords: packChordsField(riffData),
      notes: riffData.notes,
      owner_id: normalizedOwner,
      created_at_ms: nowMs,
    })

    return {
      ...riffData,
      id: newDocRef.id,
      createdAtMs: nowMs,
    }
  },

  async updateRiff(
    id: string,
    patch: NewRiffInput,
    ownerEmail: string,
    isGuest: boolean,
  ): Promise<void> {
    const dateCreated =
      patch.dateCreated?.trim() ||
      new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

    if (isGuest) {
      const updated = readGuestRiffs().map((item) =>
        item.id === id
          ? {
              ...item,
              title: patch.title.trim(),
              tuning: patch.tuning,
              progression: patch.progression.trim(),
              tempoBpm: patch.tempoBpm,
              keySignature: patch.keySignature.trim() || 'Standard',
              notes: patch.notes.trim() || 'No extra notes logged.',
              dateCreated,
            }
          : item,
      )
      writeGuestRiffs(updated)
      return
    }

    const db = getFirebaseDb()
    const normalizedOwner = ownerEmail.trim().toLowerCase()
    if (!db || !normalizedOwner || !id) {
      throw new Error('Unable to update riff.')
    }

    const ref = doc(db, VAULT_COLLECTION, id)
    const snap = await getDoc(ref)
    if (!snap.exists()) {
      throw new Error('Riff not found in cloud vault.')
    }
    const docOwner = String(snap.data().owner_id ?? '').trim().toLowerCase()
    if (docOwner !== normalizedOwner) {
      throw new Error('Permission denied: owner mismatch.')
    }

    await updateDoc(ref, {
      title: patch.title.trim(),
      chords: packChordsField({
        title: patch.title.trim(),
        tuning: patch.tuning,
        progression: patch.progression.trim(),
        tempoBpm: patch.tempoBpm,
        keySignature: patch.keySignature.trim() || 'Standard',
        notes: patch.notes.trim() || 'No extra notes logged.',
        dateCreated,
      }),
      notes: patch.notes.trim() || 'No extra notes logged.',
    })
  },

  async deleteRiff(id: string, ownerEmail: string, isGuest: boolean): Promise<void> {
    if (isGuest) {
      const next = readGuestRiffs().filter((item) => item.id !== id)
      writeGuestRiffs(next)
      return
    }

    const db = getFirebaseDb()
    const normalizedOwner = ownerEmail.trim().toLowerCase()
    if (!db || !normalizedOwner || !id) {
      throw new Error('Unable to delete riff.')
    }

    const ref = doc(db, VAULT_COLLECTION, id)
    const snap = await getDoc(ref)
    if (!snap.exists()) return

    const docOwner = String(snap.data().owner_id ?? '').trim().toLowerCase()
    if (docOwner !== normalizedOwner) {
      throw new Error('Delete blocked: owner mismatch.')
    }

    await deleteDoc(ref)
  },
}
