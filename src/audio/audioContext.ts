/**
 * Shared singleton Web Audio API context & master compressor bus.
 * Prevents hitting browser AudioContext limits and guards against clipping
 * during polyphonic 6-string strums or concurrent metronome ticks.
 */

let sharedAudioCtx: AudioContext | null = null
let masterBusNode: GainNode | null = null
let cachedNoiseBuffer: AudioBuffer | null = null

interface WebkitAudioWindow extends Window {
  webkitAudioContext?: typeof AudioContext
}

export function getAudioContext(): AudioContext {
  if (typeof window === 'undefined') {
    throw new Error('Web Audio API is unavailable outside the browser.')
  }

  if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
    return sharedAudioCtx
  }

  const AudioCtx =
    window.AudioContext || (window as WebkitAudioWindow).webkitAudioContext
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.')
  }

  sharedAudioCtx = new AudioCtx({ latencyHint: 'interactive' })
  masterBusNode = null
  cachedNoiseBuffer = null
  return sharedAudioCtx
}

export async function ensureAudioContextRunning(): Promise<AudioContext> {
  const ctx = getAudioContext()
  if (ctx.state === 'suspended') {
    await ctx.resume()
  }
  return ctx
}

export function getMasterOutputNode(ctx: AudioContext): GainNode {
  if (masterBusNode && masterBusNode.context === ctx) {
    return masterBusNode
  }

  const inputGain = ctx.createGain()
  inputGain.gain.setValueAtTime(0.92, ctx.currentTime)

  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.setValueAtTime(-14, ctx.currentTime)
  compressor.knee.setValueAtTime(18, ctx.currentTime)
  compressor.ratio.setValueAtTime(6, ctx.currentTime)
  compressor.attack.setValueAtTime(0.003, ctx.currentTime)
  compressor.release.setValueAtTime(0.18, ctx.currentTime)

  inputGain.connect(compressor)
  compressor.connect(ctx.destination)

  masterBusNode = inputGain
  return inputGain
}

/**
 * Shared 120ms white noise buffer for transient pick/woodblock synthesis.
 */
export function getSharedNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.12))
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1
  }
  cachedNoiseBuffer = buffer
  return buffer
}

