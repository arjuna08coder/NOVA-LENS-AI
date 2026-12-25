const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const NIM_AUDIO_MODEL =
  process.env.NIM_AUDIO_MODEL || 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning';

export async function GET() {
  const hasGemini = Boolean((process.env.GEMINI_API_KEY || '').trim());
  const hasNvidia = Boolean((process.env.NVIDIA_API_KEY || '').trim());
  const hasGroq = Boolean((process.env.GROQ_API_KEY || '').trim());
  const hasSerpapi = Boolean((process.env.SERPAPI_KEY || '').trim());
  const providers = [];
  if (hasGemini) providers.push('gemini');
  if (hasNvidia) providers.push('nvidia-nim');
  if (hasGroq) providers.push('groq');
  if (hasSerpapi) providers.push('serpapi');

  return Response.json({
    ready: hasGemini || hasNvidia,
    engine: hasGemini ? 'gemini' : hasNvidia ? 'nvidia-nim' : 'none',
    key_present: hasGemini || hasNvidia,
    key_status: {
      gemini: hasGemini,
      nvidia: hasNvidia,
      groq: hasGroq,
      serpapi: hasSerpapi,
    },
    providers,
    model_audit: hasGemini ? GEMINI_MODEL : hasNvidia ? NIM_AUDIO_MODEL : null,
    runtime: 'vercel-serverless',
    hint:
      hasGemini || hasNvidia
        ? null
        : 'Set GEMINI_API_KEY or NVIDIA_API_KEY in Vercel Project Settings -> Environment Variables, then redeploy.',
  });
}
