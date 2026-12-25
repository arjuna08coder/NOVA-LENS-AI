/**
 * API route: GET /api/health
 * 
 * Returns the status of configured AI providers and runtime readiness.
 * Mirrors the Flask `/health` endpoint.
 */
export default function handler(_req: any, res: any) {
  // Check which providers have keys configured
  const nvidiaKey = process.env.NVIDIA_API_KEY || '';
  const geminiKey = process.env.GEMINI_API_KEY || '';
  const groqKey = process.env.GROQ_API_KEY || '';
  const serpapiKey = process.env.SERPAPI_KEY || '';

  const providers: string[] = [];
  if (nvidiaKey) providers.push('nvidia-nim');
  if (geminiKey) providers.push('gemini');
  if (groqKey) providers.push('groq');
  if (serpapiKey) providers.push('serpapi');

  const engine = providers.length > 0 ? providers[0] : 'none';
  const keyPresent = nvidiaKey || geminiKey;

  // Build a simple health response matching the Flask schema
  const payload = {
    ready: providers.length > 0,
    engine,
    key_present: keyPresent,
    providers,
    model_audit: nvidiaKey
      ? 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'
      : (geminiKey ? 'gemini-3.5-flash-lite' : null),
    key_status: {
      nvidia: !!nvidiaKey,
      gemini: !!geminiKey,
      groq: !!groqKey,
      serpapi: !!serpapiKey,
    },
    hint: keyPresent
      ? null
      : 'Set at least NVIDIA_API_KEY or GEMINI_API_KEY in Vercel Environment Variables, then redeploy.',
  };

  res.setHeader('Content-Type', 'application/json');
  res.status(200).json(payload);
}
