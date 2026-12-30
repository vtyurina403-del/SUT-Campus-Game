"""Build and verify the per-user MSI and standalone Chinese setup wizard."""
from ctypes import (WinDLL, byref, create_string_buffer, create_unicode_buffer,
                    c_uint, c_void_p)
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import os
import shutil
import subprocess
import uuid

ROOT = Path(__file__).resolve().parents[2]
NAME = "又见沈工大"
VERSION = "1.1.10"
FAMILY = uuid.UUID("ba53ef14-e131-46f8-b348-ecc66b11c141")
msi = WinDLL("msi.dll")


def guid(name):
    return "{" + str(uuid.uuid5(FAMILY, name)).upper() + "}"


def check(code):
    if code:
        raise RuntimeError(f"Windows Installer error {code}")


def close(handle):
    check(msi.MsiCloseHandle(handle))


def database(path, create):
    db = c_uint()
    check(msi.MsiOpenDatabaseW(str(path), c_void_p(3 if create else 0), byref(db)))
    return db


def summary(db):
    handle = c_uint()
    check(msi.MsiGetSummaryInformationW(db, None, 14, byref(handle)))
    try:
        for prop, kind, value in [
            (1, 2, 936), (2, 30, "Installation Database"), (3, 30, NAME),
            (4, 30, "金鳞"), (7, 30, "x64;2052"), (9, 30, "{" + str(uuid.uuid4()).upper() + "}"),
            (14, 3, 500), (15, 3, 10), (18, 30, "Windows Installer"), (19, 3, 2)
        ]:
            number, text = (0, value) if kind == 30 else (value, None)
            check(msi.MsiSummaryInfoSetPropertyW(handle, prop, kind, number, None, text))
        check(msi.MsiSummaryInfoPersist(handle))
    finally:
        close(handle)


def view(db, query, record=0):
    v = c_uint()
    check(msi.MsiDatabaseOpenViewW(db, query, byref(v)))
    check(msi.MsiViewExecute(v, record))
    return v


def table(db, work, name, cols, types, keys, rows):
    lines = [cols.split(), types.split(), [name, *keys.split()], *rows]
    text = "".join("\t".join(map(str, row)) + "\r\n" for row in lines)
    path = work / (name + ".idt")
    path.write_bytes(text.encode("gbk"))
    try:
        check(msi.MsiDatabaseImportW(db, str(work), path.name))
    except RuntimeError as exc:
        raise RuntimeError(name) from exc


def build(work, path, entries):
    db = database(path, True)
    try:
        def add(*args):
            table(db, work, *args)

        (work / "cp.idt").write_bytes(b"\r\n\r\n936\t_ForceCodepage\r\n")
        check(msi.MsiDatabaseImportW(db, str(work), "cp.idt"))
        summary(db)
        family = "{" + str(FAMILY).upper() + "}"
        add("Property", "Property Value", "s72 l0", "Property", [
            ("ProductCode", guid(VERSION)), ("UpgradeCode", family),
            ("ProductLanguage", 2052), ("ProductName", NAME),
            ("ProductVersion", VERSION), ("Manufacturer", "金鳞"),
            ("ARPNOMODIFY", 1), ("SecureCustomProperties", "OLDGAME;NEWERGAME")
        ])
        add("Upgrade", "UpgradeCode VersionMin VersionMax Language Attributes Remove ActionProperty",
            "s38 S20 S20 S255 i4 S255 s72", "UpgradeCode VersionMin VersionMax Language Attributes",
            [(family, "", VERSION, "", 1, "", "OLDGAME"),
             (family, VERSION, "", "", 2, "", "NEWERGAME")])
        add("LaunchCondition", "Condition Description", "s255 l255", "Condition",
            [("Installed OR NOT NEWERGAME", "已安装更新的版本，请从开始菜单打开游戏。")])
        add("Directory", "Directory Directory_Parent DefaultDir", "s72 S72 l255", "Directory", [
            ("TARGETDIR", "", "SourceDir"), ("LocalAppDataFolder", "TARGETDIR", "."),
            ("ProgramMenuFolder", "TARGETDIR", "."), ("Programs", "LocalAppDataFolder", "Programs"),
            ("INSTALLDIR", "Programs", "SUTGAME|SUT-Campus-Game"),
            ("DesktopLib", "INSTALLDIR", "desktop"), ("Vendor", "INSTALLDIR", "vendor"),
            ("Cannon", "Vendor", "CANNON|cannon-es")
        ])
        add("Feature", "Feature Feature_Parent Title Description Display Level Directory_ Attributes",
            "s38 S38 L64 L255 I2 i2 S72 i2", "Feature", [("Game", "", NAME, "", 1, 1, "INSTALLDIR", 0)])
        add("Component", "Component ComponentId Directory_ Attributes Condition KeyPath",
            "s72 S38 s72 i2 S255 S72", "Component",
            [(key, guid(rel), folder, 260, "", key) for key, rel, folder, _, _ in entries])
        add("FeatureComponents", "Feature_ Component_", "s38 s72", "Feature_ Component_",
            [("Game", key) for key, *_ in entries])
        add("Registry", "Registry Root Key Name Value Component_", "s72 i2 l255 L255 L0 s72", "Registry",
            [(key, 1, r"Software\VibeCampus\SUTGame", key, VERSION, key) for key, *_ in entries])
        add("File", "File Component_ FileName FileSize Version Language Attributes Sequence",
            "s72 s72 l255 i4 S72 S20 I2 i2", "File", [
                (key, key, filename, length, "", "", 16896, n)
                for n, (key, _, _, filename, length) in enumerate(entries, 1)
            ])
        add("Media", "DiskId LastSequence DiskPrompt Cabinet VolumeLabel Source",
            "i2 i4 L64 S255 S32 S72", "DiskId", [(1, len(entries), "", "#game.cab", "", "")])
        add("Shortcut", "Shortcut Directory_ Name Component_ Target Arguments Description Hotkey Icon_ IconIndex ShowCmd WkDir",
            "s72 s72 l128 s72 s72 S255 L255 I2 S72 I2 I2 S72", "Shortcut",
            [("StartGame", "ProgramMenuFolder", "SUTGAME|" + NAME, "GameExe", "[#GameExe]",
              "", NAME, "", "", "", 1, "INSTALLDIR")])
        execute = [
            ("FindRelatedProducts", 25), ("LaunchConditions", 100),
            ("CostInitialize", 800), ("FileCost", 900),
            ("CostFinalize", 1000), ("InstallValidate", 1400), ("InstallInitialize", 1500),
            ("RemoveExistingProducts", 1510), ("ProcessComponents", 1600),
            ("UnpublishFeatures", 1800), ("RemoveShortcuts", 3200), ("RemoveRegistryValues", 3300),
            ("RemoveFiles", 3500), ("RemoveFolders", 3600), ("CreateFolders", 3700),
            ("InstallFiles", 4000), ("CreateShortcuts", 4500), ("WriteRegistryValues", 5000),
            ("RegisterUser", 6000), ("RegisterProduct", 6100), ("PublishFeatures", 6300),
            ("PublishProduct", 6400), ("InstallFinalize", 6600)
        ]
        add("InstallExecuteSequence", "Action Condition Sequence", "s72 S255 I2", "Action",
            [(action, "", seq) for action, seq in execute])
        record = msi.MsiCreateRecord(1)
        check(msi.MsiRecordSetStreamW(record, 1, str(work / "game.cab")))
        close(view(db, "INSERT INTO `_Streams` (`Name`, `Data`) VALUES ('game.cab', ?)", record))
        close(record)
        check(msi.MsiDatabaseCommit(db))
    finally:
        close(db)


