from __future__ import annotations

import os
import pickle
from pathlib import Path
from threading import Lock
from typing import Any, Callable, Hashable


DEFAULT_MODEL_PATH = (
    Path(__file__).resolve().parents[1] / "ml" / "artifacts" / "bmf_model.pkl"
)

_model: Any | None = None
_metadata: dict[str, Any] = {}
_loaded_path: Path | None = None
_load_lock = Lock()

_live_model: Any | None = None
_live_signature: Hashable | None = None
_live_metadata: dict[str, Any] = {}
_live_lock = Lock()


def model_path() -> Path:
    configured = os.getenv("AURA_RECOMMENDER_MODEL_PATH")
    return Path(configured).expanduser().resolve() if configured else DEFAULT_MODEL_PATH


def get_model() -> Any | None:
    global _model, _metadata, _loaded_path

    path = model_path()
    if _model is not None and _loaded_path == path:
        return _model

    with _load_lock:
        if _model is not None and _loaded_path == path:
            return _model
        if not path.exists():
            _model = None
            _metadata = {"status": "missing", "path": str(path)}
            _loaded_path = path
            return None

        with path.open("rb") as file:
            artifact = pickle.load(file)

        if isinstance(artifact, dict) and "model" in artifact:
            _model = artifact["model"]
            _metadata = artifact.get("metadata", {})
        else:
            _model = artifact
            _metadata = {}

        _metadata = {
            **_metadata,
            "status": "loaded",
            "path": str(path),
        }
        _loaded_path = path
        return _model


def get_model_metadata() -> dict[str, Any]:
    get_model()
    return dict(_metadata)


def reload_model() -> Any | None:
    global _model, _metadata, _loaded_path

    with _load_lock:
        _model = None
        _metadata = {}
        _loaded_path = None
    return get_model()


def get_live_model(
    signature: Hashable,
    trainer: Callable[[], Any],
    metadata: dict[str, Any],
) -> Any:
    """Return the Aura DB model, retraining only when interactions changed."""
    global _live_model, _live_signature, _live_metadata

    if _live_model is not None and _live_signature == signature:
        return _live_model

    with _live_lock:
        if _live_model is not None and _live_signature == signature:
            return _live_model

        model = trainer()
        _live_model = model
        _live_signature = signature
        _live_metadata = {
            **metadata,
            "status": "trained",
        }
        return model


def get_live_model_metadata() -> dict[str, Any]:
    return dict(_live_metadata)


def clear_live_model() -> None:
    global _live_model, _live_signature, _live_metadata

    with _live_lock:
        _live_model = None
        _live_signature = None
        _live_metadata = {}
