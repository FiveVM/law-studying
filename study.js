"use strict";
// 旧阶段卷仅在有对应正文时挂接教材。其它考点的复习提示不标为教材内容。
const oldBook = {
  法的起源: ["1-03", "1-04"],
  法与道德: ["1-21"],
  法制的基本要求: ["3-01", "3-02"],
  宪法解释: ["2-26"],
  法律部门: ["2-20"],
  统一战线: ["34", "35"],
  法制与法治: ["3-01", "3-07"],
  司法基本要求: ["2-23"],
  有权解释: ["2-26"],
  政策与法律: ["2-03"],
  全面依法治国: ["3-08", "3-09", "3-10"],
  宪法效力: ["02", "03"],
  法律制裁: ["2-30"],
  法律意识: ["3-05"],
  民族区域自治: ["39", "40"],
  人民代表大会制度: ["25", "26"],
};
const reviewNotes = {
  法的起源:
    "习惯反映反复出现的社会生活需要。习惯经国家认可并获得国家强制力保障，可以成为习惯法。|结合题干区分社会生活的需要与阶级关系的变化。",
  法与道德:
    "二者都是调整人的行为的社会规范，体现一定的价值取向。|法律由国家强制力保证实施。道德主要依靠内心信念、习惯和社会评价。",
  法制的基本要求: "有法可依、有法必依、执法必严、违法必究。",
  宪法解释: "全国人大修改宪法。全国人大常委会解释宪法、监督宪法的实施。",
  法律部门:
    "划分部门法主要看法律调整的社会关系，同时考虑调整方法。|同一法律部门可以包含多部规范性法律文件。",
  统一战线:
    "中国人民政治协商会议是有广泛代表性的统一战线组织。|区分政治协商和国家权力机关行使职权。",
  国家主席:
    "国家主席由全国人大选举。区分作出决定的机关与根据决定公布法律、任免人员或宣布事项的主体。",
  基本经济制度:
    "国有经济是国民经济中的主导力量。城市土地属于国家所有，农村和城市郊区土地原则上归集体所有，法律规定归国家所有的除外。|矿藏、水流属国家所有。森林等自然资源须注意法定集体所有的例外。",
  法律监督机关:
    "检察院是国家的法律监督机关，法院是国家的审判机关，监察委员会是国家的监察机关。",
  法制与法治:
    "法制着眼于法律制度及其实际运行，法治强调依法治理、规范公权力的原则。",
  司法基本要求:
    "正确、合法、及时、便民。证明标准随诉讼类型而异，合法兼顾实体与程序。|及时须遵守法定期限，便民也须遵守法定程序。",
  有权解释:
    "先核对发布机关是否有权，再核对程序、文件形式和适用范围。|个案答复和具有普遍约束力的解释需要区分。本卷此题有争议。",
  政策与法律:
    "根本利益和目标一致。党的政策指导立法和法律实施，法律为落实政策提供制度保障。|政策转化为法律须经法定程序。比较制定主体、实施保障、稳定性，不能以政策代替法律。",
  全面依法治国:
    "科学立法是前提，严格执法是关键，公正司法是防线，全民守法是基础。|依法治国、依法执政、依法行政共同推进。法治国家、法治政府、法治社会一体建设。|从保障权利、规范权力、稳定预期、化解纠纷说明必要性。行政处罚注意事先告知和陈述申辩。",
  权利与义务:
    "权利与义务相互依存。公民权利主体和内容具有广泛性，平等保护允许合理差别。|劳动和受教育既是权利，也是义务。",
  国务院职权:
    "区分建置和区域划分。全国人大批准省、自治区、直辖市的建置，国务院批准其区域划分。|决定紧急状态要看范围。全国或整个省级行政区与省级行政区内部分地区的决定机关不同。",
  两院办案原则:
    "法院依法独立行使审判权，检察院依法独立行使检察权。以事实为根据，以法律为准绳。|注意公开审判的法定例外，区分共同原则和检察院的监督职能。",
  政治自由:
    "政治自由包括言论、出版、集会、结社、游行、示威。|人身自由、人格尊严、住宅、通信另有宪法保障，注意题干要求的类别。",
  中央国家机关:
    "中央军委领导全国武装力量，军委主席对全国人大和全国人大常委会负责。|国家监察委员会领导地方各级监察委员会。区分国家主席职权和政协职能。",
};
function pageLabel(c) {
  if (c.code === "01") return "章首导图、手写笔记及第 32 页";
  if (c.code === "17") return "第 36 页笔记、第 38 页正文";

  return "第 " + c.page + " 页";
}
function studyKey(q) {
  return q.lesson
    ? (q.ch === BOOK4 ? "book4/" : "book/") + q.lesson
    : q.ch + "/" + q.topic;
}
function mustRecite() {
  return !!run && !run.exam && !run.learned?.includes(studyKey(live()));
}
function studyCards(q) {
  if (q.lesson) return [LESSONS.get(q.lesson)];
  if (q.type !== "案例分析题" && oldBook[q.topic])
    return oldBook[q.topic].map((code) => LESSONS.get(code));
  const old = BANK.find(
    (x) => x.topic === q.topic && x.source === "科兴阶段测试" && x.model,
  );
  return [
    {
      topic: q.topic,
      points:
        q.type === "案例分析题"
          ? [q.memo, "注意处罚理由告知与听取申辩。"]
          : reviewNotes[q.topic]?.split("|") || old?.model || [q.memo],
      prompt: q.memo,
      refs: q.refs,
    },
  ];
}
function recitePage(q) {
  const cards = studyCards(q),
    c = cards[0],
    isBook = !!c.code;
  const groupRows = run.ids
    .map((k) => byID[k])
    .filter((x) => studyKey(x) === studyKey(q));
  const parts = cards
    .map(
      (
        x,
      ) => `<section class="readpart"><div class="between"><h3>${x.topic}</h3></div>
 <small>${isBook ? "科兴讲义 · " + pageLabel(x) + " · 要点整理" : "科兴阶段卷 · 复习提要，含已学范围以外的内容"}</small>
 <ol>${x.points.map((p) => "<li>" + esc(p) + "</li>").join("")}</ol>
 ${x.note ? '<div class="readnote">' + esc(x.note) + "</div>" : ""}</section>`,
    )
    .join("");
  const refs = U(cards.flatMap((x) => x.refs));
  return `<div class="quiz recite"><div class="between mb">${btn(I("ArrowLeft") + "返回", () => go(run.origin), "back")}<b class="grow ell">${q.module}</b>${run.at ? btn("上一题", () => jump(run.at - 1), "outline") : ""}</div>
 <article class="card pad"><div class="between">${tag(isBook ? "重点背诵" : "考前复习")}<small>${q.lesson ? q.ch + " · 考点 " + c.local : "阶段卷 · " + q.ch}</small></div>
 <small id="maskedTopic" hidden>${q.topic}</small><h2>${cards.map((x) => esc(x.prompt)).join(" ")}</h2>
 <div id="recallText">${parts}${refs.length ? "<details><summary>法条核对 · " + refs.length + ' 处</summary><div class="stack">' + refs.map(lawCard).join("") + "</div></details>" : ""}</div>
 <div class="readfoot">${btn(
   "遮住要点",
   () => {
     const el = $("recallText");
     el.hidden = !el.hidden;
     $("maskedTopic").hidden = !el.hidden;
     const b = $("mask");
     b.textContent = el.hidden ? "显示要点" : "遮住要点";
     b.setAttribute("aria-expanded", String(!el.hidden));
     window.scrollTo(0, 0);
   },
   "outline block",
   'id="mask" aria-controls="recallText" aria-expanded="true"',
 )}
 ${btn("我背过了，开始做题", confirmRecite, "primary block", 'id="recited"')}
 <small>${groupRows.length} 道练习 · ${U(groupRows.map((x) => x.type)).join("、")}<br>背诵不计时，确认后开始计算答题用时。</small></div></article></div>`;
}
function confirmRecite() {
  if (!mustRecite()) return;
  (run.learned ??= []).push(studyKey(live()));
  tick = Date.now();
  persist();
  render(true);
  clock();
}
function reread() {
  if (run.exam) return;
  accrue();
  tick = 0;
  run.learned = run.learned.filter((key) => key !== studyKey(live()));
  persist();
  render(true);
}
function bookInfo(q) {
  const c = LESSONS.get(q.lesson);
  if (!c) return "";
  return `<div class="panel mt"><h3>${q.topic}</h3>${q.opts || c.note || c.num === 4 ? '<p class="mt"><b>答题提示　</b>' + q.note + "</p>" : ""}<p class="mt">科兴讲义 · ${pageLabel(c)} · AI 编写的教材模拟题，非真题。解析供自查。</p></div>
 <details><summary>回看背诵重点与依据</summary><div class="stack">${c.points.map((s) => "<p>" + esc(s) + "</p>").join("")}${esc(c.note)}${q.refs.map(lawCard).join("")}</div></details>`;
}