def verify(work, path, entries):
    check(msi.MsiVerifyPackageW(str(path)))
    db = database(path, False)
    try:
        def one(query):
            v = view(db, query)
            record = c_uint()
            check(msi.MsiViewFetch(v, byref(record)))
            close(v)
            return record

        def read(query):
            record = one(query)
            buf = create_unicode_buffer(1024)
            size = c_uint(1024)
            check(msi.MsiRecordGetStringW(record, 1, buf, byref(size)))
            close(record)
            return buf.value

        assert read("SELECT `Value` FROM `Property` WHERE `Property`='ProductName'") == NAME
        assert read("SELECT `Value` FROM `Property` WHERE `Property`='ProductVersion'") == VERSION
        assert read("SELECT `Value` FROM `Property` WHERE `Property`='ProductCode'") == guid(VERSION)
        assert read("SELECT `Value` FROM `Property` WHERE `Property`='UpgradeCode'") == "{" + str(FAMILY).upper() + "}"
        assert read("SELECT `VersionMax` FROM `Upgrade` WHERE `ActionProperty`='OLDGAME'") == VERSION
        assert read("SELECT `VersionMin` FROM `Upgrade` WHERE `ActionProperty`='NEWERGAME'") == VERSION
        assert read("SELECT `Target` FROM `Shortcut`") == "[#GameExe]"
        assert read("SELECT `Directory_` FROM `Shortcut`") == "ProgramMenuFolder"
        assert read("SELECT `Directory_Parent` FROM `Directory` WHERE `Directory`='Programs'") == "LocalAppDataFolder"
        assert read("SELECT `Directory_Parent` FROM `Directory` WHERE `Directory`='INSTALLDIR'") == "Programs"
        assert read("SELECT `Cabinet` FROM `Media`") == "#game.cab"
        for key, _, folder, filename, _ in entries:
            assert read(f"SELECT `FileName` FROM `File` WHERE `File`='{key}'") == filename
            assert read(f"SELECT `Directory_` FROM `Component` WHERE `Component`='{key}'") == folder
            assert read(f"SELECT `Root` FROM `Registry` WHERE `Registry`='{key}'") == "1"
        record = one("SELECT `Data` FROM `_Streams` WHERE `Name`='game.cab'")
        buf = create_string_buffer(65536)
        with (work / "verify.cab").open("wb") as out:
            while True:
                size = c_uint(len(buf))
                check(msi.MsiRecordReadStream(record, 1, buf, byref(size)))
                out.write(buf.raw[:size.value])
                if size.value < len(buf):
                    break
        close(record)
    finally:
        close(db)
    (work / "extract").mkdir()
    subprocess.run(["expand.exe", "verify.cab", "-F:*", "extract"], cwd=work,
                   check=True, stdout=subprocess.DEVNULL)
    for key, rel, _, _, _ in entries:
        assert (work / "extract" / key).read_bytes() == (ROOT / rel).read_bytes()


