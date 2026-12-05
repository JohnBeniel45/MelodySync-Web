import type {
  TunaActionLink,
  TunaAiReply,
  TunaModelTierId,
  TunaProductBuyLink,
} from '../types/melodysync'

export interface TunaModelTierMeta {
  id: TunaModelTierId
  title: string
  tierBadge: string
  connectivityBadge: string
  description: string
}

export const TUNA_MODEL_TIERS: TunaModelTierMeta[] = [
  {
    id: 'low',
    title: 'Tuna Instant',
    tierBadge: 'Low • Ultra-Fast',
    connectivityBadge: '100% Offline • Built-in',
    description:
      'Works instantly in-browser with zero keys or servers—built-in music theory, progressions, alternate tunings, practice drills & gear tools.',
  },
  {
    id: 'medium',
    title: 'Qwen 3 (4B Local/Cloud)',
    tierBadge: 'Medium • Balanced AI',
    connectivityBadge: 'BYO Endpoint + Live Reference',
    description:
      'Balanced generative model via your local Ollama server (localhost:11434) or personal API key, with automatic Tuna Instant fallback.',
  },
  {
    id: 'high',
    title: 'Gemma 3 (4B Local/Cloud)',
    tierBadge: 'High • Deep AI',
    connectivityBadge: 'BYO Endpoint + Live Reference',
    description:
      'Rich songwriting, custom arrangement & theory coaching via your local Gemma 3 server or personal Gemini key, with Tuna Instant fallback.',
  },
]

const CHROMATIC_NOTES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const

const OFFICIAL_BRAND_SITES: Record<string, string> = {
  Roland: 'https://www.roland.com/global/',
  Yamaha: 'https://in.yamaha.com/en/products/musical_instruments/index.html',
  Alesis: 'https://www.alesis.com/',
  Casio: 'https://www.casio.com/in/electronic-musical-instruments/',
  Fender: 'https://www.fender.com/',
  Ibanez: 'https://www.ibanez.com/',
  Taylor: 'https://www.taylorguitars.com/',
  Martin: 'https://www.martinguitar.com/',
  Cort: 'https://www.cortguitars.com/',
  Boss: 'https://www.boss.info/global/',
  Focusrite: 'https://focusrite.com/',
  Shure: 'https://www.shure.com/en-IN',
  'Audio-Technica': 'https://www.audio-technica.com/',
  Akai: 'https://www.akaipro.com/',
  Korg: 'https://www.korg.com/',
  Gibson: 'https://www.gibson.com/',
  Epiphone: 'https://www.epiphone.com/',
  Marshall: 'https://www.marshall.com/',
  Zoom: 'https://zoomcorp.com/',
}

const STORAGE_CUSTOM_OLLAMA_KEY = 'melodysync_tuna_ollama_url'
const STORAGE_CUSTOM_GEMINI_KEY = 'melodysync_tuna_gemini_key'

let lastRootNote = 'C'
let lastGearQuery: string | null = null
let replyVariantIndex = 0
const recentTurns: Array<{ user: string; assistant: string }> = []

function nextVariantIndex(bucketSize: number): number {
  const idx = replyVariantIndex % bucketSize
  replyVariantIndex += 1
  return idx
}

function containsAny(text: string, ...keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw))
}

function isGreetingPrompt(lower: string): boolean {
  const cleaned = lower
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return false
  const greetings = new Set([
    'hi',
    'hii',
    'hello',
    'hey',
    'heyy',
    'yo',
    'sup',
    'whats up',
    'how are you',
  ])
  const tokens = cleaned.split(' ')
  return (
    greetings.has(cleaned) ||
    (tokens.length <= 7 &&
      containsAny(cleaned, 'how are you', 'what s up', 'whats up', 'hello', 'hey '))
  )
}

