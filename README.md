# 医词 MEDLEX
医词 MEDLEX 收录 384 个解剖学、组织学和胚胎学术语，支持双向回忆、拼写、词根联想、间隔复习、错词复习和全英题干训练。

- [在线网页版](https://19192207757-max.github.io/medlex/)
- [下载 Android APK](https://19192207757-max.github.io/medlex/downloads/Medlex.apk)
- [GitHub 发布记录](https://github.com/19192207757-max/medlex/releases)

网页版首次在线加载后可离线使用。支持 PWA 的浏览器可以把网页添加到主屏幕。安卓应用支持 Android 6.0 及以上，安装包自带词库。英语发音依赖设备的语音服务。进度保存在使用的浏览器或应用内，可在设置中导出或导入 JSON。

## 开发

`web/index.html` 是网页和 Android WebView 共用的词库与学习界面。`medlex_anki.tsv` 是 v1.0 的 Anki 兼容词库。网页可用静态文件服务器预览，PWA 离线缓存需要 HTTPS 或本地回环地址。

本地 Android 构建使用 JDK 17、Android SDK 34、Build Tools 34.0.0 和 Gradle 8.7。

```sh
gradle -p android :app:assembleDebug --no-daemon
```

推送 `main` 会触发 Pages 部署和 Android 构建。发布新 APK 后，从 `main` 手动运行 **Deploy web app**，即可更新 Pages 上的安装包。GitHub Actions 生成的 APK 使用调试签名。更换签名时，请先导出进度，再卸载旧版并安装新版。