def wizard(work, package):
    """Embed the verified MSI without depending on the desktop DLLs at setup time."""
    system = Path(os.environ["SystemRoot"])
    compiler = system / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    powershell = system / "System32/WindowsPowerShell/v1.0/powershell.exe"
    # Reuse the clock-tower icon built into the launcher by desktop/build.ps1.
    subprocess.run([powershell, "-NoProfile", "-NonInteractive", "-Command", """
        $ErrorActionPreference = 'Stop'
        Add-Type -AssemblyName System.Drawing
        $icon = [Drawing.Icon]::ExtractAssociatedIcon($env:SUT_ICON_SOURCE)
        $file = [IO.File]::Create('setup.ico')
        try { $icon.Save($file) } finally { $icon.Dispose(); $file.Dispose() }
    """], cwd=work, check=True, creationflags=subprocess.CREATE_NO_WINDOW,
        env={**os.environ, "SUT_ICON_SOURCE": str(ROOT / (NAME + ".exe"))})
    digest = hashlib.sha256(package.read_bytes()).hexdigest().upper()
    (work / "Product.cs").write_text(f'''[assembly: System.Reflection.AssemblyVersion("{VERSION}.0")]
[assembly: System.Reflection.AssemblyFileVersion("{VERSION}.0")]
internal static class Product {{
    internal const string Version = "{VERSION}";
    internal const string Digest = "{digest}";
}}
''', encoding="utf8")
    exe = work / "setup.exe"
    subprocess.run([
        compiler, "/nologo", "/codepage:65001", "/target:winexe", "/optimize+", "/platform:anycpu",
        "/win32icon:setup.ico", "/out:setup.exe", "/r:System.Drawing.dll", "/r:System.Windows.Forms.dll",
        "/resource:game.msi,game.msi", "/resource:" + str(ROOT / "data/journal-lake.jpg") + ",lake.jpg",
        Path(__file__).with_name("Setup.cs").resolve(), "Product.cs"
    ], cwd=work, check=True)
    # Verify the actual shipping executable. Never invoke the install action.
    subprocess.run([exe, "--verify"], cwd=work, check=True, timeout=40,
                   creationflags=subprocess.CREATE_NO_WINDOW)
    return exe


def main():
    files = [
        ("GameExe", NAME + ".exe", "INSTALLDIR", "SUTGAME.EXE"),
        ("GameHtml", NAME + ".html", "INSTALLDIR", "SUTGAME.HTM"),
        ("WebCore", "desktop/Microsoft.Web.WebView2.Core.dll", "DesktopLib", "WVCORE.DLL"),
        ("WebForms", "desktop/Microsoft.Web.WebView2.WinForms.dll", "DesktopLib", "WVFORMS.DLL"),
        ("WebLoader", "desktop/WebView2Loader.dll", "DesktopLib", "WVLOAD.DLL"),
        ("WebLicense", "desktop/LICENSE.txt", "DesktopLib", ""),
        ("WebNotice", "desktop/NOTICE.txt", "DesktopLib", ""),
        ("ThreeLicense", "vendor/LICENSE", "Vendor", ""),
        ("CannonLicense", "vendor/cannon-es/LICENSE", "Cannon", ""),
        ("Letter", "金鳞的来信.md", "INSTALLDIR", "LETTER.MD"),
    ]
    with TemporaryDirectory(prefix="sut-msi-") as tmp:
        work = Path(tmp)
        entries = []
        directives = [
            ".OPTION EXPLICIT", ".Set CabinetNameTemplate=game.cab", ".Set DiskDirectoryTemplate=.",
            ".Set Cabinet=ON", ".Set Compress=ON", ".Set CompressionType=MSZIP",
            ".Set MaxDiskSize=0", ".Set MaxCabinetSize=0"
        ]
        for key, rel, folder, short in files:
            src = ROOT / rel
            shutil.copyfile(src, work / key)
            name = (short + "|" if short else "") + src.name
            entries.append((key, rel, folder, name, src.stat().st_size))
            directives.append(key)
        (work / "files.ddf").write_text("\n".join(directives) + "\n", encoding="ascii")
        subprocess.run(["makecab.exe", "/F", "files.ddf"], cwd=work, check=True,
                       stdout=subprocess.DEVNULL)
        package = work / "game.msi"
        build(work, package, entries)
        verify(work, package, entries)
        exe = wizard(work, package)
        dest = ROOT / (NAME + ".msi")
        shutil.copyfile(package, dest)
        print("Verified", dest.name, VERSION, len(entries), "files", dest.stat().st_size, "bytes")
        setup = ROOT / (NAME + "-安装.exe")
        shutil.copyfile(exe, setup)
        print("Verified", setup.name, VERSION, setup.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
