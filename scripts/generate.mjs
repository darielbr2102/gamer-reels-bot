import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const OFFLINE = process.env.OFFLINE === '1';
const {GEMINI_API_KEY} = process.env;
if (!OFFLINE && !GEMINI_API_KEY) throw new Error('Falta GEMINI_API_KEY');
const MODELS = [process.env.GEMINI_MODEL, 'gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'].filter(Boolean);

const history = JSON.parse(fs.readFileSync('data/history.json', 'utf8'));
const recent = history.slice(-40).map((h) => h.topic);

const prompt = `Eres creador de contenido de Instagram sobre setups gamer y cuartos gamer.
Crea UN Reel nuevo en español: un recorrido visual por un setup o cuarto gamer (iluminación RGB, escritorio, PC, monitores, ambientación, etc.).
Temas ya usados (NO repetir): ${JSON.stringify(recent)}

Responde SOLO con JSON válido, sin texto extra ni markdown:
{
  "topic": "tema corto",
  "hook": "frase gancho de 3 a 6 palabras para el inicio del video",
  "caption": "descripción atractiva de 2-3 líneas con una pregunta al final",
  "hashtags": ["#gamer", "..."]
}`;

async function askGemini() {
  let lastError = '';
  for (let round = 1; round <= 6; round++) {
    for (const model of MODELS) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: {'content-type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY},
        body: JSON.stringify({
          contents: [{parts: [{text: prompt}]}],
          generationConfig: {responseMimeType: 'application/json', temperature: 1},
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
        if (text) {
          console.log('Modelo usado:', model);
          return text;
        }
      }
      lastError = `${model}: HTTP ${res.status} ${await res.text()}`;
      console.log('Falló', lastError.slice(0, 300));
    }
    const wait = 30 * Math.min(round, 4);
    console.log(`Ronda ${round} sin éxito, esperando ${wait} s antes de reintentar...`);
    await new Promise((r) => setTimeout(r, wait * 1000));
  }
  throw new Error('Gemini no respondió. Último error: ' + lastError);
}

const plan = OFFLINE
  ? {topic: 'prueba', hook: 'Tu setup soñado', caption: 'Texto de prueba', hashtags: ['#gamer', '#setup']}
  : JSON.parse((await askGemini()).replace(/```json|```/g, '').trim());

// --- Clips de video (public/clips) ---
const clipsDir = 'public/clips';
const clips = fs.existsSync(clipsDir)
  ? fs.readdirSync(clipsDir).filter((f) => /\.(mp4|mov|webm|m4v)$/i.test(f))
  : [];
if (!clips.length) {
  throw new Error('No hay videos en public/clips. Sube al menos 3 clips .mp4 de setups gamer a esa carpeta.');
}
console.log(`Clips disponibles: ${clips.length}`);

function probeDuration(file) {
  const args = ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file];
  for (const cmd of [['ffprobe'], ['npx', '--no-install', 'remotion', 'ffprobe']]) {
    try {
      const out = execFileSync(cmd[0], [...cmd.slice(1), ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']});
      const d = parseFloat(out.trim());
      if (d > 0) return d;
    } catch {}
  }
  return 5;
}

// Ritmo parecido al de la referencia: plano largo, cortes rápidos y cierre
const PATTERN = [5.5, 2.0, 1.6, 2.0, 2.0, 3.6];
const shuffled = [...clips].sort(() => Math.random() - 0.5);
const durations = {};
const segments = [];
for (const [i, want] of PATTERN.entries()) {
  const name = shuffled[i % shuffled.length];
  durations[name] ??= probeDuration(path.join(clipsDir, name));
  const clipLen = durations[name];
  const duration = Math.min(want, Math.max(1, clipLen - 0.2));
  const maxStart = Math.max(0, clipLen - duration - 0.2);
  segments.push({src: name, start: Math.round(Math.random() * maxStart * 10) / 10, duration});
}

const music = fs.existsSync('public/music.mp3') ? 'music.mp3' : null;
fs.writeFileSync('data/props.json', JSON.stringify({segments, hook: plan.hook || null, music, topic: plan.topic}, null, 2));
fs.writeFileSync('data/caption.txt', `${plan.caption}\n\n${plan.hashtags.join(' ')}`);
console.log('Generado:', plan.topic, '| segmentos:', segments.length, '| música:', music ? 'sí' : 'no');
