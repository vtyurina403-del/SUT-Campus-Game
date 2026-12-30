using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("又见沈工大")]
[assembly: AssemblyProduct("又见沈工大")]
[assembly: AssemblyDescription("沈阳工业大学 · 中央校区")]

internal static class Launcher
{
    private static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    private static readonly string Bin = Path.Combine(Root, "desktop");
    internal const string Title = "又见沈工大";
    internal static readonly string Game = FindGame();
    internal static bool Testing;
    internal static int Result;

    private static string FindGame()
    {
        string current = Path.Combine(Root, Title + ".html");
        string legacy = Path.Combine(Root, "爆米猫·校园大爆破.html");
        return File.Exists(current) || !File.Exists(legacy) ? current : legacy;
    }

    // Match entire, fixed destinations. No host prefixes, query strings or
    // additional mail headers. Never pass untrusted arguments to the shell.
    internal static bool IsAllowedLink(string url)
    {
        switch (url)
        {
            case "https://github.com/vtyurina403-del/SUT-Digital-Twin":
            case "https://github.com/vtyurina403-del/SUT-Digital-Twin/releases":
            case "https://github.com/arecibo-sys/voxel-robot-arena":
            case "https://github.com/cktang88/voxel-castle-defense":
            case "https://creativecommons.org/licenses/by-nc/4.0/":
            case "mailto:Zsir8311251@foxmail.com":
                return true;
            default:
                return false;
        }
    }

    [STAThread]
    private static int Main(string[] args)
    {
        Testing = args.Length == 1 && args[0] == "--self-test";
        Result = Testing ? 1 : 0;
        AppDomain.CurrentDomain.AssemblyResolve += ResolveSdk;
        try
        {
            if (!File.Exists(Game)) throw new FileNotFoundException("请将启动器与游戏 HTML 放在同一目录。", Game);
            Run();
        }
        catch (Exception error) { Fail(error); }
        return Result;
    }

    private static Assembly ResolveSdk(object sender, ResolveEventArgs args)
    {
        string name = new AssemblyName(args.Name).Name;
        if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms") return null;
        return Assembly.LoadFrom(Path.Combine(Bin, name + ".dll"));
    }

    // Resolve the SDK only after the handler is in place, even on a clean machine.
    [MethodImpl(MethodImplOptions.NoInlining)]
    private static void Run()
    {
        CoreWebView2Environment.SetLoaderDllFolderPath(Bin);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using (var window = new GameWindow()) Application.Run(window);
    }

    internal static void Fail(Exception error)
    {
        Result = 1;
        if (Testing) FlightCheck.Log(error.ToString());
        else MessageBox.Show("请检查同目录的 HTML、desktop 文件夹和 Microsoft Edge WebView2 运行时。\n\n" +
            error.Message, Title + "未能启动", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }
}

internal sealed class GameWindow : Form
{
    private readonly WebView2 view = new WebView2();
    private readonly TaskCompletionSource<bool> testExit = new TaskCompletionSource<bool>();
    protected override bool ShowWithoutActivation { get { return Launcher.Testing; } }

