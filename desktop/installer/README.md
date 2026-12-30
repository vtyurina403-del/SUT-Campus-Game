# 《又见沈工大》Windows 安装版

**发给同学时只需要一个 EXE 安装包。** 在发布页下载 Windows x64 的 EXE，双击打开中文向导，点击「开始安装」。安装完成后点「进入游戏」，以后可以从开始菜单搜索「又见沈工大」。请先关闭正在运行的游戏，再执行升级。

| 格式 | 适合的使用方式 |
| --- | --- |
| EXE 安装包 | 含安装向导、运行环境检查和完整 MSI，本地构建名为 `又见沈工大-安装.exe` |
| MSI 安装包 | 直接交给 Windows Installer 安装，需自行确认运行环境 |
| 免安装 ZIP | 完整解压后运行 `又见沈工大.exe`，请保留同目录的网页与 desktop 文件夹 |

三种格式任选其一。EXE 和 MSI 都为当前用户安装，程序放在 `%LOCALAPPDATA%\Programs\SUT-Campus-Game`。启动器和安装包未做代码签名，请从[游戏发布页](https://github.com/vtyurina403-del/SUT-Campus-Game/releases)下载并核对 SHA-256。

## 在另一台电脑上运行

需要 x64 Windows、[.NET Framework 4.6.2 或更高版本](https://dotnet.microsoft.com/download/dotnet-framework)、[Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)和能够运行 WebGL 2 的图形环境。建议先更新显卡驱动。向导会按微软文档检测 [Framework 版本](https://learn.microsoft.com/zh-cn/dotnet/framework/install/how-to-determine-which-versions-are-installed)和 [WebView2 运行时](https://learn.microsoft.com/zh-cn/microsoft-edge/webview2/concepts/distribution)，不会测试实际显卡性能。

已具备运行环境时，安装和游玩都可离线进行。如果向导提示缺少组件，请点击「打开微软官方下载页」安装，完成后点「重新检测」。离线电脑可以事先通过其他电脑下载 WebView2 的 x64 独立安装程序。安装向导本身需要 Windows 提供 .NET Framework 4 运行环境，无法启动时请先检查系统组件。

在 Windows「设置 → 应用 → 已安装的应用」中找到「又见沈工大」即可卸载。卸载移除程序文件和开始菜单快捷方式，保留 `%LOCALAPPDATA%\VibeCampus\CampusBurst` 下的游戏设置和本机记录。需要局域网共享留言的玩家请使用附带服务器脚本的 ZIP 版本。

## 从源码构建

在 Windows 使用 Python 3.10 或更新版本，先按项目说明生成最新版 HTML 和桌面启动器，确认 `desktop` 中已备好 WebView2 的三个 DLL 及授权文件。在游戏源码根目录运行以下命令。

```powershell
python -B -X utf8 desktop/installer/build.py
```

脚本使用 Windows Installer API、makecab 和 expand 离线打包，检查 MSI 数据库和快捷方式，读取内嵌 CAB，逐字节比对全部 10 个文件。随后用系统自带的 Windows PowerShell 读取启动器图标，通过 .NET Framework 的 C# 编译器把安装向导、封面和同一个 MSI 打包为独立 EXE。测试执行安装程序的 `--verify` 参数，校验内嵌 MSI 的 SHA-256 和封面解码，退出码为 0 表示通过。整个构建过程不会执行安装或卸载。

构建成功后，游戏根目录下会生成 `又见沈工大.msi` 和 `又见沈工大-安装.exe`。内测版 1.1.10-beta.13 对应 Windows Installer 数字版本 1.1.10。下次发布安装包请递增脚本内的 VERSION，保持 FAMILY 不变。
