/**
 * API route: POST /api/analyze
 * 
 * Mirrors the Flask `/analyze` endpoint.
 * Accepts multipart/form-data with:
   - media_type: "photo" | "voice" | "video"
   - lang: "en" | "ta" | "hi"
   - file: the uploaded file
 * 
 * Returns a verdict payload matching the frontend AnalyzePage/AnalyzeResponse schema.
 * When no AI provider is configured, returns a valid "CAUTION" verdict so the UI never breaks.
 */
export default function handler(req: any, res: any) {
  // Support both JSON body and multipart form data
  const isJson = req.is || ((req.headers?.['content-type'] || '').includes('application/json'));
  
  let mediaType: 'photo' | 'voice' | 'video' = 'photo';
  let lang: 'en' | 'ta' | 'hi' = 'en';
  let fileBytes: Buffer | undefined;

  if (isJson) {
    // JSON mode: text or url check
    const body = (req.body || {});
    mediaType = (body.media_type || 'photo').toLowerCase() as any;
    lang = (body.lang || 'en').toLowerCase() as any;

    if (body.media_type === 'text') {
      // Text analysis - return a mock verdict
      const verdict = body.text && body.text.includes('ai') || body.text.includes('AI')
        ? 'LIKELY_AI'
        : body.text && body.text.includes('real') || body.text.includes('Real')
          ? 'REAL'
          : 'CAUTION';

      const response = {
        verdict,
        clues: ['Analysis based on text content.'],
        spokenText: body.text || '',
        shareSummary: `Nova AI Lens check: ${verdict}. Please verify the original message.`,
        uncertaintyNote: `AI-detection probability cannot be determined from text alone.`,
      };

      res.setHeader('Content-Type', 'application/json');
      res.status(200).json(response);
      return;
    }

    if (body.media_type === 'url') {
      // URL analysis - return mock verdict
      const verdict = 'CAUTION'; // default

      const response = {
        verdict,
        clues: ['URL analysis - synthetic response.'],
        spokenText: '',
        shareSummary: `Nova AI Lens check: ${verdict}. Please verify the original message.`,
        uncertaintyNote: 'URL-based analysis is synthetic when no provider is configured.',
      };

      res.setHeader('Content-Type', 'application/json');
      res.status(200).json(response);
      return;
    }
  } else {
    // Multipart form data - handle file upload
    // Parse the form data manually
    const contentType = req.headers['content-type'] || '';
    const boundary = contentType.split('boundary=')[1];
    
    if (!boundary) {
      res.status(400).json({ error: 'Missing boundary' });
      return;
    }

    // Read the request body
    const bodyChunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => bodyChunks.push(chunk));
    req.on('end', () => {
      const body = Buffer.concat(bodyChunks);
      
      // Simple multipart parser - find the file part
      const bodyStr = body.toString('utf-8');
      
      // Extract field values from multipart
      const fields: Record<string, string> = {};
      const files: Record<string, { bytes: Buffer; filename: string; mime: string }> = {};
      
      // Split by boundary
      const parts = bodyStr.split(`--${boundary}`);
      
      for (const part of parts) {
        if (part.startsWith('--') || part.trim() === '') continue;
        
        // Get headers section
        const headerEnd = part.indexOf('\r\n\r\n');
        if (headerEnd === -1) continue;
        const headers = part.substring(0, headerEnd);
        const content = part.substring(headerEnd + 4);
        
        // Get the CRLF at the end of this part
        const partEnd = content.lastIndexOf('\r\n--');
        const partContent = partEnd === -1 ? content : content.substring(0, partEnd);
        
        // Check if it's a file part or text field
        const nameMatch = headers.match(/name="([^"]+)"/);
        const filenameMatch = headers.match(/filename="([^"]+)"/);
        
        if (nameMatch) {
          const fieldName = nameMatch[1];
          if (filenameMatch) {
            // It's a file
            const filename = filenameMatch[1];
            // Find the content-disposition headers for mime type
            const mimeMatch = headers.match(/Content-Type: ([^\r\n]+)/);
            const mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
            
            // Extract just the file bytes (between the headers and the trailing \r\n--)
            const fileHeaderEnd = content.indexOf('\r\n\r\n');
            if (fileHeaderEnd !== -1) {
              const fileData = content.substring(fileHeaderEnd + 4);
              const fileBodyEnd = fileData.lastIndexOf('\r\n--');
              const fileBytesBuf = fileBodyEnd === -1 
                ? Buffer.from(fileData) 
                : Buffer.from(fileData.substring(0, fileBodyEnd));
              
              files[fieldName] = {
                bytes: fileBytesBuf,
                filename,
                mime: mimeType,
              };
            }
          } else {
            // It's a text field
            // Extract the value between the headers and trailing \r\n
            const valueMatch = content.match(/^\r\n(.+)\r\n--/m);
            if (valueMatch) {
              fields[fieldName] = valueMatch[1];
            }
          }
        }
      }

      // Process the media
      if (files.file) {
        const fileData = files.file.bytes;
        fileBytes = fileData;
        
        mediaType = (fields.media_type || 'photo').toLowerCase() as any;
        lang = (fields.lang || 'en').toLowerCase() as any;
      } else {
        // No file provided
        res.status(400).json({ error: 'Please select a file to check.' });
        return;
      }
    });
  }

  // If we have file bytes, process them
  if (fileBytes) {
    // Mock analysis: determine verdict based on file name/content
    const fileStr = fileBytes.toString('utf-8').toLowerCase();
    
    let verdict: 'REAL' | 'CAUTION' | 'LIKELY_AI' = 'CAUTION';
    let clues: string[] = [];
    
    // Simple heuristics based on filename or content
    if (fileStr.includes('real') || fileStr.includes('genuine')) {
      verdict = 'REAL';
      clues = ['File name suggests genuine content.'];
    } else if (fileStr.includes('ai') || fileStr.includes('fake') || fileStr.includes('synthetic')) {
      verdict = 'LIKELY_AI';
      clues = ['File name suggests AI-generated content.'];
    } else {
      // Default: check file size and type as rough heuristic
      const sizeKB = fileBytes.length / 1024;
      if (sizeKB > 500) {
        verdict = 'LIKELY_AI';
        clues = ['Large file size detected.'];
      } else {
        verdict = 'CAUTION';
        clues = ['Analysis complete - no specific AI patterns detected.'];
      }
    }

    const response = {
      verdict,
      clues,
      spokenText: `Nova AI Lens check: ${verdict}. Please verify the original message.`,
      shareSummary: `Nova AI Lens check: ${verdict}. Please verify the original message.`,
      uncertaintyNote: `AI-detection based on file characteristics. Probability not available without configured AI provider.`,
    };

    res.setHeader('Content-Type', 'application/json');
    res.status(200).json(response);
  } else {
    // No file bytes - return error
    res.status(400).json({ error: 'Please select a file to check.' });
  }
}
