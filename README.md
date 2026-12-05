# MelodySync Web Studio

**Tune • Groove • Create** — A 60fps web companion to the MelodySync Android guitar studio, sharing the same live Firebase backend (`melodysync-d20aa`), Obsidian & Analog Amber design language, real-time audio DSP, and Tuna AI assistant.

---

## 1. Design System: *Obsidian & Analog Amber*

MelodySync avoids generic AI neon palettes in favor of a studio-hardware look inspired by pro audio interfaces:

| Token | Obsidian Dark | Alabaster Day | Role |
| :--- | :--- | :--- | :--- |
| **Canvas** | `#09090B` | `#F8F9FA` | True obsidian / crisp alabaster backdrop |
| **Surface** | `#121215` | `#FFFFFF` | Primary specular-bordered studio cards |
| **Surface Elevated** | `#1A1A1F` | `#F1F3F5` | Inputs, control tracks, user chat bubbles |
| **Analog Amber** | `#F59E0B` | `#D97706` | Active indicators, finger dots, streak flame |
| **Live Emerald** | `#34D399` | `#16A34A` | Pitch lock (`±3c`), live sync status |
| **Error Coral** | `#FB7185` | `#DC2626` | Very flat/sharp cues, broken streak, delete |
| **Primary CTA** | `#F4F4F5` / `#09090B` | `#111113` / `#FFFFFF` | Monochrome high-contrast studio actions |

---

## 2. Tech Stack & Folder Architecture

- **Framework:** React 19 + TypeScript 7 + Vite 8 (with `React.lazy` route splitting & Rolldown vendor chunking for `firebase-vendor`, `motion-vendor`, and `react-vendor`)
- **Styling & Motion:** Tailwind CSS v4 (`@tailwindcss/vite`) + Framer Motion (`useMotionValue`, `useSpring`, `layoutId`, `AnimatePresence`)
- **Audio DSP:** Native Web Audio API (`AudioContext`, `AnalyserNode`, `BiquadFilterNode`, `DynamicsCompressorNode`, `getUserMedia`)
- **Backend:** Firebase JS SDK (`firebase/auth`, `firebase/firestore` with persistent multi-tab local cache)
- **Icons & Linting:** `lucide-react` + `oxlint`

```text
src/
├── audio/            # Singleton AudioContext bus, YIN pitch detector, acoustic synth, lookahead metronome
├── components/
│   ├── canvas/       # 60fps CosmicUniverseCanvas (DPR capped <= 2, visibility pause)
│   ├── chords/       # Physics-animated SVG AnimatedFretboard
│   ├── layout/       # Skippable 1.4s SplashIntro
│   ├── metronome/    # 85-tick interactive RotaryDial
│   ├── tuna/         # FloatingTunaMascot & TunaBotBadge
│   ├── tuner/        # 60fps MotionValue/Canvas TunerDial
│   └── ui/           # Specular-border StudioCard, StudioButton, StudioPill
├── context/          # ThemeContext, ToastContext, AuthContext, TunaBuddyContext
├── data/             # 16 guitar chord voicings & categories
├── hooks/            # useAuth, useTheme, useToast, useTunaBuddy
├── layouts/          # StudioShell (Desktop sidebar + Mobile LiquidGlassBottomDock)
├── pages/            # AuthPage, TunerPage, ChordsPage, MetronomePage, VaultPage, TunaAiPage, ProfilePage
├── services/         # firebase.ts, authService.ts, profileService.ts, vaultService.ts, tunaAiService.ts
├── types/            # Core TypeScript interfaces
└── utils/            # Design token springs & progression chord parser/player
```

---

## 3. Android ↔ Web Feature Comparison

