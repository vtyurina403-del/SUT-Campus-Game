using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("又见沈工大 · 安装向导")]
[assembly: AssemblyProduct("又见沈工大")]
[assembly: AssemblyCompany("金鳞")]

internal static class Setup
{
    internal static readonly string DirectoryName = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Programs", "SUT-Campus-Game");
    internal static readonly string Game = Path.Combine(DirectoryName, "又见沈工大.exe");

    internal static Stream Resource(string name)
    {
        Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
        if (stream == null) throw new InvalidDataException("安装文件不完整，请重新下载。");
        return stream;
    }

    private static void Check(Stream package)
    {
        using (SHA256 sha = SHA256.Create())
            if (BitConverter.ToString(sha.ComputeHash(package)).Replace("-", "") != Product.Digest)
                throw new InvalidDataException("安装文件校验未通过，请从发布页重新下载。");
    }

    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Length != 0)
        {
            if (args.Length != 1 || args[0] != "--verify") return 2;
            try
            {
                using (Stream package = Resource("game.msi")) Check(package);
                using (Stream banner = Resource("lake.jpg"))
                using (Image img = Image.FromStream(banner)) return img.Width > 0 ? 0 : 1;
            }
            catch { return 1; }
        }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using (Wizard wizard = new Wizard()) Application.Run(wizard);
        return 0;
    }

    internal static bool HasWebView()
    {
        const string app = @"\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
        foreach (string path in new[] { @"HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node", @"HKEY_CURRENT_USER\Software" })
        {
            Version version;
            if (Version.TryParse(Registry.GetValue(path + app, "pv", null) as string, out version)
                && version > new Version(0, 0, 0, 0)) return true;
        }
        return false;
    }

    internal static bool HasFramework()
    {
        return Convert.ToInt32(Registry.GetValue(
            @"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full", "Release", 0)) >= 394802;
    }

    internal static int RunInstaller()
    {
        // An independent, unguessable path prevents simultaneous launches from sharing an MSI.
        string folder = Directory.CreateDirectory(Path.Combine(Path.GetTempPath(),
            "SUTGame-" + Guid.NewGuid().ToString("N"))).FullName;
        string file = Path.Combine(folder, "game.msi");
        try
        {
            using (Stream source = Resource("game.msi"))
            using (FileStream output = new FileStream(file, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                source.CopyTo(output);
            using (FileStream package = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read))
            {
                Check(package);
                var command = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "msiexec.exe"),
                    "/i \"" + file + "\" /passive /norestart") {
                    UseShellExecute = false, WorkingDirectory = folder
                };
                using (Process installer = Process.Start(command))
                {
                    installer.WaitForExit();
                    return installer.ExitCode;
                }
            }
        }
        finally
        {
            // Never clean up unrelated contents or turn a successful install into an error.
            try { File.Delete(file); Directory.Delete(folder, false); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }
    }
}

internal sealed class Wizard : Form
{
    private readonly Label status = new Label();
    private readonly Label detail = new Label();
    private readonly Button next = new Button();
    private readonly Button cancel = new Button();
    private readonly LinkLabel download = new LinkLabel();
    private readonly Color navy = Color.FromArgb(14, 42, 63);
    private string prerequisite;
    private bool busy, done;

    internal Wizard()
    {
        Text = "又见沈工大 · 安装向导";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(252, 248, 235);
        ForeColor = navy;
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        AutoScaleMode = AutoScaleMode.Dpi;
        AutoScaleDimensions = new SizeF(96, 96);
        Font = new Font("Microsoft YaHei UI", 10);
        ClientSize = new Size(576, 420);

        var banner = new PictureBox { Size = new Size(576, 162), SizeMode = PictureBoxSizeMode.CenterImage };
        using (Stream stream = Setup.Resource("lake.jpg"))
        using (Image artwork = Image.FromStream(stream))
            banner.Image = new Bitmap(artwork, 576, 324);
        Controls.Add(banner);
        var title = new Label { Text = "又见沈工大    /    中央校区", Font = new Font(Font, FontStyle.Bold),
            Padding = new Padding(24, 0, 0, 0),
            TextAlign = ContentAlignment.MiddleLeft, ForeColor = Color.White, BackColor = navy };
        title.SetBounds(0, 162, 286, 42);
        Controls.Add(title);
        var version = new Label { Text = "Windows x64   /   " + Product.Version,
            Padding = new Padding(0, 0, 24, 0),
            ForeColor = Color.FromArgb(97, 238, 210), BackColor = navy,
            TextAlign = ContentAlignment.MiddleRight };
        version.SetBounds(286, 162, 290, 42);
        Controls.Add(version);
        status.SetBounds(27, 225, 524, 34);
        status.Font = new Font(Font.FontFamily, 15, FontStyle.Bold);
        detail.SetBounds(29, 268, 522, 68);
        detail.ForeColor = Color.FromArgb(55, 78, 90);
        download.SetBounds(28, 363, 267, 29);
        download.Text = "打开微软官方下载页";
        download.LinkColor = Color.FromArgb(0, 102, 96);
        download.LinkClicked += (s, e) => {
            try { using (Process.Start(new ProcessStartInfo(prerequisite) { UseShellExecute = true })) { } }
            catch (Win32Exception) { MessageBox.Show(this, prerequisite, "请用浏览器打开"); }
        };
        cancel.SetBounds(307, 349, 90, 44);
        cancel.FlatStyle = FlatStyle.Flat;
        cancel.FlatAppearance.BorderColor = Color.FromArgb(181, 192, 190);
        cancel.Click += (s, e) => Close();
        next.SetBounds(408, 349, 140, 44);
        next.BackColor = Color.FromArgb(255, 199, 51);
        next.Font = new Font(Font, FontStyle.Bold);
        next.FlatStyle = FlatStyle.Flat;
        next.FlatAppearance.BorderSize = 0;
        next.Click += Continue;
        Controls.AddRange(new Control[] { status, detail, next, cancel, download });
        CancelButton = cancel;
        FormClosing += (s, e) => { if (busy && e.CloseReason == CloseReason.UserClosing) e.Cancel = true; };
        FormClosed += (s, e) => banner.Image.Dispose();
        Inspect();
    }

