export type StrumStrokeType = 'D' | 'U' | 'X' | '-'

export interface StrumStep {
  beatLabel: string
  stroke: StrumStrokeType
  accent?: boolean
}

export interface StrummingPattern {
  id: string
  name: string
  shortLabel: string
  shorthand: string
  timeSignature: '4/4' | '3/4'
  difficulty: 'Beginner' | 'Intermediate'
  bpmDefault: number
  steps: StrumStep[]
}

export const STRUMMING_PATTERNS: StrummingPattern[] = [
  {
    id: 'steady-quarters',
    name: 'Steady Quarter Downs',
    shortLabel: 'Quarters',
    shorthand: 'D - D - D - D',
    timeSignature: '4/4',
    difficulty: 'Beginner',
    bpmDefault: 88,
    steps: [
      { beatLabel: '1', stroke: 'D', accent: true },
      { beatLabel: '&', stroke: '-' },
      { beatLabel: '2', stroke: 'D' },
      { beatLabel: '&', stroke: '-' },
      { beatLabel: '3', stroke: 'D', accent: true },
      { beatLabel: '&', stroke: '-' },
      { beatLabel: '4', stroke: 'D' },
      { beatLabel: '&', stroke: '-' },
    ],
  },
  {
    id: 'island-campfire',
    name: 'Island / Campfire Groove',
    shortLabel: 'Campfire',
    shorthand: 'D - D U - U D U',
    timeSignature: '4/4',
    difficulty: 'Beginner',
    bpmDefault: 96,
    steps: [
      { beatLabel: '1', stroke: 'D' },
      { beatLabel: '&', stroke: '-' },
      { beatLabel: '2', stroke: 'D', accent: true },
      { beatLabel: '&', stroke: 'U' },
      { beatLabel: '3', stroke: '-' },
      { beatLabel: '&', stroke: 'U' },
      { beatLabel: '4', stroke: 'D', accent: true },
      { beatLabel: '&', stroke: 'U' },
    ],
  },
  {
    id: 'pop-rock-drive',
    name: 'Pop / Rock Drive',
    shortLabel: 'Pop Drive',
    shorthand: 'D D U U D U',
    timeSignature: '4/4',
    difficulty: 'Beginner',
    bpmDefault: 106,
    steps: [
      { beatLabel: '1', stroke: 'D', accent: true },
      { beatLabel: '&', stroke: '-' },
      { beatLabel: '2', stroke: 'D', accent: true },
      { beatLabel: '&', stroke: 'U' },
      { beatLabel: '3', stroke: '-' },
      { beatLabel: '&', stroke: 'U' },
      { beatLabel: '4', stroke: 'D', accent: true },
      { beatLabel: '&', stroke: 'U' },
    ],
  },
  {
    id: 'acoustic-ballad',
    name: 'Acoustic Ballad',
    shortLabel: 'Ballad',
    shorthand: 'D - D U D - D U',
    timeSignature: '4/4',
    difficulty: 'Beginner',
    bpmDefault: 78,
    steps: [
      { beatLabel: '1', stroke: 'D' },
      { beatLabel: '&', stroke: '-' },
      { beatLabel: '2', stroke: 'D', accent: true },
      { beatLabel: '&', stroke: 'U' },
      { beatLabel: '3', stroke: 'D' },
      { beatLabel: '&', stroke: '-' },
      { beatLabel: '4', stroke: 'D', accent: true },
      { beatLabel: '&', stroke: 'U' },
    ],
  },
  {
    id: 'percussive-chuck',
    name: 'Percussive Chuck Groove',
    shortLabel: 'Chuck',
    shorthand: 'D - X U - U X U',
    timeSignature: '4/4',
    difficulty: 'Intermediate',
    bpmDefault: 98,
    steps: [
      { beatLabel: '1', stroke: 'D' },
      { beatLabel: '&', stroke: '-' },
      { beatLabel: '2', stroke: 'X', accent: true },
      { beatLabel: '&', stroke: 'U' },
      { beatLabel: '3', stroke: '-' },
      { beatLabel: '&', stroke: 'U' },
      { beatLabel: '4', stroke: 'X', accent: true },
      { beatLabel: '&', stroke: 'U' },
    ],
  },
  {
    id: 'waltz-3-4',
    name: '3/4 Acoustic Waltz',
    shortLabel: '3/4 Waltz',
    shorthand: 'D - D U D U',
    timeSignature: '3/4',
    difficulty: 'Beginner',
    bpmDefault: 102,
    steps: [
      { beatLabel: '1', stroke: 'D', accent: true },
      { beatLabel: '&', stroke: '-' },
      { beatLabel: '2', stroke: 'D' },
      { beatLabel: '&', stroke: 'U' },
      { beatLabel: '3', stroke: 'D' },
      { beatLabel: '&', stroke: 'U' },
    ],
  },
]

