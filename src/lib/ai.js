const GPU_MODEL = 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC';
const CPU_MODEL = 'onnx-community/Qwen2.5-0.5B-Instruct';

let enginePromise;

async function hasWebGPU() {
  try {
    if (!('gpu' in navigator)) return false;
    return !!(await navigator.gpu.requestAdapter());
  } catch {
    return false;
  }
}

async function loadGPU(onProgress) {
  const { CreateWebWorkerMLCEngine } = await import('@mlc-ai/web-llm');
  const worker = new Worker(new URL('./ai.worker.js', import.meta.url), { type: 'module' });

  let engine;
  try {
    engine = await CreateWebWorkerMLCEngine(worker, GPU_MODEL, {
      initProgressCallback: (p) => onProgress?.(p.text),
    });
  } catch (e) {
    worker.terminate();
    throw e;
  }

  return {
    type: 'gpu',
    async chat(messages, onToken) {
      const stream = await engine.chat.completions.create({
        messages,
        stream: true,
        temperature: 0.3,
      });
      let full = '';
      for await (const chunk of stream) {
        full += chunk.choices[0]?.delta?.content ?? '';
        onToken?.(full);
      }
      return full;
    },
  };
}

async function loadCPU(onProgress) {
  const { pipeline, TextStreamer } = await import('@huggingface/transformers');

  const generator = await pipeline('text-generation', CPU_MODEL, {
    dtype: 'q4',
    device: 'wasm', // CPU
    progress_callback: (p) => {
      if (p.status === 'progress') {
        onProgress?.(`Mengunduh ${p.file}: ${Math.round(p.progress)}%`);
      }
    },
  });

  return {
    type: 'cpu',
    async chat(messages, onToken) {
      let full = '';
      const streamer = new TextStreamer(generator.tokenizer, {
        skip_prompt: true,
        skip_special_tokens: true,
        callback_function: (text) => {
          full += text;
          onToken?.(full);
        },
      });
      await generator(messages, { max_new_tokens: 300, do_sample: false, streamer });
      return full;
    },
  };
}

export function loadEngine(onProgress) {
  if (!enginePromise) {
    enginePromise = (async () => {
      if (await hasWebGPU()) {
        try {
          return await loadGPU(onProgress);
        } catch (e) {
          console.warn('Mode GPU gagal, pindah ke CPU:', e);
          onProgress?.('GPU gagal, pindah ke mode CPU…');
        }
      } else {
        onProgress?.('GPU tidak tersedia, memakai mode CPU…');
      }
      return loadCPU(onProgress);
    })().catch((e) => {
      enginePromise = undefined; // boleh coba lagi
      throw e;
    });
  }
  return enginePromise;
}

export async function askAI(messages, onToken) {
  const engine = await loadEngine();
  return engine.chat(messages, onToken);
}