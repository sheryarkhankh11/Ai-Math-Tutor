"""Image -> text extraction for the MathGenius solver.

Uses pytesseract (the tesseract-ocr engine must be installed on the host).
See README.md for the install steps. The module degrades with a clear,
user-facing error when tesseract is not available so the rest of the app
keeps working.
"""
import io

from PIL import Image, ImageOps, UnidentifiedImageError

try:
    import pytesseract
    from pytesseract import TesseractNotFoundError
except Exception:  # pytesseract not installed at all
    pytesseract = None
    TesseractNotFoundError = Exception

from .solver import MathError

# Tesseract-OCR engine (installed via winget). Point at the installed binary
# so OCR works even if the folder isn't on PATH.
TESSERACT_CMD = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
TESSERACT_OK = False
if pytesseract is not None:
    try:
        pytesseract.pytesseract.tesseract_cmd = TESSERACT_CMD
        pytesseract.get_tesseract_version()   # prove the binary is reachable
        TESSERACT_OK = True
    except Exception:
        TESSERACT_OK = False


# OCR only needs a moderate resolution: bigger images slow tesseract down
# without improving accuracy on printed equations.
MAX_DIM = 1000


def _load(image_bytes):
    try:
        img = Image.open(io.BytesIO(image_bytes))
    except (UnidentifiedImageError, OSError, ValueError) as e:
        raise MathError('I could not read that image. Please upload a clear photo of the equation.') from None
    img = img.convert('L')                       # grayscale: faster OCR, less noise
    img = ImageOps.autocontrast(img)             # boost contrast for fainter prints
    w, h = img.size
    scale = min(1.0, MAX_DIM / max(w, h))
    if scale < 1.0:
        img = img.resize((int(w * scale), int(h * scale)))
    return img


def ocr_image(image_bytes, lang='eng'):
    """Return the text read from an image file (bytes)."""
    if pytesseract is None:
        raise MathError(
            'Image upload is not ready yet: pytesseract is not installed on this server. '
            'Run pip install -r server/requirements.txt and restart the server.'
        )
    if not TESSERACT_OK:
        raise MathError(
            f'Image upload is not ready yet: the tesseract-ocr engine was not found at "{TESSERACT_CMD}". '
            'Install tesseract-ocr (see README.md) and restart the server.'
        )
    img = _load(image_bytes)
    try:
        # --psm 6: assume a single uniform block of text (faster, better for one equation)
        text = pytesseract.image_to_string(img, lang=lang, config='--psm 6')
    except TesseractNotFoundError as e:
        raise MathError(
            f'Image upload is not ready yet: the tesseract-ocr engine was not found at "{TESSERACT_CMD}". '
            'Install tesseract-ocr (see README.md) and restart the server.'
        ) from e
    except Exception as e:
        raise MathError('OCR failed while reading that image. Try a clearer, better-lit photo.') from e
    text = ' '.join(text.split())
    if not text:
        raise MathError('I could not read any text from that image. Try a clearer, better-lit photo of the equation.')
    return text