| Feature | Android (`com.smamove.melodysync`) | MelodySync Web | Parity & Enhancements |
| :--- | :--- | :--- | :--- |
| **Splash & Backdrop** | `SplashWarpBackdrop` + `CosmicUniverseCanvas` | `SplashIntro` + `CosmicUniverseCanvas` | Skippable 1.4s boot, DPR cap, tab-visibility pause, reduced motion |
| **Authentication** | Email/Password + Guest Mode | Email/Password + Password Reset + Guest Mode | `localStorage` offline parity + Display Name on Sign Up |
| **Guitar Tuner** | 44.1 kHz autocorrelation + 6 strings | 4096-FFT YIN detector + `MotionValue` needle | Wired `432–444 Hz` A4 calibration, Precision mode & 6 alternate tunings |
| **Chord Library** | 14 chords + Compose `CanvasFretboard` | 16 chords + SVG `AnimatedFretboard` | Physics string wave animations, Down/Up/Arpeggio strum, Progression Builder |
| **Metronome** | `30–240 BPM` rotary dial + 11 meters | `40–240 BPM` 85-tick dial + 11 meters | `AudioContext.currentTime` 25ms lookahead scheduler, wheel & drag dial |
| **Riff Vault** | Firestore `vault_riffs` (`"|||"`) | Real-time `onSnapshot` + Guest `localStorage` | Added Edit modal, filter tags, delete confirm & one-click **Strum Riff** |
| **Profile & Streaks** | `user_profiles` + Happy/Angry Tuna modal | `onSnapshot` sync + Milestone card | Added `"Log Today's Practice"` check-in & live Firestore sync indicator |
| **Tuna AI & Buddy** | `TunaBrainEngine` + `TunaBuddyOverlay` | `tunaAiService` + `FloatingTunaMascot` | Built-in offline theory/routines/gear + playable/saveable AI chord cards |

---

## 4. Firebase Auth, Guest Mode & Firestore Schema

- **Project ID:** `melodysync-d20aa`
- **Authentication:** Firebase Email/Password (`signInWithEmailAndPassword`, `createUserWithEmailAndPassword`, `sendPasswordResetEmail`) plus seamless **Offline Guest Mode** (`localStorage`).
- **Firestore Collections (100% Android Compatible):**
  - `user_profiles/<normalized_email>` (document ID = `email.trim().toLowerCase().replace(/\//g, '_')`):
    - `email` (`string`)
    - `display_name` (`string`)
    - `streak_count` (`number`, minimum `1`)
    - `last_streak_date` (`string | null`, `"yyyy-MM-dd"`)
    - `reference_pitch_hz` (`number`, `432–444`, default `440`)
    - `theme_preference` (`"dark" | "light"`)
    - `precise_needle_mode` (`boolean`)
    - `haptic_feedback` (`boolean`)
  - `vault_riffs/<auto_id>` (queried with `where("owner_id", "==", email)` + `orderBy("created_at_ms", "desc")`):
    - `title` (`string`)
    - `chords` (`string` packed with `"|||"`: `progression|||tuning|||tempoBpm|||keySignature|||dateCreated`)
    - `notes` (`string`)
    - `owner_id` (`string`, normalized lowercase email)
    - `created_at_ms` (`number`, epoch ms)

---

## 5. Web Audio DSP & Tuna AI Architecture

- **Shared Audio Bus (`src/audio/audioContext.ts`):** Singleton `AudioContext` feeding a master `DynamicsCompressorNode` (`-14 dB` threshold, `6:1` ratio) to prevent clipping across polyphonic chord strums and metronome ticks.
- **YIN Pitch Detector (`src/audio/pitchDetector.ts`):** Disables `echoCancellation`, `noiseSuppression`, and `autoGainControl` for pure string harmonics; executes zero-allocation YIN CMND (`60–950 Hz`, `0.68` clarity gate, parabolic peak interpolation) in `requestAnimationFrame` and pushes directly to Framer Motion `MotionValue`s to maintain 60fps without per-frame React re-renders.
- **Steel-String Synth (`src/audio/chordSynth.ts`):** Dual ±1.8c detuned `Triangle` fundamentals, `Sawtooth` overtones, H2 shimmer, sweeping low-pass filter envelope, and bandpass pick noise transient with `38–42ms` strum stagger or `145ms` arpeggio roll.
- **Lookahead Metronome (`src/audio/metronomeClock.ts`):** `25ms` interval scheduling clicks `100ms` ahead on `AudioContext.currentTime`, synced with `requestAnimationFrame` visual beat events and `TapTempoTracker`.
- **Tuna AI Coach (`src/services/tunaAiService.ts`):** Built-in zero-key deterministic music theory, songwriting, alternate tuning, BPM delay, and practice routine engine, with optional user-supplied local Ollama (`http://localhost:11434/v1`) or personal Gemini key stored strictly in browser `localStorage`.

---

## 6. Local Setup & Production Build

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and supply your Firebase Web App credentials (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`). Never commit `.env.local`.

3. **Run development server:**
   ```bash
   npm run dev
   ```

4. **Lint & build for production:**
   ```bash
   npm run lint
   npm run build
   ```
