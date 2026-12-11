import { readSave, writeSave } from './save.js'
export function sound() {
  let ctx,
    volume,
    wind,
    music,
    mute = Boolean(readSave('muted', false))
  let time = 0,
    beat = 0
  function start() {
    if (!ctx) {
      ctx = new AudioContext()
      volume = ctx.createGain()
      volume.connect(ctx.destination)
      volume.gain.value = mute ? 0 : 0.45
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
      const channel = buffer.getChannelData(0)
      for (let i = 0; i < channel.length; i++) channel[i] = 2 * Math.random() - 1
      const hiss = ctx.createBufferSource()
      hiss.buffer = buffer
      hiss.loop = true
      wind = ctx.createBiquadFilter()
      wind.type = 'lowpass'
      wind.frequency.value = 310
      const amp = ctx.createGain()
      amp.gain.value = 0.18
      hiss.connect(wind)
      wind.connect(amp)
      amp.connect(volume)
      hiss.start()
      music = ctx.createGain()
      music.connect(volume)
      music.gain.value = 0.36
      const echo = ctx.createDelay(1.8)
      echo.delayTime.value = 0.57
      const feedback = ctx.createGain()
      feedback.gain.value = 0.38
      music.connect(echo)
      echo.connect(feedback)
      feedback.connect(echo)
      feedback.connect(volume)
    }
    if (ctx.state === 'suspended') ctx.resume()
  }
  function tone(f, length, strength, delay = 0, attack = 0.026) {
    if (!ctx || mute) return
    const s = ctx.createOscillator(),
      gain = ctx.createGain(),
      now = ctx.currentTime + delay
    s.type = 'sine'
    s.frequency.setValueAtTime(f, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(strength, now + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length)
    s.connect(gain)
    gain.connect(music)
    s.start(now)
    s.stop(now + length)
  }
  function play(event) {
    if (event === 'call' || event === 'found' || event === 'complete') {
      const notes = [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98, 1760]
      notes.slice(0, event === 'call' ? 3 : event === 'found' ? 5 : 8).forEach((f, i) => {
        tone(f, 4, 0.34 / (1 + i * 0.36), i * 0.155, 0.046)
        tone(f * 2.004, 2, 0.075 / (i + 1), i * 0.155)
      })
    } else if (event === 'jump') tone(392, 0.63, 0.089)
    else if (event === 'land') tone(103, 0.35, 0.21)
  }
  function update(dt, glide) {
    if (!ctx || mute) return
    wind.frequency.setTargetAtTime((glide ? 765 : 320) + sinus(ctx.currentTime) * 76, ctx.currentTime, 0.37)
    time -= dt
    if (time < 0) {
      const f = [146.83, 110, 123.47, 98, 146.83, 164.81, 123.47, 110][beat++ % 8]
      tone(f, 8, 0.142, 0, 1.76)
      tone(f * 1.5, 8, 0.085, 0.24, 1.66)
      tone(f * 3, 5, 0.06, 2.18, 0.82)
      time = 5.1
    }
  }
  function sinus(t) {
    return Math.sin(t * 0.68) + 0.23 * Math.sin(t * 0.13)
  }
  return {
    start,
    play,
    update,
    get muted() {
      return mute
    },
    toggle() {
      start()
      mute = !mute
      volume.gain.setTargetAtTime(mute ? 0 : 0.45, ctx.currentTime, 0.06)
      writeSave('muted', mute)
      if (!mute) play('call')
    },
    pause(on) {
      if (ctx) on ? ctx.suspend() : ctx.resume()
    },
  }
}
