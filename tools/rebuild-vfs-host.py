"""Rebuild the browser host with the checked-in ECJ; no JDK compiler download."""
import pathlib
import subprocess
import tempfile
import zipfile

root = pathlib.Path(__file__).resolve().parents[1]
compiler = root / "vendor/ecj-3.26.0.jar"
target = root / "vendor/ptc-host.jar"

with tempfile.TemporaryDirectory(prefix="ptc-host-") as scratch:
    classes = pathlib.Path(scratch)
    sources = sorted((root / "src/java").rglob("*.java"))
    subprocess.run(
        ["java", "-jar", str(compiler), "-source", "1.8", "-target", "1.8",
         "-nowarn", "-encoding", "UTF-8", "-d", str(classes), *map(str, sources)],
        check=True,
    )
    staging = target.with_suffix(".tmp")
    with zipfile.ZipFile(compiler) as original, zipfile.ZipFile(staging, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as jar:
        def put(name, data):
            item = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            item.compress_type = zipfile.ZIP_DEFLATED
            jar.writestr(item, data)

        put("META-INF/MANIFEST.MF", b"Manifest-Version: 1.0\r\n\r\n")
        for info in sorted(original.infolist(), key=lambda item: item.filename):
            if not info.is_dir() and not info.filename.startswith("META-INF/"):
                put(info.filename, original.read(info))
        for file in sorted(classes.rglob("*.class")):
            put(file.relative_to(classes).as_posix(), file.read_bytes())
    staging.replace(target)
