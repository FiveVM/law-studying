"use strict";
const TEXT_CH = [
  "第一章　法的一般原理",
  "第二章　我国社会主义法",
  "第三章　我国社会主义法制与法治",
  BOOK4,
];
const TEXT_RANGE = [
  "第 1–9 页",
  "第 10–23 页",
  "第 24–30 页",
  "第 31–44 页 · 前五节",
];
const TEXT_TYPES = {
  S: "单选题",
  M: "多选题",
  D: "名词解释",
  J: "简答题",
  L: "论述题",
};
const TEXT_BANK = [];
{
  const cards = [...LESSONS.values()].map((c) => ({
    ...c,
    num: 4,
    local: c.code,
  }));
  // S/M: 答案、题干、逐项解析。D/J/L: 题干、框架、专用答案（默认使用本卡要点）。
  for (const [
    num,
    module,
    local,
    page,
    topic,
    prompt,
    body,
    law,
    note,
    items,
  ] of [...course1, ...course2]) {
    const code = num === 4 ? local : num + "-" + local;
    const refs = law ? law.split(" ") : [];
    const points = body.split("|");
    const c = {
      num,
      code,
      local,
      page,
      topic,
      prompt,
      points,
      refs,
      note,
      rows: [],
    };
    const frame = items.find(([t]) => t === "D" || t === "J")?.[2] || prompt;
    for (const [t, a, b, d] of items) {
      let q = {
        id: "FX-C0" + num + "-" + local + "-" + t,
        lesson: code,
        ch: TEXT_CH[num - 1],
        module,
        topic,
        refs,
        source: BOOK_SOURCE,
        year: 2026,
        debate: false,
        real: false,
        type: TEXT_TYPES[t],
        note: frame,
      };
      if (t === "S" || t === "M") {
        const pairs = d.split("|").map((s) => s.split("/"));
        Object.assign(q, {
          level: t === "S" ? 1 : 2,
          key: a,
          stem: b,
          opts: pairs.map((o) => o[0]),
          why: pairs.map((o) => o[1]),
          memo: prompt,
        });
      } else {
        Object.assign(q, {
          level: t === "D" ? 2 : 3,
          stem: a,
          memo: b,
          model: d ? d.split("|") : points.slice(),
          note: note || "本题对应讲义第" + page + "页。" + prompt,
        });
      }
      c.rows.push(q);
      BANK.push(q);
    }
    cards.push(c);
  }
  // 已有第四章题号和学习记录保持不变。10a、10b 插入第34页。
  LESSONS.clear();
  cards.sort((a, b) => a.num - b.num || a.local.localeCompare(b.local, "en"));
  for (const c of cards) {
    LESSONS.set(c.code, c);
    c.rows.forEach((q, i) => {
      q.link = c.rows[(i + 1) % c.rows.length].id;
      q.order = TEXT_BANK.push(q);
    });
  }
  // 新答卷对照教材。历史解析读取答题时保存的快照。
  for (const [suffix, code] of Object.entries({
    D01: "2-30",
    D02: "3-05",
    D03: "39",
    J02: "2-03",
  })) {
    const q = BANK.find((x) => x.id === "KX-202612-" + suffix);
    const m = LESSONS.get(code).rows.find((x) => x.type === q.type);
    Object.assign(q, {
      model: m.model.slice(),
      memo: m.memo,
      note: m.note,
      refs: [...new Set([...q.refs, ...m.refs])],
    });
  }
  const essay = BANK.find((x) => x.id === "KX-202612-L01");
  essay.model = essay.model.slice(0, 3).concat(LESSONS.get("3-09").points);
  essay.memo = "共同推进的三个方面 → 一体建设的三个层次 → 第29页的三项必要性";
  essay.note = "注意把政治、经济、精神文明三个角度分别写清楚。";
  const item = BANK.find((q) => q.id === "KX-202612-S03");
  item.note = LESSONS.get("3-02").note;
  item.memo = "按第25页区分法制整体与四项要求。";
  item.why = [
    "有法可依强调前提。",
    "本题在四项要求中选择有法必依，体现依法办事。",
    "执法必严强调执法的严格程度。",
    "违法必究强调依法追责。",
  ];
  const v = BANK.find((q) => q.id === "FX-V1-003");
  v.why = ["执法必严着眼于严格执法。", "这道变式对应原题选项有法必依。"];
  v.note = item.note;
  v.memo = item.memo;
}
// 先抽主观题。尽可能避免同一考点重复出现，题型顺序始终按阶段卷。
function textExam(num = 0) {
  const pool = TEXT_BANK.filter((q) => !num || q.ch === TEXT_CH[num - 1]);
  const seen = new Set(),
    groups = {};
  const counts = { L: 1, D: 3, J: 3, M: 10, S: 10 };
  for (const [type, n] of Object.entries(counts)) {
    const available = pool.filter((q) => q.type === TEXT_TYPES[type]),
      selected = [];
    for (let i = 0; i < n; i++) {
      const unused = available.filter((q) => !selected.includes(q));
      const fresh = unused.filter((q) => !seen.has(q.lesson));
      const options = fresh.length ? fresh : unused;
      const least = Math.min(
        ...options.map((q) => selected.filter((x) => x.ch === q.ch).length),
      );
      const [q] = random(
        options.filter(
          (q) => selected.filter((x) => x.ch === q.ch).length === least,
        ),
        1,
      );
      selected.push(q);
      seen.add(q.lesson);
    }
    groups[type] = selected;
  }
  return Object.keys(TEXT_TYPES).flatMap((t) => groups[t]);
}
