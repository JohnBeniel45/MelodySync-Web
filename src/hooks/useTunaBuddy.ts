import { useContext } from 'react'
import { TunaBuddyContext } from '../context/tunaBuddyContextDef'

export function useTunaBuddy() {
  const ctx = useContext(TunaBuddyContext)
  if (!ctx) {
    throw new Error('useTunaBuddy must be used inside a TunaBuddyProvider')
  }
  return ctx
}

