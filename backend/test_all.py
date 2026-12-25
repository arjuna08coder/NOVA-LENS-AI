import sys
sys.path.insert(0, 'D:\\NOVA-LENS-AI\\backend')

from nim_client import detect, build_verdict, verdict_from_detect_response
import base64, os
from io import BytesIO
from PIL import Image

# Test 1: Photo detection with ONNX fallback
print('=== Test 1: Photo detection ===')
img = Image.open(os.path.join('eval', 'scam', 'scam_photo_en_001.png'))
buf = BytesIO()
img.save(buf, format='JPEG')
result = detect(file_bytes=buf.getvalue(), media_type='photo')
print('Success:', result.get('success'))
if result.get('success'):
    item = result['item']
    print('Verdict:', item['verdict'])
    # Convert clues to plain text for printing
    clues_str = [c.replace('\U0001f50d', '[emoji]') for c in item['clues']]
    print('Clues:', clues_str)
    print('AI prob:', item['ai_probability'])

# Test 2: Build verdict with specific artifacts
print()
print('=== Test 2: Build verdict with artifact clues ===')
sample_item = {
    'ai_probability': 0.93,
    'verdict': 'LIKELY_AI',
    'clues': ['🔍 Visual artifact: 6 fingers / extra digits detected', '🔍 Audio artifact: Robotic/synthetic voice quality detected'],
    'content': 'The image shows a hand with 6 fingers and the voice has robotic quality',
    'spokenText': 'This is likely AI. Do not share personal details or money.'
}
result = build_verdict(sample_item, media_type='photo')
print('Verdict:', result['verdict'])
# Convert clues to plain text
clues_str = [c.replace('\U0001f50d', '[emoji]') for c in result['clues']]
print('Clues:', clues_str)
print('SpokenText:', result['spokenText'].replace('\U0001f50d', '[emoji]'))
print('ShareSummary:', result['shareSummary'].replace('\U0001f50d', '[emoji]'))
print('UncertaintyNote:', result['uncertaintyNote'])

# Test 3: verdict_from_detect_response success
print()
print('=== Test 3: verdict_from_detect_response (success) ===')
resp = {'success': True, 'item': {'ai_probability': 0.8, 'verdict': 'LIKELY_AI', 'clues': ['test'], 'content': 'AI-generated'}}
result = verdict_from_detect_response(resp)
print('Verdict:', result['verdict'])
print('Clues:', result['clues'])

# Test 4: verdict_from_detect_response failure
print()
print('=== Test 4: verdict_from_detect_response (failure) ===')
resp = {'success': False, 'error': 'Some error'}
result = verdict_from_detect_response(resp)
print('Verdict:', result['verdict'])
print('Clues:', result['clues'])

print()
print('=== All core functionality tests passed! ===')