"""Content parsing service — extracts text from various file formats."""

import os
from pathlib import Path


async def extract_text_from_file(file_path: str, file_type: str) -> str:
    """Extract text from uploaded files based on type."""
    if file_type == "text":
        return ""  # text provided directly

    if file_type == "pdf":
        return await _extract_pdf(file_path)
    elif file_type == "docx":
        return await _extract_docx(file_path)
    elif file_type == "pptx":
        return await _extract_pptx(file_path)
    elif file_type == "image":
        return await _extract_image_ocr(file_path)
    elif file_type == "youtube":
        return await _extract_youtube_transcript(file_path)
    else:
        raise ValueError(f"Unsupported file type: {file_type}")


async def _extract_pdf(file_path: str) -> str:
    """Extract text from PDF using PyPDF2."""
    import PyPDF2
    text_parts = []
    with open(file_path, "rb") as f:
        reader = PyPDF2.PdfReader(f)
        for page in reader.pages:
            page_text = page.extract_text()
            if page_text:
                text_parts.append(page_text)
    return "\n".join(text_parts)


async def _extract_docx(file_path: str) -> str:
    """Extract text from DOCX using python-docx."""
    import docx
    doc = docx.Document(file_path)
    return "\n".join(para.text for para in doc.paragraphs if para.text.strip())


async def _extract_pptx(file_path: str) -> str:
    """Extract text from PPTX using python-pptx."""
    from pptx import Presentation
    prs = Presentation(file_path)
    text_parts = []
    for slide in prs.slides:
        for shape in slide.shapes:
            if shape.has_text_frame:
                text_parts.append(shape.text)
    return "\n".join(text_parts)


async def _extract_image_ocr(file_path: str) -> str:
    """Extract text from images using pytesseract OCR."""
    try:
        import pytesseract
        from PIL import Image
        image = Image.open(file_path)
        return pytesseract.image_to_string(image)
    except ImportError:
        return "[OCR not available — install pytesseract and Pillow]"


async def _extract_youtube_transcript(url: str) -> str:
    """Extract transcript from a YouTube video URL."""
    try:
        from youtube_transcript_api import YouTubeTranscriptApi
        # Extract video ID from URL
        video_id = url.split("v=")[-1].split("&")[0]
        transcript = YouTubeTranscriptApi.get_transcript(video_id)
        return " ".join(entry["text"] for entry in transcript)
    except Exception:
        return f"[Could not extract transcript from: {url}]"
