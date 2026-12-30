using System;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

// --self-test uses the private WebView2 instance only. No system-wide input or focus changes.
internal static class FlightCheck
{
    private static readonly string Report = Path.Combine(Path.GetTempPath(), "CampusBurst-check-" +
        Process.GetCurrentProcess().Id + ".log");
    internal static void Log(string line) { File.AppendAllText(Report, line + Environment.NewLine); }

    private static Task Key(CoreWebView2 core, string code, string key, int vk, bool down, bool ctrl)
    {
        string data = "{\"type\":\"" + (down ? "rawKeyDown" : "keyUp") + "\",\"key\":\"" + key +
            "\",\"code\":\"" + code + "\",\"modifiers\":" + (ctrl ? 2 : 0) +
            ",\"windowsVirtualKeyCode\":" + vk + ",\"location\":" + (vk == 17 ? 1 : 0) + "}";
        return core.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent", data);
    }

    private static async Task Verify(CoreWebView2 core, string condition)
    {
        var timer = Stopwatch.StartNew();
        bool ok;
        do
        {
            ok = await core.ExecuteScriptAsync("!!(" + condition + ")") == "true";
            if (ok) break;
            await Task.Delay(100);
        } while (timer.ElapsedMilliseconds < 18000);
        Log(condition + " => " + ok);
        Log(await core.ExecuteScriptAsync("JSON.stringify({mode,paused,throttle,z:jet.z,keys:[...keys],hidden:document.hidden})"));
        if (!ok) throw new Exception("Game input check failed.");
    }

    internal static async Task Run(CoreWebView2 core)
    {
        Log(core.Source);
        if (core.Settings.AreBrowserAcceleratorKeysEnabled) throw new Exception("Browser shortcuts still active.");
        await core.CallDevToolsProtocolMethodAsync("Emulation.setFocusEmulationEnabled", "{\"enabled\":true}");
        await Verify(core, "document.getElementById('boot')?.hidden && " +
            "(!document.getElementById('welcome')?.getClientRects().length || " +
            "document.getElementById('enterGame')?.matches(':enabled'))");
        await core.ExecuteScriptAsync("if(document.getElementById('welcome')?.getClientRects().length)" +
            "document.getElementById('enterGame').click()");
        await Verify(core, "location.search==='?desktop=1' && ui.hud && !ui.hud.hidden && !paused");
        await Key(core, "Digit3", "3", 51, true, false);
        await Key(core, "Digit3", "3", 51, false, false);
        await Verify(core, "mode==='plane'");
        await Key(core, "KeyX", "x", 88, true, false);
        await Key(core, "KeyX", "x", 88, false, false);
        await Verify(core, "firstPerson && !plane.root.visible && mode==='plane'");
        await Key(core, "KeyX", "x", 88, true, false);
        await Key(core, "KeyX", "x", 88, false, false);
        await Verify(core, "!firstPerson && plane.root.visible && mode==='plane'");
        await Key(core, "KeyW", "w", 87, true, false);
        await Verify(core, "keys.has('KeyW') && throttle>45 && jet.z===128");
        await Key(core, "KeyW", "w", 87, false, false);
        await Key(core, "ControlLeft", "Control", 17, true, true);
        await Verify(core, "keys.has('ControlLeft') && !keys.has('KeyW') && jet.z<127");
        await Key(core, "KeyW", "w", 87, true, true);
        await Verify(core, "keys.has('ControlLeft') && keys.has('KeyW') && jet.z<124 && throttle>49");
        await Key(core, "KeyW", "w", 87, false, true);
        await Key(core, "ControlLeft", "Control", 17, false, false);
        await Verify(core, "!keys.size && Math.abs(climb)<1 && throttle<42");
        await Key(core, "KeyW", "w", 87, true, false);
        await Verify(core, "keys.has('KeyW') && throttle>45");
        string altitude = await core.ExecuteScriptAsync("jet.z");
        await Key(core, "ControlLeft", "Control", 17, true, true);
        await Verify(core, "keys.has('ControlLeft') && keys.has('KeyW') && throttle>52 && jet.z<" + altitude + "-2");
        await Key(core, "ControlLeft", "Control", 17, false, false);
        await Key(core, "KeyW", "w", 87, false, false);
        await Verify(core, "mode==='plane' && !paused && !keys.size");
        await core.ExecuteScriptAsync("ui.pause.click(); ui.quit.click()");
        await Verify(core, "paused && ui.sheet.open && ui.confirmAction.textContent==='确认退出'");
        await core.ExecuteScriptAsync("ui.cancelAction.click()");
        await Verify(core, "paused && !ui.sheet.open && !ui.menu.hidden");
        await core.ExecuteScriptAsync("ui.quit.click()");
    }
}
