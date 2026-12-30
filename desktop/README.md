# 又见沈工大

沈阳工业大学 · 中央校区

解压后双击上层目录的 `又见沈工大.exe`。复制游戏时，请把启动器、`又见沈工大.html` 和整个 `desktop` 文件夹放在一起。启动器优先加载同目录的新版 HTML，找不到时再尝试旧版 `爆米猫·校园大爆破.html`。

运行环境为 64 位 Windows、.NET Framework 4.6.2 或更新版本和 [Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。

窗口只加载本地游戏，自动加上 `?desktop=1`。飞行时按 W 加速，按 Ctrl 下降，可以同时按。按 Tab 打开暂停菜单，从「设置」切换全屏，或点「退出游戏」查看本局统计并确认退出。也可以用 Alt + F4 或窗口关闭按钮直接退出。浏览器快捷键只在游戏窗口内禁用。直接用浏览器打开 HTML 时，Ctrl + W 仍可能关掉标签页。

点击作者页的项目仓库、模型下载、授权说明或致谢链接，会在系统默认浏览器中打开相应页面。点击邮箱会调用默认邮件应用。启动器只接受作者页预设的六个完整地址，其他弹窗和外部导航会被拦截。

窗口单独保存游戏设置和最高分，数据目录为 `%LOCALAPPDATA%\VibeCampus\CampusBurst`。

## 构建

在当前目录的 PowerShell 中运行 `.\build.ps1`。脚本按 SHA-256 核对三个 DLL 和授权文件，已有文件与指定版本一致时可离线构建。缺失或不一致时，脚本会从 [NuGet](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3405.78) 获取 SDK，校验安装包后补齐文件。也可用 `-Package` 指定已下载的同版本 nupkg。脚本绘制多尺寸钟楼图标，再用系统自带的 C# 编译器将图标嵌入启动器。

## 飞行输入检查

在当前目录的 PowerShell 中运行以下命令。自测使用独立的临时用户数据和隐藏窗口，通过 WebView2 的调试协议向该窗口发送输入，不占用系统键盘。日志首行为该次测试的数据目录。

```powershell
$p = Start-Process -WindowStyle Hidden -FilePath (Resolve-Path '..\又见沈工大.exe').Path -ArgumentList '--self-test' -PassThru
$p.WaitForExit()
Get-Content -LiteralPath "$env:TEMP\CampusBurst-check-$($p.Id).log"
$p.ExitCode
```

检查包括进入飞行、单键加速、单键下降、两种顺序按住 Ctrl 和 W、松开后恢复。日志末行 `PASS` 且退出码为 0 表示通过。
