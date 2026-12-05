export type ThemeMode = 'dark' | 'light'

export type ConcertPitchHz = number

export type StreakStatusMode = 'NORMAL' | 'HAPPY' | 'ANGRY'

export interface GuitarStandardString {
  stringNumber: number
  note: string
  octave: number
  targetFrequency: number
  displayName: string
}

export interface GuitarTuningPreset {
  id: string
  name: string
  shortLabel: string
  strings: GuitarStandardString[]
}

export type PitchDetectorErrorCode =
  | 'unsupported'
  | 'denied'
  | 'not-found'
  | 'suspended'
  | 'unknown'

export interface PitchReading {
  frequencyHz: number
  smoothedFrequencyHz: number
  clarity: number
  rms: number
  hasSignal: boolean
  detectedNote: string
  detectedOctave: number
  targetStringIndex: number
  targetString: GuitarStandardString
  targetFrequencyHz: number
  centsDeviation: number
  isInTune: boolean
  timestampMs: number
}

export type ChordCategory = 'all' | 'major' | 'minor' | 'seventh' | 'sus_add' | 'barre'

export interface ChordDiagramData {
  name: string
  shortName: string
  category: 'major' | 'minor' | 'seventh' | 'sus_add'
  isBarre?: boolean
  difficulty: 'Beginner' | 'Intermediate' | 'Barre'
  intervals: string
  baseFret: number
  frets: number[]
  fingers: number[]
  notes: string
}

export interface TimeSignature {
  beatsPerBar: number
  noteValue: number
  label: string
}

export interface MetronomeBeatEvent {
  beatIndex: number
  isAccent: boolean
  bpm: number
  timeSignature: TimeSignature
  audioTime: number
}

export interface RiffIdea {
  id: string
  title: string
  tuning: string
  progression: string
  tempoBpm: number
  keySignature: string
  notes: string
  dateCreated: string
  createdAtMs?: number
}

export interface CloudUserProfile {
  email: string
  display_name: string
  streak_count: number
  last_streak_date: string | null
  reference_pitch_hz?: ConcertPitchHz
  theme_preference?: ThemeMode
  precise_needle_mode?: boolean
  haptic_feedback?: boolean
}

export interface AuthSession {
  uid: string | null
  email: string
  isGuest: boolean
}

export type TunaMood = 'CHILL' | 'FOCUSED' | 'EXCITED' | 'HAPPY' | 'SAD' | 'CHEER'

export type TunaModelTierId = 'low' | 'medium' | 'high'

export interface TunaActionLink {
  label: string
  url: string
}

export interface TunaProductBuyLink {
  name: string
  amazonUrl: string
  flipkartUrl: string
  officialLabel: string
  officialUrl: string
}

export interface TunaAiReply {
  text: string
  moodTag: string
  links: TunaActionLink[]
  products?: TunaProductBuyLink[]
  followUpSuggestions: string[]
  saveableRiffTitle: string | null
  saveableProgression: string | null
  poweredByLocalLlm: boolean
}

export interface TunaChatMessage {
  id: string
  isUser: boolean
  text: string
  moodTag: string
  links: TunaActionLink[]
  products?: TunaProductBuyLink[]
  suggestions: string[]
  saveableRiffTitle: string | null
  saveableProgression: string | null
}
