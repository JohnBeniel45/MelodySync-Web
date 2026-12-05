import { createContext } from 'react'
import type { TunaMood } from '../types/melodysync'

export interface TunaBubbleState {
  mood: TunaMood
  message: string
  showBubble: boolean
  eventNonce: number
}

export interface TunaBuddyContextValue {
  bubble: TunaBubbleState
  react: (mood: TunaMood, message: string) => void
  onRouteChanged: (pathname: string) => void
  dismissBubble: () => void
}

export const TunaBuddyContext = createContext<TunaBuddyContextValue | null>(null)

