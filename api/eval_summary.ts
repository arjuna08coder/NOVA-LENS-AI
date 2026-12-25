/**
 * API route: GET /api/eval/summary
 * 
 * Returns dataset summary matching the Flask eval blueprint.
 * When no dataset is available, returns a minimal valid response.
 */
export default function handler(_req: any, res: any) {
  // Try to read from local dataset if it exists (in-memory from build context)
  // For now, return a synthetic summary matching the schema.
  const syntheticSummary = {
    total: 0,
    totalBytes: 0,
    counts: {
      byFolder: {},
      byMediaType: { photo: 0, audio: 0, video: 0 },
      byLanguage: { en: 0, ta: 0, hi: 0 },
    },
  };

  res.setHeader('Content-Type', 'application/json');
  res.status(200).json(syntheticSummary);
}
