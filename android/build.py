"""Build the self-contained APK with JDK 17 and Android SDK 36, no Gradle."""
import hashlib
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
GAME = ROOT / "又见沈工大.html"
APK = GAME.with_suffix(".apk")
MIN = "26"
EXT = ".exe" if os.name == "nt" else ""


def run(*args, env=None, capture=False):
    result = subprocess.run([str(a) for a in args], check=True, env=env,
                            stdout=subprocess.PIPE if capture else None)
    if capture:
        return result.stdout.decode("utf-8", errors="replace")


def signing_files(keytool):
    # Only the signing tools get the password, via their own environment.
    # Keep both files in a per-user private directory outside the checkout.
    home = Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".local" / "share")
    folder = (home / "Jinlin" / "SUT-Revisit" / "AndroidSigning").resolve()
    if folder == ROOT or ROOT in folder.parents:
        raise SystemExit("Signing directory must be outside the repository.")
    vault = folder / "release.p12"
    password = folder / "password.txt"
    if not folder.exists():
        folder.mkdir(mode=0o700, parents=True)
        if os.name == "nt":
            sid = re.search(r"S-1-[0-9-]+", run("whoami", "/user", "/fo", "csv", "/nh", capture=True))
            if not sid:
                raise SystemExit("Cannot identify the current Windows user.")
            run("icacls", folder, "/inheritance:r", "/grant:r", "*" + sid.group() + ":(OI)(CI)F", capture=True)
        with password.open("x", encoding="ascii") as f:
            f.write(secrets.token_urlsafe(36))
        if os.name != "nt":
            password.chmod(0o600)
        run(keytool, "-genkeypair", "-alias", "sutrevisit", "-storetype", "PKCS12",
            "-keystore", vault, "-storepass:env", "SUT_APK_PASS", "-keyalg", "RSA",
            "-keysize", "3072", "-validity", "12000", "-dname", "CN=SUT Revisit",
            env={**os.environ, "SUT_APK_PASS": password.read_text("ascii").strip()})
    if not password.is_file() or not vault.is_file():
        raise SystemExit("Incomplete signing directory. Restore your local signing backup before building.")
    return vault, {**os.environ, "SUT_APK_PASS": password.read_text("ascii").strip()}


def build(tmp):
    sdk = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    if not sdk or not os.environ.get("JAVA_HOME"):
        raise SystemExit("Set ANDROID_HOME and JAVA_HOME before building.")
    tools = Path(sdk) / "build-tools" / "36.0.0"
    android = Path(sdk) / "platforms" / "android-36" / "android.jar"
    jdk = Path(os.environ["JAVA_HOME"]) / "bin"
    java, javac, keytool = (jdk / (name + EXT) for name in ("java", "javac", "keytool"))
    aapt = tools / ("aapt2" + EXT)
    align = tools / ("zipalign" + EXT)
    signer = [java, "-jar", tools / "lib" / "apksigner.jar"]
    if not GAME.is_file():
        raise SystemExit("Run python build.py at the project root first.")
    classes, dex = tmp / "classes", tmp / "dex"
    classes.mkdir()
    dex.mkdir()
    run(javac, "-encoding", "UTF-8", "--release", "8", "-classpath",
        android, "-d", classes, HERE / "GameActivity.java")
    run(java, "-cp", tools / "lib" / "d8.jar", "com.android.tools.r8.D8",
        "--release", "--min-api", MIN, "--lib", android, "--output", dex,
        *sorted(classes.rglob("*.class")))
    resources = tmp / "resources.zip"
    raw, aligned, signed = (tmp / (name + ".apk") for name in ("raw", "aligned", "signed"))
    # Windows aapt2 can fail to open resources through a non-ASCII checkout
    # or SDK path. Stage only its inputs beside the temporary build products.
    bundle, platform = HERE, android
    if os.name == "nt" and not str(HERE).isascii():
        bundle = tmp
        shutil.copytree(HERE / "res", tmp / "res")
        shutil.copyfile(HERE / "AndroidManifest.xml", tmp / "AndroidManifest.xml")
    if os.name == "nt" and not str(android).isascii():
        platform = tmp / "android.jar"
        shutil.copyfile(android, platform)
    run(aapt, "compile", "--dir", bundle / "res", "-o", resources)
    run(aapt, "link", "-I", platform, "--manifest", bundle / "AndroidManifest.xml",
        "-o", raw, resources)
    with zipfile.ZipFile(raw, "a") as apk:
        apk.write(dex / "classes.dex", "classes.dex")
        apk.write(GAME, "assets/game.html", zipfile.ZIP_DEFLATED, compresslevel=6)
    run(align, "-f", "4", raw, aligned)
    vault, env = signing_files(keytool)
    run(*signer, "sign", "--ks", vault, "--ks-key-alias", "sutrevisit",
        "--ks-pass", "env:SUT_APK_PASS", "--v4-signing-enabled", "false",
        "--out", signed, aligned, env=env)
    run(*signer, "verify", "--verbose", signed)
    run(align, "-c", "4", signed)
    manifest = run(aapt, "dump", "badging", signed, capture=True)
    if "uses-permission" in manifest or "application-debuggable" in manifest:
        raise SystemExit("Unexpected permissions or debuggable build.")
    with zipfile.ZipFile(signed) as apk:
        if apk.testzip() or apk.read("assets/game.html") != GAME.read_bytes():
            raise SystemExit("Invalid package or stale game asset.")
    shutil.copyfile(signed, APK)
    print("APK SHA256", hashlib.sha256(APK.read_bytes()).hexdigest())


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="sut-apk-") as tmp:
        build(Path(tmp))
