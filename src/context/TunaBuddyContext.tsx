import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { TunaMood } from '../types/melodysync'
import { TunaBuddyContext, type TunaBubbleState } from './tunaBuddyContextDef'

const ROUTE_MESSAGES: Record<string, { mood: TunaMood; message: string }> = {
  '/tuner': {
    mood: 'FOCUSED',
    message: 'Listening close! Pluck softly and aim for 0 cents.',
  },
  '/chords': {
    mood: 'EXCITED',
    message: 'Tap any chord to inspect voicings—or strum a progression!',
  },
  '/metronome': {
    mood: 'FOCUSED',
    message: 'Lock into the pocket—steady groove beats raw speed.',
  },
  '/vault': {
    mood: 'HAPPY',
    message: 'Your riff ideas are synced privately to your studio vault.',
  },
  '/profile': {
    mood: 'CHEER',
    message: 'Name, calibration & streak are synced! Tap me anytime.',
  },
  '/aicoach': {
    mood: 'HAPPY',
    message: 'Ask for beginner gear, chord progressions, scales, or a 15-min drill!',
  },
}

export function TunaBuddyProvider({ children }: { children: ReactNode }) {
  const [bubble, setBubble] = useState<TunaBubbleState>({
    mood: 'CHILL',
    message: 'Hey! Ready to tune up and groove?',
    showBubble: false,
    eventNonce: 0,
  })

  const react = useCallback((mood: TunaMood, message: string) => {
    setBubble({
      mood,
      message,
      showBubble: true,
      eventNonce: Date.now(),
    })
  }, [])

  const onRouteChanged = useCallback((pathname: string) => {
    const match = ROUTE_MESSAGES[pathname]
    if (!match) {
      setBubble((prev) => ({ ...prev, showBubble: false }))
      return
    }
    setBubble({
      mood: match.mood,
      message: match.message,
      showBubble: true,
      eventNonce: Date.now(),
    })
  }, [])

  const dismissBubble = useCallback(() => {
    setBubble((prev) => ({ ...prev, showBubble: false }))
  }, [])

  useEffect(() => {
    if (!bubble.showBubble) return
    const timer = window.setTimeout(() => {
      setBubble((prev) => ({ ...prev, showBubble: false }))
    }, 4500)
    return () => window.clearTimeout(timer)
  }, [bubble.showBubble, bubble.eventNonce])

  return (
    <TunaBuddyContext.Provider value={{ bubble, react, onRouteChanged, dismissBubble }}>
      {children}
    </TunaBuddyContext.Provider>
  )
}