    private void Inspect()
    {
        cancel.Text = "取消";
        next.Text = "重新检测";
        prerequisite = null;
        status.Text = "安装前还差一步";
        if (!Environment.Is64BitOperatingSystem)
        {
            detail.Text = "游戏需要 64 位 Windows。你也可以用浏览器试玩网页版。";
            next.Enabled = false;
        }
        else if (!Setup.HasFramework())
        {
            detail.Text = "请先安装 .NET Framework 4.6.2 或更高版本，完成后再检测一次。";
            prerequisite = "https://dotnet.microsoft.com/download/dotnet-framework";
        }
        else if (!Setup.HasWebView())
        {
            detail.Text = "请先安装 Microsoft Edge WebView2 运行时，再回来点「重新检测」。\n如果电脑无法联网，可以在其他电脑下载 x64 离线安装程序。";
            prerequisite = "https://developer.microsoft.com/microsoft-edge/webview2/";
        }
        else
        {
            status.Text = "准备安装《又见沈工大》";
            detail.Text = "游戏将安装到当前用户的程序目录，并在开始菜单创建快捷方式。\n升级前请先关闭游戏。本机设置和记录会保留。";
            next.Text = "开始安装";
        }
        download.Visible = prerequisite != null;
    }

    private void Continue(object sender, EventArgs args)
    {
        if (busy) return;
        if (done)
        {
            try
            {
                using (Process.Start(new ProcessStartInfo(Setup.Game) {
                    UseShellExecute = false, WorkingDirectory = Setup.DirectoryName })) { }
                Close();
            }
            catch (Win32Exception) { MessageBox.Show(this, "请从开始菜单打开「又见沈工大」。"); }
            return;
        }
        if (prerequisite != null) { Inspect(); return; }
        busy = true;
        next.Enabled = cancel.Enabled = false;
        status.Text = "正在安装";
        next.Text = "请稍候";
        detail.Text = "正在校验游戏文件并交给 Windows 安装。完成前请保留此窗口。";
        var worker = new BackgroundWorker();
        worker.DoWork += (s, e) => e.Result = Setup.RunInstaller();
        worker.RunWorkerCompleted += (s, e) => {
            worker.Dispose();
            busy = false;
            next.Enabled = cancel.Enabled = true;
            cancel.Text = "关闭";
            if (e.Error != null) { Failed(e.Error.Message); return; }
            int result = (int)e.Result;
            if (result == 0 && File.Exists(Setup.Game))
            {
                done = true;
                status.Text = "安装完成，欢迎回到工大";
                detail.Text = "以后可以在开始菜单中搜索「又见沈工大」。";
                next.Text = "进入游戏";
            }
            else if (result == 3010 || result == 1641)
            {
                status.Text = "安装完成";
                detail.Text = "请重启电脑后从开始菜单打开游戏。";
                next.Visible = false;
            }
            else if (result == 1602) Inspect();
            else if (result == 1618) Failed("另一个安装程序正在运行。请等它结束后重试。");
            else if (result == 1638) Failed("电脑上已有其他版本，请先检查已安装的应用。");
            else if (result == 0) Failed("找不到游戏启动器。请从开始菜单打开游戏，或检查系统的应用保护记录。");
            else Failed("请关闭游戏并检查可用磁盘空间，再重试。Windows 返回码 " + result + "。");
        };
        worker.RunWorkerAsync();
    }

    private void Failed(string message)
    {
        status.Text = "未能完成安装";
        detail.Text = message;
        next.Text = "重试";
    }
}
