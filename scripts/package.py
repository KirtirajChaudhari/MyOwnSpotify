"""Build unsigned preview archives from explicit allowlists."""
import hashlib
import json
import os
import pathlib
import re
import sys
import zipfile

Path = pathlib.Path
root = Path(__file__).resolve().parents[1]
os.chdir(root)
version = json.loads(Path("package.json").read_text())["version"]
out = Path("artifacts")
out.mkdir(exist_ok=True)


def archive(name, files):
    target = out / ("Timbra-" + version + "-" + name + ".zip")
    with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED) as dest:
        for path, relative in sorted(files):
            if path.is_symlink():
                raise ValueError("Unexpected link " + str(path))
            if path.is_file():
                info = zipfile.ZipInfo(relative.as_posix(), (2026, 1, 1, 0, 0, 0))
                info.external_attr = (path.stat().st_mode & 0xFFFF) << 16
                dest.writestr(info, path.read_bytes(), zipfile.ZIP_DEFLATED, compresslevel=5)
    print(target)


def selected():
    for name in ["server", "scripts", "shared", "public", "web", "desktop", "tests", "docs", ".github"]:
        yield from Path(name).rglob("*")
    for name in ["Dockerfile", "compose.yaml", ".dockerignore", ".gitignore", ".gitattributes", ".env.example", "LICENSE", "package.json", "package-lock.json", "tsconfig.json", "README.md", "THIRD_PARTY_NOTICES.md", "CHANGELOG.md", "SECURITY.md", "CONTRIBUTING.md", "CODE_OF_CONDUCT.md"]:
        yield Path(name)
    for name in ["index.js","prepare.cjs","package.json","package-lock.json","app.json"]:
        yield Path("mobile",name)


def check():
    for path in selected():
        if not path.exists():
            raise ValueError(str(path))
        if path.is_dir() or path.suffix == ".png":
            continue
        if path.suffix in {".sqlite", ".pem", ".key", ".wav", ".mp3"} or re.search(
            rb"-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|gh[pousr]_[a-zA-Z0-9]{36}|AKIA[A-Z0-9]{16}|sk-[a-zA-Z0-9]{40}", path.read_bytes()
        ):
            raise ValueError("Review possible credential or media in " + str(path))
    print("Release file check passed")


check()
if "--check" not in sys.argv:
    archive("source", [(p, p) for p in selected()])
    archive("web", [(Path('docs/dependency-licenses.txt'),Path('dependency-licenses.txt'))]+[(p, p) for p in selected() if p.parts[0] in {"shared","server","LICENSE","THIRD_PARTY_NOTICES.md","package.json","package-lock.json"}] + [(p,p) for p in Path("dist").iterdir() if p.suffix in {".js",".css",".svg",".wav",".html",".webmanifest"}])
    for folder in out.glob("Timbra-" + version + "-*"):
        if folder.is_dir() and "darwin" not in folder.name:
            archive(folder.name.split(version+"-")[1]+'-unsigned', [(p,p.relative_to(folder)) for p in folder.rglob("*")])
    mobile = out / "mobile"
    if (mobile / "metadata.json").exists():
        archive("mobile-js", [(p,p.relative_to(mobile)) for p in mobile.rglob("*")])
    with (out/"SHA256SUMS").open("w",encoding="utf8") as f:
        for path in sorted(out.iterdir()):
            if path.suffix in {'.zip','.gz'} or path.name=="dependencies.json":
                f.write(hashlib.sha256(path.read_bytes()).hexdigest()+"  "+path.name+"\n")
