import sys
import json
import base64
import os
import re

def process_image(base64_str):
    # --- Lazy-load OCR engines inside the function to avoid OOM on startup ---
    ocr = None
    easy_reader = None

    try:
        from paddleocr import PaddleOCR
        ocr = PaddleOCR(use_textline_orientation=True, lang='en')
    except Exception as e:
        print(f"PaddleOCR import error: {e}", file=sys.stderr)

    try:
        import easyocr
        easy_reader = easyocr.Reader(['en'], gpu=False)
    except Exception as e:
        print(f"EasyOCR import error: {e}", file=sys.stderr)


    if not ocr and not easy_reader:
        return {
            "success": False,
            "error": "Neither PaddleOCR nor EasyOCR is installed in Python. Please run 'pip install paddlepaddle paddleocr easyocr'."
        }

    try:
        # Decode base64
        if ',' in base64_str:
            base64_str = base64_str.split(',')[1]
        
        img_data = base64.b64decode(base64_str)
        import tempfile
        img_path = os.path.join(tempfile.gettempdir(), f"temp_ocr_{os.getpid()}.jpg")
        
        with open(img_path, "wb") as f:
            f.write(img_data)
            
        # --- Pre-processing (Point 1 & 3 implementation) ---
        try:
            import cv2
            import numpy as np
            
            img = cv2.imread(img_path)
            if img is not None:
                # Region of Interest (Point 3): Crop slight borders to avoid background noise (5% from all sides)
                h, w = img.shape[:2]
                img = img[int(h*0.05):int(h*0.95), int(w*0.05):int(w*0.95)]
                
                # Grayscale
                gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
                
                # Denoising
                gray = cv2.GaussianBlur(gray, (3, 3), 0)
                
                # High Contrast (CLAHE - Contrast Limited Adaptive Histogram Equalization)
                clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
                enhanced = clahe.apply(gray)
                
                # Save the preprocessed image back
                cv2.imwrite(img_path, enhanced)
        except Exception as cv_err:
            print(f"OpenCV Preprocessing error: {cv_err}", file=sys.stderr)
            
        text_lines = []
        
        try:
            # 1. Primary Engine: PaddleOCR
            if ocr:
                try:
                    p_res = ocr.ocr(img_path)
                    if p_res and p_res[0]:
                        for line in p_res[0]:
                            text_lines.append(line[1][0])
                except Exception as p_err:
                    print(f"PaddleOCR error: {p_err}", file=sys.stderr)

            # 2. Secondary Engine for Cursive Handwriting: EasyOCR
            if easy_reader:
                try:
                    e_res = easy_reader.readtext(img_path, detail=0)
                    if e_res:
                        for text_item in e_res:
                            if text_item not in text_lines:
                                text_lines.append(text_item)
                except Exception as e_err:
                    print(f"EasyOCR error: {e_err}", file=sys.stderr)

        finally:
            # Always Cleanup temp file
            if os.path.exists(img_path):
                try:
                    os.remove(img_path)
                except Exception:
                    pass

        full_text = " ".join(text_lines)
        
        # Smart Data Extraction Logic Tailored for College Library Cards (e.g. Dr. Virendra Swarup Institute)
        student_id = ""
        student_name = ""
        valid_upto = ""
        book_isbn = ""
        
        # 1. Card No Extraction (e.g. "CA / 2024 sec-H" or "BCA / 2024 SEC - H")
        card_match = re.search(r'Card\s*No\.?\s*[:\-]?\s*([A-Za-z0-9\/\s\-\.]+?)(?=\s*Valid|\s*Name|\s*Student|$)', full_text, re.IGNORECASE)
        if card_match:
            student_id = re.sub(r'\s+', ' ', card_match.group(1).strip())
        else:
            fallback = re.search(r'(STU-\d{4,}|BCA\/\d{4}\/[^\n\s]+|[A-Z]{2,4}\s*\/\s*\d{4}\s*[A-Z0-9\-\s]+|\b\d{4,10}\b)', full_text, re.IGNORECASE)
            if fallback:
                student_id = re.sub(r'\s+', ' ', fallback.group(0).strip())
                
        # 2. Valid Upto Extraction (e.g. "July 2024 to June 2027")
        valid_match = re.search(r'Valid\s*Upto\s*[:\-]?\s*([A-Za-z0-9\s\-]+?)(?=\s*Name|\s*Student|\s*Librarian|\s*Card|$)', full_text, re.IGNORECASE)
        if valid_match:
            valid_upto = re.sub(r'\s+', ' ', valid_match.group(1).strip())

        # 3. Name Extraction (e.g. "SMRADDHI SRIVASTAVA")
        name_match = re.search(r'Name\s*[:\-]?\s*([A-Za-z\s]+?)(?=\s*Student|\s*Librarian|\s*Director|\s*Valid|\s*Card|$)', full_text, re.IGNORECASE)
        if name_match:
            raw_name = name_match.group(1).strip()
            name_parts = [w for w in raw_name.split() if w.upper() not in ['STUDENT', 'FACULTY', 'LIBRARIAN', 'DIRECTOR', 'VALID', 'UPTO']]
            student_name = " ".join(name_parts[:3])
            
        # 4. ISBN Extraction
        isbn_match = re.search(r'(?:ISBN(?:-1[03])?:? )?(?=[0-9X]{10}$|(?=(?:[0-9]+[- ]){3})[- 0-9X]{13}$|97[89][0-9]{10}$|(?=(?:[0-9]+[- ]){4})[- 0-9]{17}$)(?:97[89][- ]?)?[0-9]{1,5}[- ]?[0-9]+[- ]?[0-9]+[- ]?[0-9X]', full_text, re.IGNORECASE)
        if isbn_match:
            book_isbn = re.sub(r'[^0-9X]', '', isbn_match.group(0))
        elif not book_isbn:
            basic_isbn = re.search(r'\b\d{10,13}\b', full_text)
            if basic_isbn:
                book_isbn = basic_isbn.group(0)

        return {
            "success": True,
            "data": {
                "studentId": student_id,
                "studentName": student_name,
                "validUpto": valid_upto,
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
    def write_json(result):
        try:
            sys.stdout.write("---JSON_START---\n")
            sys.stdout.write(json.dumps(result) + "\n")
            sys.stdout.write("---JSON_END---\n")
            sys.stdout.flush()
        except Exception:
            pass

    try:
        input_data = sys.stdin.read().strip()
    except Exception:
        input_data = ""

    if input_data:
        try:
            result = process_image(input_data)
        except Exception as crash:
            result = {"success": False, "error": f"Python OCR crashed: {str(crash)}"}
        write_json(result)
    else:
        write_json({"success": False, "error": "No input provided"})