function extractRootNote(prompt: string): string | null {
  const match = /\b([A-G]#?b?)\b/i.exec(prompt)
  if (!match) return null
  const raw = match[1].toUpperCase()
  const flatMap: Record<string, string> = {
    DB: 'C#',
    EB: 'D#',
    GB: 'F#',
    AB: 'G#',
    BB: 'A#',
  }
  const normalized = flatMap[raw] ?? raw
  return CHROMATIC_NOTES.includes(normalized as (typeof CHROMATIC_NOTES)[number])
    ? normalized
    : null
}

function buildProductBuyLinks(
  items: Array<{ name: string; officialLabel: string; officialUrl: string }>,
): TunaProductBuyLink[] {
  return items.map((item) => {
    const encoded = encodeURIComponent(item.name)
    return {
      name: item.name,
      amazonUrl: `https://www.amazon.in/s?k=${encoded}`,
      flipkartUrl: `https://www.flipkart.com/search?q=${encoded}`,
      officialLabel: item.officialLabel,
      officialUrl: item.officialUrl,
    }
  })
}

function buildStoreLinks(query: string, brandLabel: string, brandUrl: string): TunaActionLink[] {
  const encoded = encodeURIComponent(query)
  return [
    { label: 'Amazon India', url: `https://www.amazon.in/s?k=${encoded}` },
    { label: 'Flipkart', url: `https://www.flipkart.com/search?q=${encoded}` },
    { label: brandLabel, url: brandUrl },
  ]
}

function hasBuyingIntent(lower: string): boolean {
  return containsAny(
    lower,
    'recommend',
    'buy',
    'purchase',
    'link',
    'amazon',
    'flipkart',
    'price',
    'cost',
    'shop',
    'store',
    'order',
    'best ',
    'suggest',
    'budget',
    'under ',
    'where to get',
    'website',
    'official',
    'top ',
  )
}

function resolveShoppingLinks(
  userPrompt: string,
  replyText: string,
  existingLinks: TunaActionLink[],
): TunaActionLink[] {
  const lower = userPrompt.toLowerCase()
  const nonShopping =
    containsAny(
      lower,
      'chord progression',
      'write a song',
      'lyrics',
      'chords for',
      'bpm',
      'delay time',
      'scale',
      'key of',
      'tuning',
      'practice routine',
    ) && !containsAny(lower, 'buy', 'link', 'amazon', 'flipkart', 'price', 'recommend')

  if (nonShopping) return existingLinks

  const buyingIntent = hasBuyingIntent(lower)
  const brandEntry = Object.entries(OFFICIAL_BRAND_SITES).find(
    ([brand]) =>
      replyText.toLowerCase().includes(brand.toLowerCase()) ||
      lower.includes(brand.toLowerCase()),
  )

  if (!buyingIntent && !brandEntry) return existingLinks

  let extractedQuery: string | null = null
  if (brandEntry) {
    const brandRegex = new RegExp(
      `\\b(${brandEntry[0]}\\s+[A-Za-z0-9][A-Za-z0-9\\-]*(\\s+[A-Za-z0-9\\-]+)?)`,
      'i',
    )
    extractedQuery =
      brandRegex.exec(replyText)?.[1]?.trim() ??
      brandRegex.exec(userPrompt)?.[1]?.trim() ??
      null
  }

  if (!extractedQuery) {
    const cleaned = userPrompt
      .replace(
        /\b(i|want|need|looking|please|can you|could you|recommend|suggest|give|me|a|an|the|best|good|top|budget|cheap|affordable|for|beginners|beginner|intermediate|advanced|pro|buy|buying|purchase|link|links|url|amazon|flipkart|official|website|site|store|shop|price|cost|in|india|that|this|it|to|on|of|from|where|get)\b/gi,
        ' ',
      )
      .replace(/[^a-zA-Z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (cleaned.length >= 2) extractedQuery = cleaned
  }

  const finalQuery = (extractedQuery ?? lastGearQuery)?.slice(0, 60).trim()
  if (!finalQuery) return existingLinks

  lastGearQuery = finalQuery
  const encoded = encodeURIComponent(finalQuery)
  const officialLabel = brandEntry ? `${brandEntry[0]} Official` : 'Bajaao India'
  const officialUrl = brandEntry
    ? brandEntry[1]
    : `https://www.bajaao.com/search?q=${encoded}`

  return buildStoreLinks(finalQuery, officialLabel, officialUrl)
}

function buildDynamicMusicTheoryReply(lower: string, root: string): TunaAiReply {
  const rootIdx = Math.max(0, CHROMATIC_NOTES.indexOf(root as (typeof CHROMATIC_NOTES)[number]))
  const noteAt = (semi: number) => CHROMATIC_NOTES[(rootIdx + semi) % 12]

  if (containsAny(lower, 'neo-soul', 'neosoul', 'neo soul', 'r&b', 'rnb', 'smooth')) {
    const prog =
      root === 'A'
        ? 'Am7 - D9 - Gmaj7 - Cmaj7'
        : `${noteAt(0)}m7 - ${noteAt(5)}7 - ${noteAt(10)}maj7 - ${noteAt(3)}maj7`
    return {
      text: `For a lush **Neo-Soul** groove in ${root}, try **${prog}** at ~84 BPM. Let the 7th and 9th extensions ring cleanly with a gentle thumb-and-fingers pluck or Island Groove strum!`,
      moodTag: 'Neo-Soul',
      followUpSuggestions: [
        'Chord substitutes for C - G - Am - F',
        'Jazz 2-5-1 progression in C',
      ],
      saveableRiffTitle: `${root} Neo-Soul Progression`,
      saveableProgression: prog,
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'jazz', '2-5-1', 'ii-v-i', '2 5 1', 'bebop')) {
    const prog = `${noteAt(2)}m7 - ${noteAt(7)}7 - ${noteAt(0)}maj7`
    return {
      text: `A classic **Jazz ii–V–I** turnaround in ${root} is **${prog}** (around 108 BPM). Target the 3rds and 7ths of each chord for smooth voice-leading!`,
      moodTag: 'Jazz 2-5-1',
      followUpSuggestions: [
        `Neo-soul guitar progression in ${root}`,
        'Explain Dorian mode for guitar soloing',
      ],
      saveableRiffTitle: `${root} Jazz ii-V-I`,
      saveableProgression: prog,
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'blues', '12 bar', '12-bar', 'shuffle')) {
    const prog = `${noteAt(0)}7 - ${noteAt(5)}7 - ${noteAt(0)}7 - ${noteAt(7)}7`
    return {
      text: `For a gritty **12-Bar Blues** turnaround in ${root}, lock into **${prog}** with a relaxed shuffle feel and ${root} minor pentatonic licks between chord changes.`,
      moodTag: 'Blues Shuffle',
      followUpSuggestions: [
        `A minor pentatonic scale tips`,
        `Mixolydian mode over ${root}7`,
      ],
      saveableRiffTitle: `${root} Blues Turnaround`,
      saveableProgression: prog,
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'spanish', 'flamenco', 'andalusian', 'phrygian')) {
    const prog = `${noteAt(0)}m - ${noteAt(10)} - ${noteAt(8)} - ${noteAt(7)}7`
    return {
      text: `An iconic **Spanish / Andalusian** cadence in ${root}m is **${prog}**—the dominant 7th chord on the V gives that unmistakable flamenco pull back to ${root}m!`,
      moodTag: 'Spanish Cadence',
      followUpSuggestions: [
        'Strumming patterns for acoustic rhythm',
        `Minor progression in ${root}`,
      ],
      saveableRiffTitle: `${root}m Flamenco Cadence`,
      saveableProgression: prog,
      links: [],
      poweredByLocalLlm: false,
    }
  }

  const isMinor = containsAny(lower, 'sad', 'minor', 'lofi', 'lo-fi', 'dark', 'melancholic', 'emotional')
  if (isMinor) {
    const prog = `${noteAt(0)}m - ${noteAt(8)} - ${noteAt(3)} - ${noteAt(10)}`
    const scaleNotes = [0, 2, 3, 5, 7, 8, 10].map(noteAt).join(' - ')
    return {
      text: `A natural minor progression in **${root}m** is **${prog}**, built from the ${root} natural minor scale (${scaleNotes}) at ~82 BPM in 4/4.`,
      moodTag: 'Minor Chords',
      followUpSuggestions: [
        `Build a major chord progression in ${root}`,
        'Chord substitutes for C - G - Am - F',
      ],
      saveableRiffTitle: `${root} Minor Groove`,
      saveableProgression: prog,
      links: [],
      poweredByLocalLlm: false,
    }
  }

  const prog = `${noteAt(0)} - ${noteAt(7)} - ${noteAt(9)}m - ${noteAt(5)}`
  const scaleNotes = [0, 2, 4, 5, 7, 9, 11].map(noteAt).join(' - ')
  return {
    text: `A classic major progression in **${root}** is **${prog}**, built from the ${root} major scale (${scaleNotes}) at ~108 BPM in 4/4.`,
    moodTag: 'Major Chords',
    followUpSuggestions: [
      `Try a minor progression in ${root}`,
      'Chord substitutes for C - G - Am - F',
    ],
    saveableRiffTitle: `${root} Major Progression`,
    saveableProgression: prog,
    links: [],
    poweredByLocalLlm: false,
  }
}

function buildSongWithChordsAndTune(prompt: string, lower: string): TunaAiReply {
  const root = extractRootNote(prompt) ?? lastRootNote
  lastRootNote = root
  const rootIdx = Math.max(0, CHROMATIC_NOTES.indexOf(root as (typeof CHROMATIC_NOTES)[number]))
  const noteAt = (semi: number) => CHROMATIC_NOTES[(rootIdx + semi) % 12]

  const isSad = containsAny(
    lower,
    'sad',
    'heartbreak',
    'rain',
    'night',
    'alone',
    'miss',
    'emotional',
    'slow',
    'calm',
    'minor',
  )

  const topic =
    prompt
      .replace(
        /\b(give me a|can you give me a|write a|make a|create a|song idea|song about|song on|song for|lyrics|lyric|chorus|verse|hook|compose|melody for|with chords|and tune|ideas|please)\b/gi,
        ' ',
      )
      .replace(/\s+/g, ' ')
      .trim() || 'late night resonance'

  const isNostalgic = containsAny(lower, 'school', 'college', 'friends', 'memory', 'childhood', 'campus')
  const chords = isSad
    ? `${noteAt(9)}m - ${noteAt(5)} - ${noteAt(0)} - ${noteAt(7)}`
    : isNostalgic
      ? 'G - D - Em - C'
      : `${noteAt(0)} - ${noteAt(7)} - ${noteAt(9)}m - ${noteAt(5)}`

  const tempoAndFeel = isSad
    ? '76 BPM in 4/4 with Acoustic Ballad picking'
    : isNostalgic
      ? '96 BPM in 4/4 with Island Groove (D - D U - U D U)'
      : '108 BPM in 4/4 with Island Groove (D - D U - U D U)'

  const lyrics = isSad
    ? `Verse:\nQuiet hours settling in the room,\nTracing thoughts of ${topic} through the gloom,\nEvery honest feeling still stays clear,\nEven when the weight feels heavy here.\n\nChorus:\nBreathe in slow and let the tension fade,\nThere is still a spark in what we made,\nEvery measured step becomes a line we sing,\nFinding steady ground in everything.`
    : `Verse:\nOpen sky and a focused pace,\nFocusing on ${topic} in this space,\nShaping every story, clear and true,\nBuilding something lasting out of what we do.\n\nChorus:\nLet the rhythm lift you off the ground,\nEvery honest detail makes a sound,\nCarrying the melody until the day is done,\nStepping forward into morning sun.`

  return {
    text: `This draft uses the chord progression ${chords} at ${tempoAndFeel}.\n\n${lyrics}`,
    moodTag: 'Song + Chords',
    saveableRiffTitle: `Song: ${topic.slice(0, 24)}`,
    saveableProgression: chords,
    followUpSuggestions: [
      'Create a minor-key version of this song',
      'Build a chord progression in G major',
      'Delay time at 108 BPM',
    ],
    links: [],
    poweredByLocalLlm: false,
  }
}

function trySolveMathOrBpm(lower: string): TunaAiReply | null {
  if (lower.includes('bpm') && containsAny(lower, 'delay', 'ms', 'millisecond', 'time')) {
    const match = /\b(\d{2,3})\b/.exec(lower)
    const bpm = match ? Number.parseInt(match[1], 10) : 0
    if (bpm > 0) {
      const quarterMs = Math.round(60000 / bpm)
      const eighthMs = Math.round(quarterMs / 2)
      const dottedEighthMs = Math.round(quarterMs * 0.75)
      return {
        text: `At ${bpm} BPM, a quarter note is ${quarterMs} ms, a dotted eighth note is ${dottedEighthMs} ms, and an eighth note is ${eighthMs} ms.`,
        moodTag: 'BPM Timing',
        followUpSuggestions: [
          'Build a chord progression in C major',
          'Design a 15-minute guitar practice routine',
        ],
        links: [],
        saveableRiffTitle: null,
        saveableProgression: null,
        poweredByLocalLlm: false,
      }
    }
  }

  const expr = /(-?\d+(?:\.\d+)?)\s*([+\-*/x])\s*(-?\d+(?:\.\d+)?)/.exec(lower)
  if (expr) {
    const a = Number(expr[1])
    const op = expr[2]
    const b = Number(expr[3])
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const ans =
        op === '+'
          ? a + b
          : op === '-'
            ? a - b
            : op === '*' || op === 'x'
              ? a * b
              : b !== 0
                ? a / b
                : null
      if (ans !== null) {
        const formatted = Number.isInteger(ans) ? String(ans) : ans.toFixed(2)
        return {
          text: `${a} ${op} ${b} equals ${formatted}.`,
          moodTag: 'Calculation',
          followUpSuggestions: ['Delay time at 120 BPM', 'Build a chord progression in G major'],
          links: [],
          saveableRiffTitle: null,
          saveableProgression: null,
          poweredByLocalLlm: false,
        }
      }
    }
  }
  return null
}

function buildStructuredReply(prompt: string, userName: string): TunaAiReply {
  const lower = prompt.toLowerCase()
  const musicianName = userName.trim() || 'Musician'

  if (containsAny(lower, 'stay') && containsAny(lower, 'bieber', 'laroi', 'chord', 'guitar', 'song')) {
    return {
      text: 'You can play "Stay" on guitar with a capo on the 1st fret using open chords G, Em, C, and D at roughly 170 BPM with a crisp eighth-note groove.',
      moodTag: 'Song Chords',
      saveableRiffTitle: 'Stay — Chords',
      saveableProgression: 'G -> Em -> C -> D (Capo 1)',
      followUpSuggestions: [
        'Chords for Perfect by Ed Sheeran',
        'Build a chord progression in G major',
        'Write a verse & chorus with guitar chords',
      ],
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'perfect') && containsAny(lower, 'ed sheeran', 'sheeran', 'chord', 'guitar', 'song')) {
    return {
      text: 'You can play "Perfect" on guitar with a capo on the 1st fret using G, Em, C, and D in a gentle 6/8 feel around 63 BPM, walking into Em with a D/F# bass note.',
      moodTag: 'Song Chords',
      saveableRiffTitle: 'Perfect — Chords',
      saveableProgression: 'G -> Em -> C -> D (Capo 1)',
      followUpSuggestions: [
        'Chords for Stay by Justin Bieber',
        'Build a chord progression in G major',
        'Write a verse & chorus with guitar chords',
      ],
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'substitute', 'substitutes', 'substitution', 'spice up', 'replace chord')) {
    return {
      text: 'Upgrade **C – G – Am – F** with colorful acoustic extensions: try **Cmaj7 – G – Am7 – Fmaj7** for dreamy warmth, or swap in **Cadd9 – G – Em7 – Fmaj7** for shimmering open top strings!',
      moodTag: 'Chord Substitutions',
      saveableRiffTitle: 'Lush Pop Substitutions',
      saveableProgression: 'Cmaj7 - G - Am7 - Fmaj7',
      followUpSuggestions: [
        'Neo-soul guitar progression in A minor',
        'Jazz 2-5-1 progression in C',
      ],
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'fingerstyle', 'fingerpicking', 'travis', 'pima', 'plucking')) {
    return {
      text: 'For flowing **fingerstyle** picking, assign thumb (**P**) to the bass root (E/A/D) and **i – m – a** to strings G–B–e. Try a **P – i – m – a – m – i** pattern at 78 BPM over **Am7 – Fmaj7 – Cmaj7 – G**!',
      moodTag: 'Fingerstyle',
      saveableRiffTitle: 'Fingerstyle PIMA Flow',
      saveableProgression: 'Am7 - Fmaj7 - Cmaj7 - G',
      followUpSuggestions: [
        '10-minute fingerstyle warmup drill',
        'Dreamy DADGAD riff idea at 92 BPM',
      ],
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'barre', 'f chord', 'buzz', 'mute string')) {
    return {
      text: 'To nail clean **barre chords** without buzzing: 1) Roll your index finger slightly onto its bony outer edge, 2) Keep it right behind the fret wire, and 3) Pull gently from your elbow rather than squeezing hard with your thumb. Practice **F – C – Dm – G**!',
      moodTag: 'Barre Technique',
      saveableRiffTitle: 'Clean Barre Practice',
      saveableProgression: 'F - C - Dm - G',
      followUpSuggestions: [
        '10-minute fingerstyle warmup drill',
        'Beginner acoustic guitar recommendations',
      ],
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'dorian', 'mixolydian', 'lydian', 'phrygian', 'mode')) {
    return {
      text: containsAny(lower, 'mixolydian')
        ? '**Mixolydian** is a major scale with a **b7** (e.g., A Mixolydian: `A B C# D E F# G`), ideal for rock/blues jams over **A7 – G – D – A**!'
        : '**Dorian** is a natural minor scale with a bright **raised 6th** (e.g., A Dorian: `A B C D E F# G`). Try soloing in A Dorian over **Am7 – D9**!',
      moodTag: 'Guitar Modes',
      saveableRiffTitle: containsAny(lower, 'mixolydian')
        ? 'Mixolydian Jam'
        : 'A Dorian Groove',
      saveableProgression: containsAny(lower, 'mixolydian')
        ? 'A7 - G - D - A'
        : 'Am7 - D9 - Am7 - D9',
      followUpSuggestions: [
        'Neo-soul guitar progression in A minor',
        'Blues turnaround in A',
      ],
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'dadgad', 'drop d', 'open g', 'open d', 'eb standard', 'alternate tuning', 'tunings')) {
    return {
      text: '• **Drop D** (`D-A-D-G-B-E`): 1-finger power chords for rock.\n• **DADGAD** (`D-A-D-G-A-D`): lush Celtic/ambient drones (**Dsus4 – C – G – D**).\n• **Open G** (`D-G-D-G-B-D`): Keith Richards / slide resonance.\n• **Open D** (`D-A-D-F#-A-D`) & **Eb Standard** (`Eb-Ab-Db-Gb-Bb-Eb`). Open the **Tuner** tab presets to tune right in!',
      moodTag: 'Alternate Tunings',
      saveableRiffTitle: 'Ambient DADGAD Drone',
      saveableProgression: 'Dsus4 - C - G - D',
      followUpSuggestions: [
        'Dreamy DADGAD riff idea at 92 BPM',
        'Design a 15-minute guitar practice routine',
      ],
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'practice', 'routine', 'warm up', 'warmup', 'technique', 'spider', '15-minute', '10-minute')) {
    return {
      text: `Focused studio drill for ${musicianName}:\n1) **3 min:** Chromatic spider walk (1-2-3-4) at 72 BPM.\n2) **4 min:** Clean chord switches (**C – Am – F – G**) on beat 1.\n3) **3 min:** Island Groove strumming (**D - D U - U D U**) in the pocket!`,
      moodTag: 'Practice Routine',
      saveableRiffTitle: '10-Min Warmup Progression',
      saveableProgression: 'C - Am - F - G',
      followUpSuggestions: [
        'Fingerstyle picking patterns',
        'Explore DADGAD & Drop D alternate tunings',
      ],
      links: [],
      poweredByLocalLlm: false,
    }
  }

  if (
    containsAny(
      lower,
      'song idea',
      'write a song',
      'song about',
      'song on',
      'song for',
      'lyrics',
      'lyric',
      'chorus',
      'verse',
      'hook',
      'compose',
    ) ||
    (containsAny(lower, 'song', 'idea') &&
      containsAny(lower, 'school', 'college', 'friends', 'rain', 'love', 'night', 'travel', 'dream', 'summer'))
  ) {
    return buildSongWithChordsAndTune(prompt, lower)
  }

  if (containsAny(lower, 'chord', 'progression', 'scale', 'notes in', 'key of')) {
    const detectedRoot = extractRootNote(prompt) ?? lastRootNote
    lastRootNote = detectedRoot
    return buildDynamicMusicTheoryReply(lower, detectedRoot)
  }

  if (containsAny(lower, 'keyboard', 'piano', 'synth', 'casio', 'yamaha', 'roland', 'kawai', 'keys')) {
    return {
      text: 'Strong intermediate stage keyboard and digital piano options include the Roland FP-30X for weighted hammer action, the Yamaha PSR-E383 or P-145 for reliable tones, and the Casio CT-X3000 for versatile arrangement.',
      moodTag: 'Keyboard Guide',
      links: buildStoreLinks(
        'Roland FP-30X Yamaha PSR-E383 keyboard',
        'Yamaha Official',
        'https://in.yamaha.com/en/products/musical_instruments/keyboards/portable_keyboards/index.html',
      ),
      followUpSuggestions: [
        'Recommend an intermediate acoustic guitar',
        'Build a chord progression in G major',
      ],
      saveableRiffTitle: null,
      saveableProgression: null,
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'strum', 'strumming', 'rhythm pattern', 'upstroke')) {
    const patterns = [
      'Try the classic **D – D – U – U – D – U** campfire pattern at 85 BPM. Keep your wrist loose and let your arm keep moving silently on the missed beats!',
      'For driving acoustic pop, accent beats 2 and 4 with **D – DU – DU – DU** while muting slightly with your picking palm for percussive punch.',
      'For a relaxed ballad feel in 6/8, try **D – d – u – D – d – u** (accenting beat 1 and beat 4) over G – Em – C – D.',
    ]
    const pick = patterns[nextVariantIndex(patterns.length)]
    return {
      text: pick,
      moodTag: 'Rhythm Groove',
      links: [],
      followUpSuggestions: [
        'Build a chord progression in G major',
        'Design a 15-minute guitar practice routine',
      ],
      saveableRiffTitle: 'Strumming Practice Groove',
      saveableProgression: 'G - Em - C - D',
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'scale', 'pentatonic', 'solo', 'improvise', 'mode')) {
    const scaleTips = [
      'Start with the **A Minor Pentatonic Box 1** (frets 5–8 on low E: `5-8, 5-7, 5-7, 5-7, 5-8, 5-8`). Practice ascending at 80 BPM in eighth notes, then bend the 7th fret on G string for expressive vibrato.',
      'To connect chord tones cleanly, target the **3rd or 5th of each chord** as you land on beat 1—try playing E Minor Pentatonic over `Em - C - G - D`!',
    ]
    return {
      text: scaleTips[nextVariantIndex(scaleTips.length)],
      moodTag: 'Scale & Solo',
      links: [],
      followUpSuggestions: [
        'Build a chord progression in A minor',
        '10-minute fingerstyle warmup drill',
      ],
      saveableRiffTitle: 'Minor Pentatonic Jam',
      saveableProgression: 'Am - F - C - G',
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'routine', 'warmup', 'warm up', 'spider', 'practice drill', '15-minute', '10-minute')) {
    const routines = [
      '**15-Min Focused Routine:**\n• 3 min: Spider chromatic walk (1-2-3-4) at 72 BPM\n• 5 min: Clean chord switches (`G ↔ Cadd9 ↔ D ↔ Em7`)\n• 4 min: D-D-U-U-D-U strumming pocket\n• 3 min: Improvise or play a Riff Vault idea!',
      '**10-Min Acoustic Warmup:**\n• 3 min: Alternate-picking open strings at 80 BPM\n• 4 min: Fingerpicking pattern (`P - i - m - a - m - i`) over `Am7 - Fmaj7 - C - G`\n• 3 min: Clean barre chord transitions (`F` and `Bm`).',
    ]
    return {
      text: routines[nextVariantIndex(routines.length)],
      moodTag: 'Practice Coach',
      links: [],
      followUpSuggestions: [
        'Beginner acoustic guitar recommendations',
        'Explore DADGAD & Drop D alternate tunings',
      ],
      saveableRiffTitle: 'Warmup Chord Cycle',
      saveableProgression: 'G - Cadd9 - D - Em7',
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'string', 'strings', 'capo', 'pick', 'picks', 'clip-on', 'accessory', 'accessories')) {
    return {
      text: 'Essential acoustic guitar accessories: **Elixir Nanoweb Phosphor Bronze** strings for long-lasting bright tone, a **Kyser Quick-Change Capo** for effortless key changes, and a **D\'Addario Eclipse Clip-On Tuner** plus **Dunlop Tortex Picks**.',
      moodTag: 'Guitar Accessories',
      links: [],
      products: buildProductBuyLinks([
        {
          name: 'Elixir Nanoweb Acoustic Strings',
          officialLabel: 'Elixir Official',
          officialUrl: 'https://www.elixirstrings.com/',
        },
        {
          name: 'Kyser Quick-Change Capo',
          officialLabel: 'Kyser Official',
          officialUrl: 'https://www.kysermusical.com/',
        },
        {
          name: "D'Addario Eclipse Clip-On Tuner",
          officialLabel: "D'Addario Official",
          officialUrl: 'https://www.daddario.com/',
        },
      ]),
      followUpSuggestions: [
        'Recommend a beginner acoustic guitar',
        'Design a 15-minute guitar practice routine',
      ],
      saveableRiffTitle: null,
      saveableProgression: null,
      poweredByLocalLlm: false,
    }
  }

  if (containsAny(lower, 'guitar', 'acoustic', 'electric', 'strat', 'fender', 'ibanez', 'cort', 'taylor', 'martin', 'yamaha', 'squier')) {
    const isBeginner = containsAny(
      lower,
      'beginner',
      'begineer',
      'beginer',
      'starter',
      'first guitar',
      'newbie',
      'learning',
      'start playing',
    )
    const wantsElectric = containsAny(lower, 'electric', 'strat', 'tele', 'les paul', 'pacifica', 'squier', 'amp')
    const wantsClassical = containsAny(lower, 'classical', 'nylon', 'spanish')

    if (isBeginner && wantsElectric) {
      const electricReplies = [
        'For a **beginner electric guitar**, the **Yamaha Pacifica 112V** or **Squier Classic Vibe \'50s/\'60s Stratocaster** are top picks—comfortable slim necks, versatile HSS/SSS pickups, and rock-solid tuning stability.',
        'Another great **starter electric** setup is the **Yamaha Pacifica 112V** or **Squier Classic Vibe Stratocaster** paired with a compact practice amp for clean blues, rock, and indie tones.',
      ]
      return {
        text: electricReplies[nextVariantIndex(electricReplies.length)],
        moodTag: 'Beginner Electric',
        links: [],
        products: buildProductBuyLinks([
          {
            name: 'Yamaha Pacifica 112V',
            officialLabel: 'Yamaha Official',
            officialUrl:
              'https://yamahamusicstore.in/musical-instruments/guitars/electric-guitars.html',
          },
          {
            name: 'Squier Classic Vibe Stratocaster',
            officialLabel: 'Fender Official',
            officialUrl: 'https://www.fender.com',
          },
        ]),
        followUpSuggestions: [
          'Recommend a beginner acoustic guitar',
          'Design a 15-minute guitar practice routine',
        ],
        saveableRiffTitle: null,
        saveableProgression: null,
        poweredByLocalLlm: false,
      }
    }

    if (isBeginner && wantsClassical) {
      return {
        text: 'For a gentle **beginner nylon-string / classical guitar**, try the **Cordoba C5** (solid cedar top, warm tone) or **Yamaha C40II**—nylon strings are much softer on beginner fingertips while building clean left-hand spacing.',
        moodTag: 'Beginner Nylon',
        links: [],
        products: buildProductBuyLinks([
          {
            name: 'Cordoba C5 Classical Guitar',
            officialLabel: 'Cordoba Official',
            officialUrl: 'https://www.cordobaguitars.com',
          },
          {
            name: 'Yamaha C40II Classical Guitar',
            officialLabel: 'Yamaha Official',
            officialUrl:
              'https://yamahamusicstore.in/musical-instruments/guitars/classical-guitars.html',
          },
        ]),
        followUpSuggestions: [
          'Recommend a beginner steel-string acoustic',
          'Design a 15-minute guitar practice routine',
        ],
        saveableRiffTitle: null,
        saveableProgression: null,
        poweredByLocalLlm: false,
      }
    }

    if (isBeginner) {
      const beginnerReplies = [
        'For a **beginner acoustic guitar**, go with the **Yamaha FG800** (or **Yamaha F310** on a tighter budget) or the **Fender CD-60S**—both feature comfortable rolled neck edges and low factory action.',
        'If you want a smooth **first acoustic guitar**, check out the **Yamaha FG800**, **Yamaha F310**, or **Fender CD-60S**—all three hold tuning reliably and feel forgiving on beginner fingers.',
      ]
      return {
        text: beginnerReplies[nextVariantIndex(beginnerReplies.length)],
        moodTag: 'Beginner Gear',
        links: [],
        products: buildProductBuyLinks([
          {
            name: 'Yamaha FG800',
            officialLabel: 'Yamaha Official',
            officialUrl:
              'https://yamahamusicstore.in/musical-instruments/guitars/acoustic-guitars.html',
          },
          {
            name: 'Yamaha F310',
            officialLabel: 'Yamaha Official',
            officialUrl:
              'https://yamahamusicstore.in/musical-instruments/guitars/acoustic-guitars.html',
          },
          {
            name: 'Fender CD-60S',
            officialLabel: 'Fender Official',
            officialUrl: 'https://www.fender.com',
          },
        ]),
        followUpSuggestions: [
          'Recommend a beginner electric guitar',
          'Design a 15-minute guitar practice routine',
        ],
        saveableRiffTitle: null,
        saveableProgression: null,
        poweredByLocalLlm: false,
      }
    }

    const intermediateReplies = [
      'Solid **intermediate guitar** choices include the **Taylor Academy 10e** for effortless armrest comfort, the **Yamaha FSX800C** for cutaway acoustic-electric versatility, and the **Ibanez AEG50** for slim playability.',
      'For recording-ready **intermediate acoustics**, check out the **Taylor Academy 10e**, **Yamaha FSX800C**, or **Cordoba C5**—warm projection that records cleanly through any studio mic.',
    ]
    return {
      text: intermediateReplies[nextVariantIndex(intermediateReplies.length)],
      moodTag: 'Guitar Guide',
      links: [],
      products: buildProductBuyLinks([
        {
          name: 'Taylor Academy 10e',
          officialLabel: 'Taylor Official',
          officialUrl: 'https://www.taylorguitars.com',
        },
        {
          name: 'Yamaha FSX800C',
          officialLabel: 'Yamaha Official',
          officialUrl:
            'https://yamahamusicstore.in/musical-instruments/guitars/acoustic-guitars.html',
        },
        {
          name: 'Ibanez AEG50',
          officialLabel: 'Ibanez Official',
          officialUrl: 'https://www.ibanez.com',
        },
      ]),
      followUpSuggestions: [
        'Recommend a beginner acoustic guitar',
        'Explore DADGAD & Drop D alternate tunings',
      ],
      saveableRiffTitle: null,
      saveableProgression: null,
      poweredByLocalLlm: false,
    }
  }

  const mathOrBpm = trySolveMathOrBpm(lower)
  if (mathOrBpm) return mathOrBpm

  if (isGreetingPrompt(lower)) {
    return {
      text: `Hey ${musicianName}! I'm ready to help—ask me about guitar chords, progressions, alternate tunings, practice routines, BPM delay math, or gear tips.`,
      moodTag: 'Tuna Studio AI',
      followUpSuggestions: [
        'Build a chord progression in G major',
        'Design a 15-minute guitar practice routine',
        'Explore DADGAD & Drop D alternate tunings',
      ],
      links: [],
      saveableRiffTitle: null,
      saveableProgression: null,
      poweredByLocalLlm: false,
    }
  }

  return {
    text: `Ask me for any key's chord progression (e.g. "minor progression in A"), song chords, alternate tunings like DADGAD, BPM delay timings, or a 15-minute practice routine!`,
    moodTag: 'Tuna Studio AI',
    followUpSuggestions: [
      'Build a chord progression in G major',
      'Chords for Perfect by Ed Sheeran',
      'Design a 15-minute guitar practice routine',
    ],
    links: [],
    saveableRiffTitle: null,
    saveableProgression: null,
    poweredByLocalLlm: false,
  }
}

export const tunaAiService = {
  getConfiguredEndpoints(): { ollamaUrl: string; hasGeminiKey: boolean } {
    if (typeof window === 'undefined') {
      return { ollamaUrl: '', hasGeminiKey: false }
    }
    const storedOllama = window.localStorage.getItem(STORAGE_CUSTOM_OLLAMA_KEY) ?? ''
    const envOllama = import.meta.env.VITE_OLLAMA_BASE_URL ?? ''
    const storedGemini = window.localStorage.getItem(STORAGE_CUSTOM_GEMINI_KEY) ?? ''
    return {
      ollamaUrl: storedOllama || envOllama,
      hasGeminiKey: Boolean(storedGemini.trim()),
    }
  },

  saveCustomEndpoints(ollamaUrl: string, geminiKey: string): void {
    if (typeof window === 'undefined') return
    if (ollamaUrl.trim()) {
      window.localStorage.setItem(STORAGE_CUSTOM_OLLAMA_KEY, ollamaUrl.trim())
    } else {
      window.localStorage.removeItem(STORAGE_CUSTOM_OLLAMA_KEY)
    }
    if (geminiKey.trim()) {
      window.localStorage.setItem(STORAGE_CUSTOM_GEMINI_KEY, geminiKey.trim())
    } else {
      window.localStorage.removeItem(STORAGE_CUSTOM_GEMINI_KEY)
    }
  },

  resetConversation(): void {
    lastRootNote = 'C'
    lastGearQuery = null
    replyVariantIndex = 0
    recentTurns.length = 0
  },

  async streamReply(
    rawPrompt: string,
    userName: string,
    tier: TunaModelTierId,
    onPartial: (partial: TunaAiReply) => void,
    signal?: AbortSignal,
  ): Promise<TunaAiReply> {
    const prompt = rawPrompt.trim()
    const structured = buildStructuredReply(prompt, userName)
    const { ollamaUrl } = this.getConfiguredEndpoints()
    const geminiKey =
      typeof window !== 'undefined'
        ? (window.localStorage.getItem(STORAGE_CUSTOM_GEMINI_KEY) ?? '').trim()
        : ''

    // Optional BYO Server / Ollama or Gemini REST streaming when Medium/High tier is chosen
    if (tier !== 'low' && ollamaUrl && !isGreetingPrompt(prompt.toLowerCase())) {
      try {
        const modelName = tier === 'high' ? 'gemma3:4b' : 'qwen3:4b'
        const cleanBase = ollamaUrl.replace(/\/+$/, '')
        const endpoint = cleanBase.endsWith('/chat/completions')
          ? cleanBase
          : `${cleanBase}/chat/completions`

        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            model: modelName,
            stream: true,
            temperature: 0.3,
            max_tokens: 320,
            messages: [
              {
                role: 'system',
                content: `You are Tuna, a concise guitar and music studio AI assistant for ${userName} inside MelodySync. Keep answers practical and under 130 words.`,
              },
              ...recentTurns.flatMap((t) => [
                { role: 'user', content: t.user },
                { role: 'assistant', content: t.assistant },
              ]),
              { role: 'user', content: prompt },
            ],
          }),
        })

        if (resp.ok && resp.body) {
          const reader = resp.body.getReader()
          const decoder = new TextDecoder()
          let acc = ''

          while (true) {
            const { value, done } = await reader.read()
            if (done) break
            const chunk = decoder.decode(value, { stream: true })
            for (const line of chunk.split('\n')) {
              const trimmed = line.trim()
              if (!trimmed.startsWith('data:')) continue
              const payload = trimmed.slice(5).trim()
              if (payload === '[DONE]') break
              try {
                const parsed = JSON.parse(payload) as {
                  choices?: Array<{ delta?: { content?: string } }>
                }
                const token = parsed.choices?.[0]?.delta?.content ?? ''
                if (token) {
                  acc += token
                  onPartial({
                    ...structured,
                    text: acc,
                    moodTag: `${tier === 'high' ? 'Gemma 3' : 'Qwen 3'} • Local`,
                    links: resolveShoppingLinks(prompt, acc, structured.links),
                    poweredByLocalLlm: true,
                  })
                }
              } catch {
                // Ignore partial SSE JSON frames
              }
            }
          }

          if (acc.trim()) {
            const finalReply: TunaAiReply = {
              ...structured,
              text: acc.trim(),
              moodTag: `${tier === 'high' ? 'Gemma 3' : 'Qwen 3'} • Local`,
              links: resolveShoppingLinks(prompt, acc, structured.links),
              poweredByLocalLlm: true,
            }
            if (recentTurns.length >= 4) recentTurns.shift()
            recentTurns.push({ user: prompt, assistant: finalReply.text.slice(0, 260) })
            return finalReply
          }
        }
      } catch (err) {
        if ((err as { name?: string }).name === 'AbortError') {
          throw err
        }
        // Gracefully fall through to Gemini or built-in Tuna Instant engine
      }
    }

    if (tier !== 'low' && geminiKey) {
      try {
        const modelId = tier === 'high' ? 'gemini-2.5-flash' : 'gemini-2.5-flash-lite'
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal,
            body: JSON.stringify({
              systemInstruction: {
                parts: [
                  {
                    text: `You are Tuna, a concise guitar and music studio AI assistant for ${userName} inside MelodySync.`,
                  },
                ],
              },
              contents: [{ parts: [{ text: prompt }] }],
            }),
          },
        )
        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
          }
          const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
          if (text) {
            const finalReply: TunaAiReply = {
              ...structured,
              text,
              moodTag: 'Cloud AI',
              links: resolveShoppingLinks(prompt, text, structured.links),
            }
            onPartial(finalReply)
            if (recentTurns.length >= 4) recentTurns.shift()
            recentTurns.push({ user: prompt, assistant: text.slice(0, 260) })
            return finalReply
          }
        }
      } catch (err) {
        if ((err as { name?: string }).name === 'AbortError') throw err
      }
    }

    // Built-in Tuna Instant streaming word-by-word
    const resolvedLinks = resolveShoppingLinks(prompt, structured.text, structured.links)
    const finalReply: TunaAiReply = { ...structured, links: resolvedLinks }
    const words = finalReply.text.split(' ')
    let built = ''

    for (let i = 0; i < words.length; i++) {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      built = i === 0 ? words[0] : `${built} ${words[i]}`
      onPartial({ ...finalReply, text: built })
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 16)
      })
    }

    if (recentTurns.length >= 4) recentTurns.shift()
    recentTurns.push({ user: prompt, assistant: finalReply.text.slice(0, 260) })
    return finalReply
  },
}