    internal GameWindow()
    {
        Text = Launcher.Title + "  |  沈阳工业大学 · 中央校区";
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(19, 36, 55);
        view.Dock = DockStyle.Fill;
        view.DefaultBackgroundColor = BackColor;
        Controls.Add(view);
        if (Launcher.Testing)
        {
            ShowInTaskbar = false;
            Opacity = 0;
            StartPosition = FormStartPosition.Manual;
            Location = new Point(-32000, -32000);
            ClientSize = new Size(960, 540);
        }
        else
        {
            StartPosition = FormStartPosition.CenterScreen;
            WindowState = FormWindowState.Maximized;
        }
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        try
        {
            string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "VibeCampus", "CampusBurst");
            var options = new CoreWebView2EnvironmentOptions();
            if (Launcher.Testing)
            {
                profile = Path.Combine(Path.GetTempPath(), "CampusBurst-check-" + Guid.NewGuid().ToString("N"));
                FlightCheck.Log(profile);
                options.AdditionalBrowserArguments = "--mute-audio --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";
            }
            var env = await CoreWebView2Environment.CreateAsync(null, profile, options);
            if (IsDisposed) return;
            await view.EnsureCoreWebView2Async(env);
            if (IsDisposed) return;
            var core = view.CoreWebView2;
            var settings = core.Settings;
            settings.AreBrowserAcceleratorKeysEnabled = false;
            settings.AreDefaultContextMenusEnabled = false;
            settings.IsSwipeNavigationEnabled = false;
            settings.IsStatusBarEnabled = false;
            settings.IsZoomControlEnabled = false;
            settings.AreDevToolsEnabled = false;
            string gameUrl = new Uri(Launcher.Game).AbsoluteUri + "?desktop=1";
            var windowMode = WindowState;
            core.ContainsFullScreenElementChanged += (s, args) => {
                if (Launcher.Testing || IsDisposed || Disposing || core.Source != gameUrl) return;
                bool full = core.ContainsFullScreenElement;
                if (full) windowMode = WindowState;
                WindowState = FormWindowState.Normal;
                FormBorderStyle = full ? FormBorderStyle.None : FormBorderStyle.Sizable;
                WindowState = full ? FormWindowState.Maximized : windowMode;
            };
            core.WebMessageReceived += (s, request) => {
                // Accept only the exact top-level local page and its single exit command.
                if (request.Source != gameUrl || core.Source != gameUrl ||
                    request.WebMessageAsJson != "\"sut:exit\"" || IsDisposed || Disposing) return;
                if (Launcher.Testing) { testExit.TrySetResult(true); return; }
                // Leave the WebView2 callback before disposing its controls.
                BeginInvoke(new Action(Close));
            };
            core.NewWindowRequested += (s, request) => {
                request.Handled = true;
                OpenLink(request.Uri, request.IsUserInitiated);
            };
            // Some runtimes deliver mailto here instead of opening a new window.
            core.LaunchingExternalUriScheme += (s, request) => {
                request.Cancel = true;
                OpenLink(request.Uri, request.IsUserInitiated);
            };
            core.NavigationStarting += (s, request) => {
                // Legacy .NET treats the query of a file: URL as part of its filename.
                Uri target;
                string path = request.Uri.Split('?', '#')[0];
                request.Cancel = !Uri.TryCreate(path, UriKind.Absolute, out target) || !target.IsFile ||
                    !String.Equals(target.LocalPath, Launcher.Game, StringComparison.OrdinalIgnoreCase);
            };
            core.NavigationCompleted += Loaded;
            core.Navigate(gameUrl);
        }
        catch (Exception error) { Stop(error); }
    }

    private void OpenLink(string url, bool userInitiated)
    {
        if (!userInitiated || !Launcher.IsAllowedLink(url)) return;
        if (Launcher.Testing) { FlightCheck.Log("Intercepted link: " + url); return; }
        try
        {
            using (Process.Start(new ProcessStartInfo(url) { UseShellExecute = true })) { }
        }
        catch (Win32Exception)
        {
            MessageBox.Show(this, "请检查系统默认浏览器或邮件应用。", Launcher.Title, MessageBoxButtons.OK, MessageBoxIcon.Information);
        }
    }

    private async void Loaded(object sender, CoreWebView2NavigationCompletedEventArgs e)
    {
        try
        {
            if (!e.IsSuccess) throw new IOException("无法加载本地游戏 " + e.WebErrorStatus);
            view.CoreWebView2.NavigationCompleted -= Loaded;
            if (!Launcher.Testing) { view.Focus(); return; }
            await FlightCheck.Run(view.CoreWebView2);
            await view.CoreWebView2.ExecuteScriptAsync("ui.confirmAction.click()");
            if (await Task.WhenAny(testExit.Task, Task.Delay(4000)) != testExit.Task)
                throw new Exception("Exit command did not reach the native game window.");
            FlightCheck.Log("Exit confirmed by WebView2. PASS");
            Launcher.Result = 0;
            Close();
        }
        catch (Exception error) { Stop(error); }
    }

    private void Stop(Exception error)
    {
        if (IsDisposed) return;
        Launcher.Fail(error);
        Close();
    }
}
