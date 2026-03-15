"""File upload service."""

import os
import uuid
from pathlib import Path

from fastapi import UploadFile
from app.config import get_settings


async def save_upload(file: UploadFile, teacher_id: str) -> str:
    """Save uploaded file to disk and return the file path."""
    settings = get_settings()
    upload_dir = Path(settings.UPLOAD_DIR) / str(teacher_id)
    upload_dir.mkdir(parents=True, exist_ok=True)

    # Generate unique filename
    ext = Path(file.filename).suffix if file.filename else ""
    filename = f"{uuid.uuid4()}{ext}"
    file_path = upload_dir / filename

    content = await file.read()
    if len(content) > settings.MAX_FILE_SIZE_MB * 1024 * 1024:
        raise ValueError(f"File too large. Max size: {settings.MAX_FILE_SIZE_MB}MB")

    with open(file_path, "wb") as f:
        f.write(content)

    return str(file_path)
