import {
  Edit3,
  FolderHeart,
  Play,
  Plus,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StudioCard, StudioModal } from '../components/ui/StudioPrimitives'
import {
  STRUMMING_PATTERNS,
  type StrummingPattern,
} from '../data/strummingPatterns'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import { TUNING_PRESETS, vaultService } from '../services/vaultService'
import type { RiffIdea } from '../types/melodysync'
import { playChordProgressionWithPattern } from '../utils/chordParser'

interface RiffFormState {
  title: string
  tuning: string
  progression: string
  tempoBpm: number
  keySignature: string
  notes: string
}

const EMPTY_FORM: RiffFormState = {
  title: '',
  tuning: TUNING_PRESETS[0],
  progression: 'G - D - Em - C',
  tempoBpm: 98,
  keySignature: 'G Major',
  notes: '',
}

export function VaultPage() {
  const { profile, session, isGuest } = useAuth()
  const { showToast } = useToast()
  const { react } = useTunaBuddy()

  const referencePitchHz = profile?.reference_pitch_hz ?? 440

  const [riffs, setRiffs] = useState<RiffIdea[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [selectedPattern, setSelectedPattern] = useState<StrummingPattern>(
    STRUMMING_PATTERNS[1],
  )

  const [editorOpen, setEditorOpen] = useState(false)
  const [editingRiffId, setEditingRiffId] = useState<string | null>(null)
  const [form, setForm] = useState<RiffFormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<RiffIdea | null>(null)
  const [deleting, setDeleting] = useState(false)

  const cancelPlaybackRef = useRef<(() => void) | null>(null)

  const ownerEmail =
    isGuest || !session?.email ? 'guest' : session.email.trim().toLowerCase()

  useEffect(() => {
    const unsubscribe = vaultService.subscribeToRiffs(
      ownerEmail,
      isGuest,
      (items) => {
        setRiffs(items)
      },
      (err) => {
        showToast(err.message, 'error')
      },
    )
    return () => {
      unsubscribe()
      cancelPlaybackRef.current?.()
    }
  }, [isGuest, ownerEmail, showToast])

  const filteredRiffs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return riffs
    return riffs.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.progression.toLowerCase().includes(q) ||
        r.tuning.toLowerCase().includes(q) ||
        r.keySignature.toLowerCase().includes(q),
    )
  }, [riffs, searchQuery])

  const handleTogglePlay = useCallback(
    (riff: RiffIdea) => {
      if (playingId === riff.id) {
        cancelPlaybackRef.current?.()
        cancelPlaybackRef.current = null
        setPlayingId(null)
        return
      }
      cancelPlaybackRef.current?.()
      setPlayingId(riff.id)
      const cancelFn = playChordProgressionWithPattern(
        riff.progression,
        selectedPattern,
        {
          bpm: riff.tempoBpm || selectedPattern.bpmDefault,
          referencePitchHz,
          onComplete: () => {
            setPlayingId(null)
            cancelPlaybackRef.current = null
          },
        },
      )
      cancelPlaybackRef.current = cancelFn
    },
    [playingId, referencePitchHz, selectedPattern],
  )

  const openCreateModal = useCallback(() => {
    setEditingRiffId(null)
    setForm(EMPTY_FORM)
    setEditorOpen(true)
  }, [])

  const openEditModal = useCallback((riff: RiffIdea) => {
    setEditingRiffId(riff.id)
    setForm({
      title: riff.title,
      tuning: riff.tuning || TUNING_PRESETS[0],
      progression: riff.progression,
      tempoBpm: riff.tempoBpm || 98,
      keySignature: riff.keySignature || 'C Major',
      notes: riff.notes || '',
    })
    setEditorOpen(true)
  }, [])

  const handleSubmitForm = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      const cleanTitle = form.title.trim()
      const cleanProg = form.progression.trim()
      if (!cleanTitle || !cleanProg) {
        showToast('Title and progression are required.', 'error')
        return
      }
      setSaving(true)
      try {
        if (editingRiffId) {
          await vaultService.updateRiff(
            editingRiffId,
            {
              ...form,
              title: cleanTitle,
              progression: cleanProg,
            },
            ownerEmail,
            isGuest,
          )
          showToast('Riff updated cleanly.', 'success')
        } else {
          await vaultService.createRiff(
            {
              ...form,
              title: cleanTitle,
              progression: cleanProg,
            },
            ownerEmail,
            isGuest,
          )
          showToast('New riff added to Vault!', 'success')
          react('CHEER', `Archived "${cleanTitle}" cleanly!`)
        }
        setEditorOpen(false)
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Unable to save riff.',
          'error',
        )
      } finally {
        setSaving(false)
      }
    },
    [editingRiffId, form, isGuest, ownerEmail, react, showToast],
  )

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await vaultService.deleteRiff(deleteTarget.id, ownerEmail, isGuest)
      showToast('Riff removed from Vault.', 'info')
      setDeleteTarget(null)
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete riff.',
        'error',
      )
    } finally {
      setDeleting(false)
    }
  }, [deleteTarget, isGuest, ownerEmail, showToast])

  return (
    <div className="space-y-4">
      {/* Compact Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            Riff Vault
          </h1>
          <span className="rounded-full liquid-glass-pill px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber">
            {riffs.length} Riffs
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-full liquid-glass-pill p-1">
            {STRUMMING_PATTERNS.map((pat) => {
              const active = pat.id === selectedPattern.id
              return (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => setSelectedPattern(pat)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-amber text-[#09090B]'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {pat.shortLabel}
                </button>
              )
            })}
          </div>

          <div className="relative w-full sm:w-auto">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, key, chord..."
              aria-label="Filter saved riffs"
              className="w-full sm:w-52 rounded-full liquid-glass-pill pl-8 pr-3 py-2 sm:py-1.5 text-base sm:text-xs text-text-primary placeholder:text-text-muted outline-none focus:border-amber"
            />
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-full bg-amber px-4 py-2 text-xs font-bold text-[#09090B] shadow-sm hover:brightness-105 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Riff
          </button>
        </div>
      </div>

      {/* Empty State or 2-Column Riff Grid */}
      {filteredRiffs.length === 0 ? (
        <StudioCard className="p-10 text-center space-y-3">
          <FolderHeart className="mx-auto h-10 w-10 text-amber/75" />
          <h2 className="font-display text-lg font-bold text-text-primary">
            {riffs.length === 0 ? 'Your Riff Vault is empty' : 'No matching riffs'}
          </h2>
          {riffs.length === 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-full bg-amber px-5 py-2 text-xs font-bold text-[#09090B] cursor-pointer"
            >
              Create First Riff
            </button>
          )}
        </StudioCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredRiffs.map((riff) => {
            const isPlaying = playingId === riff.id
            return (
              <StudioCard key={riff.id} elevated className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-base font-bold text-text-primary">
                      {riff.title}
                    </h2>
                    <p className="text-[11px] text-text-muted">
                      {riff.dateCreated}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePlay(riff)}
                      aria-label={isPlaying ? 'Stop riff' : 'Play riff'}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        isPlaying
                          ? 'bg-rose-500 text-white'
                          : 'bg-text-primary text-canvas hover:brightness-110'
                      }`}
                    >
                      {isPlaying ? (
                        <>
                          <Square className="h-3 w-3" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" />
                          Play
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(riff)}
                      aria-label={`Edit ${riff.title}`}
                      className="rounded-full p-1.5 liquid-glass-pill text-text-secondary hover:text-text-primary cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(riff)}
                      aria-label={`Delete ${riff.title}`}
                      className="rounded-full p-1.5 liquid-glass-pill text-text-secondary hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Metadata Pills */}
                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-full liquid-glass-pill px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                    {riff.tuning}
                  </span>
                  <span className="rounded-full liquid-glass-pill px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber">
                    {riff.tempoBpm} BPM
                  </span>
                  {riff.keySignature && (
                    <span className="rounded-full liquid-glass-pill px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                      {riff.keySignature}
                    </span>
                  )}
                </div>

                {/* Highlighted Progression Strip */}
                <div className="rounded-2xl bg-amber/10 border border-amber/25 px-3 py-2 font-mono text-xs font-bold text-amber">
                  {riff.progression}
                </div>

                {riff.notes && (
                  <p className="line-clamp-2 text-xs text-text-secondary leading-relaxed">
                    {riff.notes}
                  </p>
                )}
              </StudioCard>
            )
          })}
        </div>
      )}

      {/* Centered Create / Edit Riff Portal Modal */}
      <StudioModal
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleSubmitForm(e)} className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-text-primary">
              {editingRiffId ? 'Edit Riff Idea' : 'New Riff Idea'}
            </h2>
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="rounded-full p-1.5 liquid-glass-pill text-text-muted hover:text-text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-text-muted mb-1">
                Riff Title
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Midnight Acoustic Hook"
                required
                className="w-full rounded-2xl border border-glass-border bg-surface px-3.5 py-2 text-base sm:text-sm text-text-primary outline-none focus:border-amber"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-text-muted mb-1">
                Chord Progression
              </label>
              <input
                type="text"
                value={form.progression}
                onChange={(e) =>
                  setForm({ ...form, progression: e.target.value })
                }
                placeholder="Em7 - G - D - A7sus4"
                required
                className="w-full rounded-2xl border border-glass-border bg-surface px-3.5 py-2 font-mono text-base sm:text-sm text-text-primary outline-none focus:border-amber"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-text-muted mb-1">
                  Tuning
                </label>
                <select
                  value={form.tuning}
                  onChange={(e) => setForm({ ...form, tuning: e.target.value })}
                  className="w-full rounded-2xl border border-glass-border bg-surface px-3 py-2 text-xs text-text-primary outline-none focus:border-amber"
                >
                  {TUNING_PRESETS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-muted mb-1">
                  Tempo (BPM)
                </label>
                <input
                  type="number"
                  min={40}
                  max={240}
                  value={form.tempoBpm}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      tempoBpm: Math.max(40, Math.min(240, Number(e.target.value) || 96)),
                    })
                  }
                  className="w-full rounded-2xl border border-glass-border bg-surface px-3 py-2 font-mono text-xs text-text-primary outline-none focus:border-amber"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-text-muted mb-1">
                Key Signature
              </label>
              <input
                type="text"
                value={form.keySignature}
                onChange={(e) =>
                  setForm({ ...form, keySignature: e.target.value })
                }
                placeholder="G Major / E Minor"
                className="w-full rounded-2xl border border-glass-border bg-surface px-3.5 py-2 text-xs text-text-primary outline-none focus:border-amber"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-text-muted mb-1">
                Performance Notes
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Capo 2, palm-muted eighth note groove..."
                className="w-full rounded-2xl border border-glass-border bg-surface px-3.5 py-2 text-xs text-text-primary outline-none focus:border-amber resize-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-semibold liquid-glass-pill text-text-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-amber px-4 py-2 text-xs font-bold text-[#09090B] shadow-sm hover:brightness-105 cursor-pointer disabled:opacity-60"
            >
              {saving
                ? 'Saving...'
                : editingRiffId
                  ? 'Save Changes'
                  : 'Create Riff'}
            </button>
          </div>
        </form>
      </StudioModal>

      {/* Centered Delete Confirmation Modal */}
      <StudioModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-text-primary">
              Delete Riff?
            </h2>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-full p-1.5 liquid-glass-pill text-text-muted hover:text-text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="text-xs text-text-secondary leading-relaxed">
            Remove <strong className="text-text-primary">{deleteTarget?.title}</strong> from your synced Riff Vault? This action cannot be undone.
          </p>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-full px-4 py-2 text-xs font-semibold liquid-glass-pill text-text-secondary cursor-pointer"
            >
              Keep Riff
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void confirmDelete()}
              className="rounded-full bg-rose-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105 cursor-pointer disabled:opacity-60"
            >
              {deleting ? 'Deleting...' : 'Delete Riff'}
            </button>
          </div>
        </div>
      </StudioModal>
    </div>
  )
}
