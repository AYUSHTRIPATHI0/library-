import sys
import json
import base64
import os
import re

# Redirect stdout to stderr temporarily to avoid polluting JSON output
original_stdout = sys.stdout
sys.stdout = sys.stderr

try:
    from paddleocr import PaddleOCR
    # Initialize PaddleOCR (using use_textline_orientation instead of use_angle_cls for newer versions)
    ocr = PaddleOCR(use_textline_orientation=True, lang='en')
except ImportError as e:
    ocr = None
    print(f"PaddleOCR import error: {e}", file=sys.stderr)

def process_image(base64_str):
    if not ocr:
        # Fallback simulation if PaddleOCR is not installed during development
        return {
            "success": False,
            "error": "PaddleOCR is not installed in the python environment. Please run 'pip install paddlepaddle paddleocr'."
        }

    try:
        # Decode base64
        if ',' in base64_str:
            base64_str = base64_str.split(',')[1]
        
        img_data = base64.b64decode(base64_str)
        img_path = "temp_ocr_image.jpg"
        
        with open(img_path, "wb") as f:
            f.write(img_data)
            
        # Run PaddleOCR
        result = ocr.ocr(img_path, cls=True)
        
        # Cleanup
        if os.path.exists(img_path):
            os.remove(img_path)

        # Extract text lines
        text_lines = []
        if result and result[0]:
            for line in result[0]:
                text_lines.append(line[1][0])
                
        full_text = " ".join(text_lines)
        
        # Smart Data Extraction Logic
        student_id = ""
        student_name = ""
        book_isbn = ""
        
        # 1. Card No Extraction
        card_match = re.search(r'Card\s*No\.?\s*[:\-]?\s*([^\n\s]+)', full_text, re.IGNORECASE)
        if card_match:
            student_id = card_match.group(1).strip()
        else:
            fallback = re.search(r'(STU-\d{4,}|BCA\/\d{4}\/[^\n\s]+)', full_text, re.IGNORECASE)
            if fallback:
                student_id = fallback.group(1).strip()
                
        # 2. Name Extraction
        name_match = re.search(r'Name\s*[:\-]?\s*([A-Za-z\s]+)', full_text, re.IGNORECASE)
        if name_match:
            # Clean up the name by grabbing the first 2-3 words
            name_parts = name_match.group(1).strip().split()
            student_name = " ".join(name_parts[:2]) # E.g. Ayush Tripathi
            
        # 3. ISBN Extraction
        isbn_match = re.search(r'(?:ISBN(?:-1[03])?:? )?(?=[0-9X]{10}$|(?=(?:[0-9]+[- ]){3})[- 0-9X]{13}$|97[89][0-9]{10}$|(?=(?:[0-9]+[- ]){4})[- 0-9]{17}$)(?:97[89][- ]?)?[0-9]{1,5}[- ]?[0-9]+[- ]?[0-9]+[- ]?[0-9X]', full_text, re.IGNORECASE)
        if isbn_match:
            book_isbn = re.sub(r'[^0-9X]', '', isbn_match.group(0))
        elif not book_isbn:
            # Fallback plain 10-13 digit number
            basic_isbn = re.search(r'\b\d{10,13}\b', full_text)
            if basic_isbn:
                book_isbn = basic_isbn.group(0)

        return {
            "success": True,
            "data": {
                "studentId": student_id,
                "studentName": student_name,
                "bookIsbn": book_isbn
            },
            "raw": full_text
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }

if __name__ == "__main__":
    # Read base64 string from stdin
    # We must read from sys.stdin, but since we redirected sys.stdout, we need to print JSON to original_stdout
    input_data = sys.stdin.read().strip()
    if input_data:
        result = process_image(input_data)
        print(json.dumps(result), file=original_stdout)
    else:
        print(json.dumps({"success": False, "error": "No input provided"}), file=original_stdout)
