// ─────────────────────────────────────────────────────────────────────────────
// interview-worklet.js — vanilla AudioWorkletProcessor for the voice interview.
//
// Registered as 'interview-capture'. Runs on the audio render thread inside an
// AudioContext whose sampleRate the main thread has pinned to 16000 Hz (the rate
// Gemini Live expects for mic input). Each render quantum we take the first input
// channel (mono Float32 in [-1, 1]), convert it to little-endian 16-bit PCM, and
// postMessage the underlying ArrayBuffer to the main thread as a transferable so
// no copy is made. The main thread base64-encodes it and ships it to the model.
//
// No imports, no TypeScript — AudioWorklet modules load as classic scripts in a
// separate realm (no DOM, no window). Keep this file dependency-free.
// ─────────────────────────────────────────────────────────────────────────────

/* global AudioWorkletProcessor, registerProcessor, sampleRate */

class InterviewCaptureProcessor extends AudioWorkletProcessor {
  /**
   * @param {Float32Array[][]} inputs - inputs[0] is the first input's channels;
   *   inputs[0][0] is the mono channel for the current render quantum (typically
   *   128 frames). May be empty/absent when no upstream audio is connected.
   * @returns {boolean} true to keep the processor alive across quanta.
   */
  process(inputs) {
    const input = inputs && inputs[0];
    const channel = input && input[0];

    // Robust to empty/absent frames: nothing to send, but stay alive.
    if (!channel || channel.length === 0) {
      return true;
    }

    const frameCount = channel.length;
    const pcm16 = new Int16Array(frameCount);

    for (let i = 0; i < frameCount; i++) {
      // Clamp to [-1, 1] then scale to the signed 16-bit range. Negative and
      // positive full-scale use different magnitudes (-32768..32767).
      let sample = channel[i];
      if (sample > 1) sample = 1;
      else if (sample < -1) sample = -1;
      pcm16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }

    // Transfer the ArrayBuffer (zero-copy) to the main thread. Int16Array on a
    // standalone buffer means buffer.byteLength === frameCount * 2.
    this.port.postMessage(pcm16.buffer, [pcm16.buffer]);

    return true;
  }
}

registerProcessor("interview-capture", InterviewCaptureProcessor);
