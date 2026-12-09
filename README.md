# 医词 MEDLEX
医词 MEDLEX 收录 686 个词条，分为解剖学（306）、组织学（220）、胚胎学（110）和考试英语（50）四本词书。各章可按必背和拓展筛选。今日学习进入独立背词页，支持自动发音、自评、提示、释义及续学。认词时切换术语会自动发音，首次展开释义时会再次读出英文术语。中译英和拼写在揭晓答案后自动发音。释义页按词条呈现医学释义、构词拆解和可朗读的例句。专项提供双向回忆、拼写、词根联想、错词复习和全英题干训练。

- [在线网页版](https://19192207757-max.github.io/medlex/)
- [下载 Android APK](https://19192207757-max.github.io/medlex/downloads/Medlex.apk)
- [GitHub 发布记录](https://github.com/19192207757-max/medlex/releases)

学习时可以撤回上一词的评分，恢复原有复习时间和错词状态。完成一轮后，可立即回练没认出或靠提示认出的词。电脑端支持 `1`、`2`、空格和 `Z`，对应的操作可在设置中查看。

背词小组会在首遍后打乱顺序回练需要提示或未想起的词，同一词的回练计入原组进度。每日复习混排到期熟词和薄弱词。下一次复习按答题情况安排，次日复习后可逐步拉开至 3、7、14、30 天。错词须在两个不同的后续学习日独立答对才会从对应错词分类移出。

每日新词、复习和每组词数可单独调整。今日任务按剩余额度分组，组末可继续学习或加练。完成的词即时保存，未完成的当日学习或加练组可续学。

244 个专业词条的释义页提供中英文名词解释，其中解剖学 99 个、组织学 93 个、胚胎学 52 个。在词书勾选「只看有名词解释的词」，然后选择「练这一组」，即可集中复习。词卡释义页也会按词条提供同义词、课程联想和成组对照。个人课程笔记在设备本机保存，并随进度 JSON 导出。

网页版首次在线加载后可离线使用。支持 PWA 的浏览器可以把网页添加到主屏幕。安卓应用支持 Android 6.0 及以上，安装包自带词库。英语发音依赖设备的语音服务。进度保存在使用的浏览器或应用内，可在设置中导出或导入 JSON。

## 开发

网页和 Android WebView 共用 `web` 下的学习界面和词库。`web/terms.js` 保存词条、词根和全英题。给词条分章时保留已有的 `id`，以便接续学习进度。`medlex_anki.tsv` 是对应的 Anki 词库，三列依次为英文、释义与提示、标签。解剖名词的参考框架可查阅 [IFAA 解剖学术语](https://ifaa.net/committees/anatomical-terminology-fipat/fipat-ifaa-terminologies/)，必背范围以本课程资料为准。

`web/definitions.js` 按词条 `id` 保存补充的中文作答和英文作答。`web/details.js` 保存既有中英名词解释、原创双语医学例句和人工标注的构词拆解。构词可参考 [MedlinePlus 医学构词表](https://medlineplus.gov/appendixa.html)，组织学和发育用语可参考 [OpenStax Anatomy and Physiology 2e](https://openstax.org/details/books/anatomy-and-physiology-2e)。

`web/associations.js` 保存同义词和课程对照组。组内词条用已有的 `id` 引用，以便在相关词卡共享同一组记忆线索。

网页可用静态文件服务器预览，PWA 离线缓存需要 HTTPS 或本地回环地址。更改网页资源时，更新 `index.html` 中的版本参数和 `sw.js` 的缓存清单。

本地 Android 构建使用 JDK 17、Android SDK 34、Build Tools 34.0.0 和 Gradle 8.7。

```sh
gradle -p android :app:assembleDebug --no-daemon
```

推送 `main` 会触发 Pages 部署和 Android 构建。发布新 APK 后，从 `main` 手动运行 **Deploy web app**，即可更新 Pages 上的安装包。GitHub Actions 生成的 APK 使用调试签名。更换签名时，请先导出进度，再卸载旧版并安装新版。
