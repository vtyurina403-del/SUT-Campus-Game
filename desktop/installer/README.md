# 《又见沈工大》Windows 安装版

双击 `又见沈工大.msi`，安装结束后在开始菜单搜索「又见沈工大」。这个安装包面向当前用户，程序放在 `%LOCALAPPDATA%\Programs\SUT-Campus-Game`。也可以使用免安装 ZIP，二者任选其一。

需要 64 位 Windows、.NET Framework 4.6.2 或更新版本和 Microsoft Edge WebView2 运行时。安装包未签名，请从作者的发布页下载并核对校验值。安装包不下载额外组件，不会自动启动游戏。

在 Windows「设置 → 应用 → 已安装的应用」中找到「又见沈工大」即可卸载。卸载移除程序文件和开始菜单快捷方式，保留 `%LOCALAPPDATA%\VibeCampus\CampusBurst` 下的游戏设置和本机记录。需要局域网共享留言的玩家请使用附带服务器脚本的 ZIP 版本。

## 从源码构建

在 Windows 使用 Python 3.10 或更新版本，先按项目说明生成最新版 HTML 和桌面启动器，确认 `desktop` 中已备好 WebView2 的三个 DLL 及授权文件。在游戏源码根目录运行以下命令。

```powershell
python -B -X utf8 desktop/installer/build.py
```

脚本使用 Windows Installer API、makecab 和 expand 离线打包。它先在临时目录检查 MSI 数据库和快捷方式，读取内嵌 CAB，逐字节比对全部 10 个文件，再输出 `又见沈工大.msi`。测试仅验证安装介质，不会执行安装或卸载。公开内测版 1.0.0-beta.1 对应 Windows Installer 数字版本 1.0.0。下次发布安装包请递增脚本内的 VERSION，保持 FAMILY 不变。
