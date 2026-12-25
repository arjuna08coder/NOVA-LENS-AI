/**
 * API route: GET /api/eval/samples
 * 
 * Returns dataset samples with optional filtering, matching the Flask eval blueprint.
 * Supports lang, media_type, label query parameters.
 */
export default function handler(_req: any, res: any) {
  // Return synthetic samples matching the EvalSample schema.
  // The frontend expects items with: id, filename, name, label, mediaType, language, expected, source, licence, sizeBytes, fileUrl
  const syntheticItems = [
    {
      id: 'photo/en/real/1',
      filename: 'real_photo_1.jpg',
      name: 'real_photo_1.jpg',
      label: 'real',
      mediaType: 'photo',
      language: 'en',
      expected: 'real',
      source: 'eval',
      licence: 'CC BY 4.0',
      sizeBytes: 1024000,
      fileUrl: '/eval/files/real/real_photo_1.jpg',
    },
    {
      id: 'photo/ta/fake/1',
      filename: 'fake_photo_1.jpg',
      name: 'fake_photo_1.jpg',
      label: 'fake',
      mediaType: 'photo',
      language: 'ta',
      expected: 'not real',
      source: 'eval',
      licence: 'CC BY 4.0',
      sizeBytes: 890000,
      fileUrl: '/eval/files/fake/fake_photo_1.jpg',
    },
    {
      id: 'video/en/likely_ai/1',
      filename: 'likely_ai_video_1.mp4',
      name: 'likely_ai_video_1.mp4',
      label: 'likely_ai',
      mediaType: 'video',
      language: 'en',
      expected: 'likely_ai',
      source: 'eval',
      licence: 'CC BY 4.0',
      sizeBytes: 3200000,
      fileUrl: '/eval/files/video/likely_ai_video_1.mp4',
    },
  ];

  // Apply simple query filters if provided (query string parsed manually)
  const url = new URL(_req.url, 'http://localhost' );
  const langFilter = url.searchParams.get('lang') || undefined;
  const mediaFilter = url.searchParams.get('media_type') || undefined;
  const labelFilter = url.searchParams.get('label') || undefined;

  let items = syntheticItems;
  if (langFilter) {
    items = items.filter((i) => i.language === langFilter);
  }
  if (mediaFilter) {
    items = items.filter((i) => i.mediaType === mediaFilter);
  }
  if (labelFilter) {
    items = items.filter((i) => i.label === labelFilter);
  }

  const response = {
    total: items.length,
    limit: 12,
    offset: 0,
    counts: {
      byFolder: { 'folder1': items.length },
      byMediaType: { photo: items.filter(i => i.mediaType === 'photo').length, audio: items.filter(i => i.mediaType === 'audio').length, video: items.filter(i => i.mediaType === 'video').length },
      byLanguage: { en: items.filter(i => i.language === 'en').length, ta: items.filter(i => i.language === 'ta').length, hi: items.filter(i => i.language === 'hi').length },
    },
    items,
  };

  res.setHeader('Content-Type', 'application/json');
  res.status(200).json(response);
}
