import os

from django.conf import settings
from rest_framework import serializers

from .models import MediaAsset

RULES = {
    MediaAsset.Kind.PHOTO: {
        "exts": {".jpg", ".jpeg", ".png", ".webp", ".gif"},
        "types": {"image/jpeg", "image/png", "image/webp", "image/gif"},
        "max": lambda: settings.MAX_PHOTO_BYTES,
        "label": "Photos",
    },
    MediaAsset.Kind.VOICE: {
        "exts": {".webm", ".ogg", ".mp3", ".m4a", ".wav", ".mp4", ".aac"},
        "types": {"audio/webm", "audio/ogg", "audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/wav",
                  "audio/x-wav", "audio/aac", "video/webm", "audio/webm;codecs=opus"},
        "max": lambda: settings.MAX_VOICE_BYTES,
        "label": "Voice notes",
    },
    MediaAsset.Kind.MUSIC: {
        "exts": {".mp3", ".m4a", ".ogg", ".aac", ".wav"},
        "types": {"audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/ogg", "audio/aac", "audio/wav", "audio/x-wav"},
        "max": lambda: settings.MAX_MUSIC_BYTES,
        "label": "Music files",
    },
}


def _looks_like_audio(head: bytes) -> bool:
    """The first bytes of a real audio/video-audio file. A file named song.mp3 that is something else is refused."""
    return (
        head[:3] == b"ID3"                                   # mp3 with tags
        or (len(head) > 1 and head[0] == 0xFF and head[1] & 0xE0 == 0xE0)   # mp3 / aac frame
        or head[:4] == b"OggS"                               # ogg
        or (head[:4] == b"RIFF" and head[8:12] == b"WAVE")   # wav
        or head[4:8] == b"ftyp"                              # m4a / mp4
        or head[:4] == b"\x1a\x45\xdf\xa3"                    # webm
    )


def validate_upload(kind, upload):
    rule = RULES.get(kind)
    if not rule:
        raise serializers.ValidationError({"kind": "Upload kind must be photo, voice or music."})
    ext = os.path.splitext(upload.name or "")[1].lower()
    content_type = (upload.content_type or "").split(";")[0].strip().lower()
    if ext not in rule["exts"] or (content_type and content_type not in {t.split(";")[0] for t in rule["types"]}):
        allowed = ", ".join(sorted(e.lstrip(".") for e in rule["exts"]))
        raise serializers.ValidationError({"file": f"{rule['label']} must be one of: {allowed}."})
    limit = rule["max"]()
    if upload.size > limit:
        raise serializers.ValidationError({"file": f"{rule['label']} can be up to {limit // (1024 * 1024)} MB."})
    if kind in (MediaAsset.Kind.VOICE, MediaAsset.Kind.MUSIC):
        head = upload.read(16)
        upload.seek(0)
        if not _looks_like_audio(head):
            raise serializers.ValidationError({"file": f"That file doesn't look like real audio. Try an mp3, m4a or wav."})
    if kind == MediaAsset.Kind.PHOTO:
        from PIL import Image, UnidentifiedImageError
        try:
            Image.open(upload).verify()
        except (UnidentifiedImageError, OSError):
            raise serializers.ValidationError({"file": "That photo couldn't be read. Try a JPG or PNG."})
        upload.seek(0)
    return content_type
