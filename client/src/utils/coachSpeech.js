let currentAudio = null;
let currentUrl = null;

export function stopCoachSpeech() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

export async function speakCoachLine({ text, voiceId = 'af_heart', pitch = 1, rate = 1, maxMs = 4000 }) {
  stopCoachSpeech();
  if (!text) return;

  try {
    const res = await fetch('/api/users/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ text, voice_id: voiceId }),
    });
    if (!res.ok) throw new Error('TTS failed');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    currentUrl = url;
    const audio = new Audio(url);
    currentAudio = audio;

    await new Promise((resolve) => {
      const timer = setTimeout(resolve, maxMs);
      audio.onended = () => {
        clearTimeout(timer);
        resolve();
      };
      audio.onerror = () => {
        clearTimeout(timer);
        resolve();
      };
      audio.play().catch(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  } catch {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, maxMs);
        const utter = new SpeechSynthesisUtterance(text);
        utter.pitch = pitch;
        utter.rate = rate;
        utter.onend = () => {
          clearTimeout(timer);
          resolve();
        };
        utter.onerror = () => {
          clearTimeout(timer);
          resolve();
        };
        window.speechSynthesis.speak(utter);
      });
    }
  }
}
