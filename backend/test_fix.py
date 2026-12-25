from nim_client import detect, build_verdict, verdict_from_detect_response, configured

# Test 1: Check the function signatures work
print("=== Test 1: Import check ===")
print("All functions imported successfully")

# Test 2: Verify build_verdict structure
print("\n=== Test 2: build_verdict structure ===")
sample_item = {
    "ai_probability": 0.93,
    "verdict": "LIKELY_AI",
    "clues": ["test clue 1", "test clue 2"],
    "content": "The image shows a hand with 6 fingers and the voice has robotic quality",
    "spokenText": "This is likely AI. Do not share personal details or money."
}
result = build_verdict(sample_item, media_type="photo")
print(f"Verdict: {result['verdict']}")
# Convert clues to plain text for printing
clues_str = [c.replace('\U0001f50d', '[emoji]') for c in result['clues']]
print(f"Clues: {clues_str}")
spoken = result['spokenText'].replace('\U0001f50d', '[emoji]')
print(f"SpokenText: {spoken}")
share = result['shareSummary'].replace('\U0001f50d', '[emoji]')
print(f"ShareSummary: {share}")
uncertainty = result['uncertaintyNote'].replace('\U0001f50d', '[emoji]')
print(f"UncertaintyNote: {uncertainty}")

# Test 3: Verify verdict_from_detect_response
print("\n=== Test 3: verdict_from_detect_response ===")
response_success = {"success": True, "item": {"ai_probability": 0.8, "verdict": "LIKELY_AI", "clues": ["test"], "content": "AI-generated"}}
result = verdict_from_detect_response(response_success)
print(f"Verdict: {result['verdict']}")
clues_str = [c.replace('\U0001f50d', '[emoji]') for c in result['clues']]
print(f"Clues: {clues_str}")

# Test 4: Verify verdict_from_detect_response with failure
print("\n=== Test 4: verdict_from_detect_response (failure) ===")
response_fail = {"success": False, "error": "Some error"}
result = verdict_from_detect_response(response_fail)
print(f"Verdict: {result['verdict']}")
print(f"Clues: {result['clues']}")

# Test 5: Test detect with a simple image (using ONNX)
print("\n=== Test 5: ONNX image detection ===")
import base64
import numpy as np
from PIL import Image
from pathlib import Path
from io import BytesIO

# Load a test image and base64 encode it
img_path = Path('eval/scam/scam_photo_en_001.png')
im = Image.open(img_path).convert('RGB')

# Save as base64
buf = BytesIO()
im.save(buf, format='JPEG')
b64_data = base64.b64encode(buf.getvalue()).decode()

# Test ONNX detection
from nim_client import _detect_image_onnx
result = _detect_image_onnx(b64_data)
if result.get("success"):
    item = result["item"]
    print(f"ONNX AI probability: {item.get('ai_probability')}")
    print(f"ONNX verdict: {item.get('verdict')}")
    print(f"ONNX clues: {item.get('clues')}")
else:
    print(f"ONNX error: {result.get('error')}")

print("\n=== All tests completed! ===")