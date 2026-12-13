"""Runtime compartilhado de inferência YOLO — menos CPU/calor no Mac/PC da loja."""

from __future__ import annotations

import logging
import os
import threading

logger = logging.getLogger("smartguard.inference")

# Uma inferência por vez: várias câmeras não disparam YOLO em paralelo (pico de CPU).
INFERENCE_LOCK = threading.Lock()

_DEVICE: str | None = None
_THREADS_CONFIGURED = False


def yolo_imgsz() -> int:
    raw = os.getenv("YOLO_IMGSZ", "416").strip()
    try:
        value = int(raw)
    except ValueError:
        return 416
    return max(256, min(640, value))


def configure_torch_threads() -> None:
    global _THREADS_CONFIGURED
    if _THREADS_CONFIGURED:
        return
    _THREADS_CONFIGURED = True
    try:
        threads = int(os.getenv("TORCH_NUM_THREADS", "2"))
    except ValueError:
        threads = 2
    threads = max(1, min(8, threads))
    os.environ.setdefault("OMP_NUM_THREADS", str(threads))
    os.environ.setdefault("MKL_NUM_THREADS", str(threads))
    try:
        import torch

        torch.set_num_threads(threads)
        if hasattr(torch, "set_num_interop_threads"):
            torch.set_num_interop_threads(1)
        logger.info("Torch threads=%s device=%s", threads, resolve_device())
    except Exception as exc:  # noqa: BLE001
        logger.debug("Não foi possível limitar threads do Torch: %s", exc)


def resolve_device() -> str:
    """Preferência: CUDA → Apple MPS → CPU."""
    global _DEVICE
    if _DEVICE is not None:
        return _DEVICE
    forced = os.getenv("YOLO_DEVICE", "").strip().lower()
    if forced in {"cpu", "mps", "cuda", "0", "1", "2"}:
        _DEVICE = forced
        return _DEVICE
    try:
        import torch

        if torch.cuda.is_available():
            _DEVICE = "0"
        elif getattr(torch.backends, "mps", None) is not None and torch.backends.mps.is_available():
            _DEVICE = "mps"
        else:
            _DEVICE = "cpu"
    except Exception:  # noqa: BLE001
        _DEVICE = "cpu"
    return _DEVICE


def yolo_predict_kwargs(extra: dict | None = None) -> dict:
    configure_torch_threads()
    kwargs: dict = {
        "verbose": False,
        "imgsz": yolo_imgsz(),
        "device": resolve_device(),
    }
    if extra:
        kwargs.update(extra)
    return kwargs
