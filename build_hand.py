"""Prepare the optional on-device hand tracker as same-origin, pinned static assets."""
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import tarfile
from urllib.request import urlopen


def verified_download(filename, url, digest):
    cache = os.environ.get("NOEL_BUILD_CACHE")
    cached = Path(cache, filename) if cache else None
    if cached and cached.is_file():
        data = cached.read_bytes()
    else:
        with urlopen(url, timeout=90) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"Unexpected SHA-256 for {filename}")
    return data


def build_hand(output):
    version = "0.10.21"
    package = verified_download(
        f"vision-{version}.tgz",
        f"https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-{version}.tgz",
        "343736570f433c0100ffc360dbe70f09cc502a5fc573f5cd95954692edc9cfde",
    )
    files = ["vision_bundle.mjs"]
    for runtime in ("vision_wasm_internal", "vision_wasm_nosimd_internal"):
        files.extend([f"wasm/{runtime}.js", f"wasm/{runtime}.wasm"])
    (output / "wasm").mkdir(parents=True, exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(package), mode="r:gz") as archive:
        for name in files:
            with archive.extractfile("package/" + name) as source:
                (output / name).write_bytes(source.read())
    model = verified_download(
        "hand_landmarker.task",
        "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
        "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1",
    )
    (output / "hand_landmarker.task").write_bytes(model)
    shutil.copyfile(Path(__file__).with_name("hand-license.txt"), output / "LICENSE.txt")

    # Small, independently cacheable pieces also work on slow mobile connections.
    manifest = {}
    chunk_bytes = 256 * 1024
    pieces = output / 'parts'
    pieces.mkdir(exist_ok=True)
    for name, source in [('model', 'hand_landmarker.task'), ('simd', 'wasm/vision_wasm_internal.wasm'), ('basic', 'wasm/vision_wasm_nosimd_internal.wasm')]:
        packed = gzip.compress((output / source).read_bytes(), compresslevel=7, mtime=0)
        parts = []
        version = hashlib.sha256(packed).hexdigest()[:12]
        for index, offset in enumerate(range(0, len(packed), chunk_bytes)):
            filename = f'parts/{name}-{version}-{index:02d}.bin'
            data = packed[offset:offset + chunk_bytes]
            (output / filename).write_bytes(data)
            parts.append([filename, len(data)])
        manifest[name] = parts
    (output / 'downloads.json').write_text(json.dumps(manifest, separators=(',', ':')), encoding='utf-8')
