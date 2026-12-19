# 法学研习室

独立仓库 FiveVM/law-studying，网站入口 https://fivevm.github.io/law-studying/ 。主分支根目录直接发布。本站独立使用 Manifest ID、Service Worker、缓存前缀、IndexedDB、账户会话与法学数据表。GitHub Pages 的不同路径共享浏览器同源边界，本站只加载本地静态资源，禁止在同源项目内加入不可信脚本。题库、前端和公开发布密钥可见，个人答案和口令不可提交至 Git。

## 更新题库

- bank.js 的 id 一经分配不可修改、复用或依赖排序。保留历史题目，修订现有讲解不改变旧记录的 snap 快照。新增题目使用新批次前缀。ch、module、topic 构成三级目录，level 为 1 至 3。
- source 为机构卷名或 AI 模拟。核实高校原卷后才将 real 设为 true，填写 source、year 与 order。link 指向同考点训练的稳定编号。新试卷要在 papers 的来源中登记，避免与原有科兴试卷混编。
- opts、key 和 why 供客观题使用，答案为排序后不重复的字母。model 供主观题使用。debate 为 true 时不自动判分。refs 指向 laws.js，标明法规、版本、条号、学习摘要及链接。核对题号、版本、生效时间与解析后再上线。
- 更新静态文件要同步递增 sw.js 的 version 并更新缓存清单。通过 GitHub Pages 发布，旧客户端在检测到新版本后可手动切换。不得清空本地学习数据。
- core.js 管理路由和学习统计，app.js 负责答题、计时、自评与复习，store.js 管理账户和同步。题库不含个人答题信息。

## 数据维护

Supabase 的 public.law_events 独立存储法学记录。使用现有个人账户登录。事件通过 user_id 和 event_id 联合去重，authenticated 仅可读写自己的数据，使用 insert 和 select，无需更新或删除。answer 记录作答，favorite 记录收藏，status 记录掌握状态或自评分，exam 记录考试汇总。所有时间存储为 UTC，学习日以东八区划分。抽查答题时优先读取 question_id、occurred_at、payload 中的 topic、correct、seconds、self、mode，按用户限定范围，排除争议与主观自评后计算正确率。未同步数据不在数据库中。

主动发起同步或登录后联网时合并事件。未提交草稿与进行中计时仅保留在原设备。访客数据合并需在登录表单勾选。除非明确要求，不要在新版本中更换域名、会话命名空间或数据库表。ChatGPT 在用户授权的会话中可按需读取数据库、维护题库和提交版本；本应用不常驻调用模型。
