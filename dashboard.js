"use strict";

const $ = (selector) => document.querySelector(selector);

const fmt = (value) =>
  value == null || !Number.isFinite(value)
    ? "—"
    : Math.round(value).toLocaleString("ko-KR");

const percent = (value) =>
  Number.isFinite(value) ? value.toFixed(1) + "%" : "—";

const escapeText = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

// Curated Modern SaaS / Tremor Data Palette (high contrast, clean on light surface)
const colors = [
  "#2563eb", // Blue 600
  "#0d9488", // Teal 600
  "#f59e0b", // Amber 500
  "#7c3aed", // Violet 600
  "#e11d48", // Rose 600
  "#0284c7", // Sky 600
  "#16a34a", // Green 600
  "#ea580c", // Orange 600
  "#db2777", // Pink 600
  "#475569", // Slate 600
];

const icons = {
  cup: "M17 8h1a4 4 0 1 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z M6 2v3 M10 2v3 M14 2v3",
  calendar:
    "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
  download: "M12 3v12m-5-5 5 5 5-5 M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2",
  filter: "M3 6h18M7 12h10M10 18h4",
  layers: "M12 2 2 7l10 5 10-5-10-5ZM2 17l10 5 10-5M2 12l10 5 10-5",
  shop: "M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  trend: "M22 7 13.5 15.5 8.5 10.5 2 17M16 7h6v6",
  coins: "M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  chevron: "M6 9l6 6 6-6",
  swap: "M4 8h16m0 0-4-4m4 4-4 4M20 16H4m0 0 4 4m-4-4 4-4",
};

function iconSvg(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
}

function drawIcons() {
  document
    .querySelectorAll("[data-icon]:empty")
    .forEach((el) => (el.innerHTML = iconSvg(el.dataset.icon)));
}

const rows = coffeeData.map(
  ([year, name, stores, open, closed, sales, cost, area, interior]) => ({
    year,
    name,
    stores,
    open,
    closed,
    sales,
    cost,
    area,
    interior,
    net: open - closed,
  }),
);

const years = [...new Set(rows.map((row) => row.year))].sort();
const byYear = new Map(
  years.map((year) => [
    year,
    rows.filter((r) => r.year === year).sort((a, b) => b.stores - a.stores),
  ]),
);
const historyMap = new Map(rows.map((r) => [r.name, new Map()]));
rows.forEach((r) => historyMap.get(r.name).set(r.year, r));

const displayName = (name) =>
  name
    .replace(/^[^가-힣()]+\(([^()]*[가-힣][^()]*)\)$/, "$1")
    .replace(/^(.+[가-힣])\([^가-힣()]+\)$/, "$1");

const label = (name) => escapeText(displayName(name));

const fields = {
  stores: "가맹점 수",
  open: "신규 개점",
  closed: "폐점",
  net: "순증",
  sales: "평균 연매출",
  cost: "창업비용",
  area: "면적당 매출",
  interior: "인테리어 비용",
};

const lowerIsBetter = new Set(["closed", "cost", "interior"]);

const unit = (k) =>
  ["area", "interior"].includes(k)
    ? "만원/3.3㎡"
    : ["sales", "cost"].includes(k)
      ? "만원"
      : "개";

const state = {
  tab: 0,
  year: years.at(-1),
  from: years[0],
  to: years.at(-1),
  metric: "stores",
  rank: "cost",
  sortKey: "stores",
  sortDir: -1,
  brands: [],
  pair: [],
  detail: null,
  rate: 30,
  filters: {},
  filterOpen: false,
  yearsByTab: [0, 1, 2].map(() => ({
    year: years.at(-1),
    from: years[0],
    to: years.at(-1),
  })),
};

const criteria = {
  stores: [
    [1500, null],
    [1000, 1499],
    [500, 999],
    [100, 499],
    [0, 99],
  ],
  sales: [
    [40000, null],
    [30000, 40000],
    [20000, 30000],
    [0, 20000],
  ],
  cost: [
    [30000, null],
    [20000, 30000],
    [10000, 20000],
    [0, 10000],
  ],
};

function filtered(year) {
  return (byYear.get(year) || []).filter((row) =>
    Object.entries(state.filters).every(
      ([key, ranges]) =>
        row[key] != null &&
        ranges.some(
          ([lo, hi]) => row[key] >= (lo ?? 0) && row[key] <= (hi ?? Infinity),
        ),
    ),
  );
}

function reconcile() {
  const names = filtered(state.year).map((r) => r.name);
  if (state.tab === 2) {
    if (!names.includes(state.detail)) state.detail = names[0];
    return;
  }
  const keep = (list) => list.filter((n) => names.includes(n));
  if (state.tab === 1) {
    state.pair = [...new Set([...keep(state.pair), ...names])].slice(0, 2);
    return;
  }
  state.brands = keep(state.brands);
  if (!state.brands.length) state.brands = names.slice(0, 5);
}

const selectedNames = () =>
  state.tab === 0
    ? state.brands
    : state.tab === 1
      ? state.pair
      : [state.detail].filter(Boolean);

const period = () => years.filter((y) => y >= state.from && y <= state.to);
const rowAt = (name, year = state.year) => historyMap.get(name)?.get(year);
const dot = (color) =>
  `<i class="dot" style="--dot:${typeof color === "number" ? colors[color % colors.length] : color}"></i>`;

const options = (list, current, suffix = "") =>
  list
    .map(
      (v) =>
        `<option value="${v}" ${current === v ? "selected" : ""}>${fields[v] || v}${suffix}</option>`,
    )
    .join("");

const dateRange = () =>
  `<div class="date-range"><select aria-label="시작 연도" id="from">${options(years, state.from, "년")}</select><span>–</span><select aria-label="종료 연도" id="to">${options(years, state.to, "년")}</select></div>`;

const plot = (id, title, extra = "") =>
  `<canvas class="plot ${extra}" id="${id}" role="img" aria-label="${title}" tabindex="0"></canvas>`;

function statCard({ title, value, suffix, footer, icon, sparkIdx }) {
  return `<article class="panel stat">
    <div class="stat-top">
      <span class="stat-label">${title}</span>
      <span class="stat-icon" data-icon="${icon}"></span>
    </div>
    <div class="stat-body">
      <div class="stat-metric">
        <div class="stat-value">${value}${suffix ? `<small>${suffix}</small>` : ""}</div>
        <div class="stat-footer">${footer}</div>
      </div>
      ${sparkIdx != null ? `<canvas aria-hidden="true" class="spark" id="spark${sparkIdx}"></canvas>` : ""}
    </div>
  </article>`;
}

function summary() {
  const data = years
    .filter((y) => y <= state.year)
    .map((y) => {
      const items = filtered(y);
      return [
        items.length,
        ...["stores", "open", "closed"].map((k) =>
          items.reduce((sum, r) => sum + r[k], 0),
        ),
      ];
    });

  const defs = [
    { title: "집계 브랜드", icon: "cup", sparkColor: "#18181b", invert: false },
    { title: "전체 가맹점", icon: "shop", sparkColor: "#2563eb", invert: false },
    { title: "신규 개점", icon: "plus", sparkColor: "#059669", invert: false },
    { title: "폐점 수", icon: "minus", sparkColor: "#e11d48", invert: true },
  ];

  return defs
    .map((def, i) => {
      const series = data.map((d) => d[i]);
      const prev = series.at(-2);
      const curr = series.at(-1);
      const diff = prev ? (curr / prev - 1) * 100 : null;
      let footer;
      if (diff == null) {
        footer = `<span class="stat-caption">비교 연도 없음</span>`;
      } else {
        const isUp = diff > 0.05;
        const isDown = diff < -0.05;
        const cls = !isUp && !isDown
          ? "neutral"
          : def.invert
            ? isUp
              ? "down"
              : "up"
            : isUp
              ? "up"
              : "down";
        const arrow = isUp ? "↑" : isDown ? "↓" : "–";
        footer = `<span class="delta-pill ${cls}">${arrow} ${percent(Math.abs(diff))}</span><span class="stat-caption">전년 대비</span>`;
      }
      charts.push(() => spark("spark" + i, series, def.sparkColor));
      return statCard({
        title: def.title,
        value: fmt(curr),
        suffix: "개",
        footer,
        icon: def.icon,
        sparkIdx: i,
      });
    })
    .join("");
}

function overviewTable(data) {
  const cols = ["stores", "open", "closed", "net", "sales", "cost", "interior"];
  const sorted = data
    .map((r, idx) => ({ r, idx }))
    .sort((a, b) => {
      const av = a.r[state.sortKey] ?? -Infinity;
      const bv = b.r[state.sortKey] ?? -Infinity;
      return (av - bv) * state.sortDir;
    });

  return `<div class="tablewrap"><table>
    <thead>
      <tr>
        <th>브랜드</th>
        ${cols
          .map((k) => {
            const isSorted = state.sortKey === k;
            const arrow = isSorted ? (state.sortDir === -1 ? "↓" : "↑") : "↕";
            const unitLabel = unit(k) === "개" ? "" : ` (${unit(k)})`;
            return `<th><button type="button" class="sort-btn${isSorted ? " is-sorted" : ""}" data-sort="${k}">${fields[k]}${unitLabel}<span class="sort-arrow">${arrow}</span></button></th>`;
          })
          .join("")}
      </tr>
    </thead>
    <tbody>
      ${sorted
        .map(({ r, idx }) => {
          const netCls = r.net > 0 ? "up" : r.net < 0 ? "down" : "neutral";
          return `<tr>
            <td><button type="button" class="brand-link" data-open="${idx}">${dot(idx)}<span>${label(r.name)}</span><span class="ext">↗</span></button></td>
            <td class="num-strong">${fmt(r.stores)}</td>
            <td>${fmt(r.open)}</td>
            <td>${fmt(r.closed)}</td>
            <td><span class="net-pill ${netCls}">${r.net > 0 ? "+" : ""}${fmt(r.net)}</span></td>
            <td>${fmt(r.sales)}</td>
            <td>${fmt(r.cost)}</td>
            <td>${fmt(r.interior)}</td>
          </tr>`;
        })
        .join("")}
    </tbody>
  </table></div>`;
}

function overview() {
  const data = state.brands.map((name) => rowAt(name));
  const k = state.rank;
  const max = Math.max(1, ...data.map((r) => r[k] ?? 0));
  const ranking = data
    .map((r, i) => ({ i, ...r }))
    .sort((a, b) => (b[k] ?? -1) - (a[k] ?? -1));

  const series = state.brands.map((name, i) => ({
    name: displayName(name),
    color: colors[i % colors.length],
    values: period().map((y) => rowAt(name, y)?.[state.metric]),
  }));

  charts.push(
    () => timeChart("timeline", series, unit(state.metric)),
    () => scatter(data),
  );

  return `
    <div class="stats">${summary()}</div>
    <div class="grid">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>브랜드별 연도 추이</h2>
            <p class="panel-sub">${state.from}–${state.to}년 · ${fields[state.metric]} (${unit(state.metric)})</p>
          </div>
          <div class="seg" role="tablist" aria-label="추이 지표">
            ${["stores", "sales", "cost"]
              .map(
                (key) =>
                  `<button type="button" data-metric="${key}" class="${key === state.metric ? "active" : ""}">${fields[key]}</button>`,
              )
              .join("")}
          </div>
        </div>
        <div class="legend">
          ${state.brands
            .map(
              (name, i) =>
                `<button type="button" data-open="${i}" title="${label(name)} 상세 분석으로 이동">${dot(i)}${label(name)}</button>`,
            )
            .join("")}
        </div>
        ${plot("timeline", "선택 브랜드의 연도별 " + fields[state.metric], "line")}
        <div class="chartfoot">
          ${dateRange()}
          <button type="button" class="text-btn" id="brands">＋ 브랜드 편집 (${data.length}/10)</button>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>${fields[k]} 순위</h2>
            <p class="panel-sub">${state.year}년 선택 브랜드 · ${unit(k)}</p>
          </div>
          <select class="compact" aria-label="순위 지표" id="rank">
            ${options(["cost", "sales", "stores", "interior"], k)}
          </select>
        </div>
        <div class="rank-list">
          ${ranking
            .map(
              (r, rankIdx) =>
                `<button type="button" class="rank" data-open="${r.i}" aria-label="${label(r.name)} ${fmt(r[k])} ${unit(k)}">
                  <div class="rank-top">
                    <span class="rank-brand">
                      <span class="rank-num">${String(rankIdx + 1).padStart(2, "0")}</span>
                      ${dot(r.i)}
                      <span class="rank-label">${label(r.name)}</span>
                    </span>
                    <span class="rank-val">${fmt(r[k])}<em>${unit(k)}</em></span>
                  </div>
                  <div class="track"><div style="--dot:${colors[r.i % colors.length]};width:${Math.max(2, (100 * (r[k] ?? 0)) / max)}%"></div></div>
                </button>`,
            )
            .join("")}
        </div>
      </section>
    </div>

    <section class="panel block">
      <div class="panel-head">
        <div>
          <h2>브랜드별 주요 지표</h2>
          <p class="panel-sub">${state.year}년 공시 기준 · 컬럼 헤더를 눌러 정렬하거나 브랜드를 클릭해 상세 분석으로 이동하세요</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="compare">상위 2개 브랜드 비교 →</button>
      </div>
      ${overviewTable(data)}
    </section>

    <section class="panel block">
      <div class="panel-head">
        <div>
          <h2>개점과 폐점 분포</h2>
          <p class="panel-sub">원 크기는 가맹점 수에 비례합니다. 점선(개점 = 폐점) 아래쪽은 순증, 위쪽은 순감 구간입니다.</p>
        </div>
      </div>
      ${plot("scatter", "개점과 폐점 분포", "scatter-plot")}
      <div class="legend" style="margin:12px 0 0">
        ${data.map((r, i) => `<span>${dot(i)}${label(r.name)}</span>`).join("")}
      </div>
    </section>
  `;
}

const brandPickerBtn = (n, i) =>
  `<button type="button" class="brand-picker-btn" data-pick="${i}">
    <span class="brand-picker-label">${dot(i)}<span>${label(n)}</span></span>
    <span class="brand-picker-chevron" data-icon="chevron"></span>
  </button>`;

function compare() {
  const pair = state.pair.map((n) => rowAt(n));
  if (pair.length < 2) return empty("비교할 브랜드가 두 개 이상 필요합니다.");

  const metrics = ["stores", "open", "closed", "sales", "area", "cost"];
  const top = byYear.get(state.year).slice(0, 10);
  const max = metrics.map((k) => Math.max(1, ...top.map((r) => r[k] ?? 0)));
  const scores = pair.map((r) => metrics.map((k, i) => (r[k] ?? 0) / max[i]));

  charts.push(() => radar(metrics, scores));

  const tableMetrics = [...metrics, "interior", "net"];

  return `
    <div class="compare-bar">
      ${brandPickerBtn(state.pair[0], 0)}
      <button type="button" class="swap-btn" id="swapPair" aria-label="두 브랜드 위치 바꾸기" title="브랜드 위치 바꾸기">
        <span data-icon="swap"></span>
      </button>
      ${brandPickerBtn(state.pair[1], 1)}
    </div>

    <div class="two">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>지표별 상대 규모</h2>
            <p class="panel-sub">상위 10개 브랜드 최댓값 = 100 기준 정규화</p>
          </div>
        </div>
        <div class="legend">
          ${pair.map((r, i) => `<span>${dot(i)}${label(r.name)}</span>`).join("")}
        </div>
        ${plot("radar", "두 브랜드의 여섯 지표 비교", "radar-plot")}
        <p class="note">점선은 100 기준선이며 미공시 지표는 중심(0)에 표시됩니다. <strong>폐점·창업비용</strong>은 낮을수록(중심에 가까울수록) 유리한 비용/리스크 지표입니다.</p>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>${state.year}년 지표 상세 비교</h2>
            <p class="panel-sub">항목별 우위 수치를 굵게 표시합니다</p>
          </div>
        </div>
        <div class="tablewrap compare">
          <table>
            <thead>
              <tr>
                <th>지표</th>
                ${pair.map((r, i) => `<th>${dot(i)} ${label(r.name)}</th>`).join("")}
                <th>격차 (A−B)</th>
              </tr>
            </thead>
            <tbody>
              ${tableMetrics
                .map((k) => {
                  const a = pair[0][k];
                  const b = pair[1][k];
                  const valid = Number.isFinite(a) && Number.isFinite(b);
                  const lowBetter = lowerIsBetter.has(k);
                  const aWin = valid && (lowBetter ? a < b : a > b);
                  const bWin = valid && (lowBetter ? b < a : b > a);
                  const diff = valid ? a - b : null;
                  const diffText =
                    diff == null
                      ? "—"
                      : `${diff > 0 ? "+" : ""}${fmt(diff)}`;
                  return `<tr>
                    <td>${fields[k]} <small style="color:var(--muted)">(${unit(k)})</small></td>
                    <td class="${aWin ? "compare-win" : ""}">${fmt(a)}</td>
                    <td class="${bWin ? "compare-win" : ""}">${fmt(b)}</td>
                    <td class="compare-diff">${diffText}</td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function detail() {
  const name = state.detail;
  const records = period().map((y) => rowAt(name, y));
  const present = records.filter(Boolean);
  const first = present[0];
  const last = present.at(-1);

  const controls = `<div class="detail-controls">
    <div class="detail-left">
      ${brandPickerBtn(name, 0)}
      ${dateRange()}
    </div>
    <label class="rate-control">
      <span>순이익률 가정</span>
      <input id="rate" type="range" min="10" max="50" step="5" value="${state.rate}" />
      <span class="rate-badge" id="rateLabel">${state.rate}%</span>
    </label>
  </div>`;

  if (!last) {
    return (
      controls +
      '<div class="panel empty"><p>선택 기간에 이 브랜드의 공시 기록이 없습니다. 기간을 변경해 주세요.</p></div>'
    );
  }

  const growth =
    first.stores > 0 && first !== last
      ? (last.stores / first.stores - 1) * 100
      : NaN;
  const profit = last.sales == null ? null : (last.sales * state.rate) / 100;
  const payback =
    profit > 0 && last.cost != null ? (last.cost / profit).toFixed(1) : "—";

  const growthPill = Number.isFinite(growth)
    ? `<span class="delta-pill ${growth > 0 ? "up" : growth < 0 ? "down" : "neutral"}">${growth > 0 ? "↑" : growth < 0 ? "↓" : "–"} ${percent(Math.abs(growth))}</span>`
    : `<span class="stat-caption">단일 연도</span>`;

  const cards = [
    {
      title: "가맹점 수",
      value: fmt(last.stores),
      suffix: "개",
      footer: `<span class="stat-caption">${last.year}년 공시 기준</span>`,
      icon: "shop",
    },
    {
      title: "기간 내 가맹점 증감률",
      value: Number.isFinite(growth)
        ? (growth > 0 ? "+" : "") + growth.toFixed(1)
        : "—",
      suffix: Number.isFinite(growth) ? "%" : "",
      footer: `${growthPill}<span class="stat-caption">${first.year}–${last.year}년</span>`,
      icon: "trend",
    },
    {
      title: "예상 연 순이익",
      value: fmt(profit),
      suffix: "만원",
      footer: `<span class="stat-caption">${last.year}년 · 순이익률 ${state.rate}% 가정</span>`,
      icon: "coins",
    },
    {
      title: "예상 투자 회수기간",
      value: payback,
      suffix: payback === "—" ? "" : "년",
      footer: `<span class="stat-caption">창업비용 ÷ 예상 연 순이익</span>`,
      icon: "calendar",
    },
  ];

  function historyChart(id, title, sub, keys, opts = {}) {
    const palette = opts.palette || colors;
    const series = keys.map((k, i) => ({
      name: fields[k],
      color: palette[i % palette.length],
      values: records.map((r) => r?.[k]),
    }));
    charts.push(() =>
      timeChart(id, series, unit(keys[0]), Boolean(opts.bar), Boolean(opts.area)),
    );
    return `<section class="panel block">
      <div class="panel-head">
        <div>
          <h2>${title}</h2>
          <p class="panel-sub">${sub}</p>
        </div>
      </div>
      <div class="legend">${keys.map((k, i) => `<span>${dot(palette[i % palette.length])}${fields[k]}</span>`).join("")}</div>
      ${plot(id, title)}
    </section>`;
  }

  return (
    controls +
    `<div class="stats">${cards.map((c) => statCard(c)).join("")}</div>
    ${historyChart(
      "counts",
      `${label(name)} 가맹점 추이`,
      `${state.from}–${state.to}년 연도별 가맹점 수 (개)`,
      ["stores"],
      { area: true, palette: ["#2563eb"] },
    )}
    <div class="two">
      ${historyChart(
        "financial",
        "연매출과 창업비용",
        "가맹점 평균 연매출 대비 초기 창업비용 추이 (만원)",
        ["sales", "cost"],
        { palette: ["#2563eb", "#7c3aed"] },
      )}
      ${historyChart(
        "changes",
        "신규 개점과 폐점",
        "상단(+) 신규 개점 · 하단(−) 폐점 추이 (개)",
        ["open", "closed"],
        { bar: true, palette: ["#059669", "#e11d48"] },
      )}
    </div>`
  );
}

/* ==========================================================================
   Canvas Chart Rendering Engine (HiDPI, Interactive Crosshair & Rich Tooltip)
   ========================================================================== */
function surface(id) {
  const el = $("#" + id);
  if (!el) return null;
  const w = el.clientWidth;
  const h = el.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  el.width = Math.round(w * ratio);
  el.height = Math.round(h * ratio);
  const ctx = el.getContext("2d");
  ctx.scale(ratio, ratio);
  ctx.font = '11.5px "Pretendard Variable", Pretendard, -apple-system, sans-serif';
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  function path(points, color, width = 1, fill = null) {
    if (!points.length) return;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (color && color !== "transparent") {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function text(value, x, y, align = "center", color = "#71717a", font = null) {
    if (font) ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
    if (font) {
      ctx.font =
        '11.5px "Pretendard Variable", Pretendard, -apple-system, sans-serif';
    }
  }

  function circle(x, y, r, fill, stroke = "#ffffff", strokeW = 1.5) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke && strokeW > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = strokeW;
      ctx.stroke();
    }
  }

  return { el, w, h, ctx, path, text, circle };
}

function spark(id, series, color) {
  const s = surface(id);
  if (!s || !s.w || series.length < 2) return;
  const { w, h, ctx, path } = s;
  const min = Math.min(...series);
  const range = Math.max(...series) - min || 1;
  const pts = series.map((v, i) => [
    (i * (w - 4)) / (series.length - 1) + 2,
    h - 4 - ((v - min) * (h - 10)) / range,
  ]);
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, color + "28");
  gradient.addColorStop(1, color + "00");
  path([...pts, [w - 2, h], [2, h]], "transparent", 1, gradient);
  path(pts, color, 1.8);
}

const tip = $("#tip");

function renderTipHtml(title, items) {
  return `<div class="tip-title">${escapeText(title)}</div>${items
    .map(
      (item) =>
        `<div class="tip-row"><span class="tip-name">${item.color ? dot(item.color) : ""}${escapeText(item.name)}</span><span class="tip-val">${escapeText(item.value)}</span></div>`,
    )
    .join("")}`;
}

function bindHover(el, points, onHighlight) {
  let activeIdx = -1;
  let keyIdx = 0;

  function show(idx) {
    const point = points[idx];
    if (!point) return;
    if (onHighlight && activeIdx !== idx) {
      activeIdx = idx;
      onHighlight(idx);
    }
    tip.innerHTML = point.html;
    tip.hidden = false;
    const box = el.getBoundingClientRect();
    const left = Math.max(
      8,
      Math.min(innerWidth - tip.offsetWidth - 10, box.left + point.x + 14),
    );
    const top = Math.max(
      8,
      Math.min(
        innerHeight - tip.offsetHeight - 10,
        box.top + point.y - tip.offsetHeight / 2,
      ),
    );
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  }

  function hide() {
    tip.hidden = true;
    if (onHighlight && activeIdx !== -1) {
      activeIdx = -1;
      onHighlight(-1);
    }
  }

  el.onpointermove = (e) => {
    if (!points.length) return;
    let bestIdx = 0;
    let bestDist = Infinity;
    points.forEach((p, i) => {
      const d = p.axisOnly
        ? Math.abs(p.x - e.offsetX)
        : Math.hypot(p.x - e.offsetX, p.y - e.offsetY);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    show(bestIdx);
  };
  el.onpointerleave = el.onblur = hide;
  el.onfocus = () => points.length && show(keyIdx);
  el.onkeydown = (e) => {
    if (e.key === "Escape") hide();
    if (["ArrowRight", "ArrowLeft"].includes(e.key) && points.length) {
      e.preventDefault();
      keyIdx =
        (keyIdx + (e.key === "ArrowRight" ? 1 : -1) + points.length) %
        points.length;
      show(keyIdx);
    }
  };
}

function niceStep(value) {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  return (
    [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => x * power >= value) * power
  );
}

function drawRoundedBar(ctx, x, y0, w, y1, r) {
  const top = Math.min(y0, y1);
  const h = Math.abs(y1 - y0);
  if (h < 1) return;
  const rad = Math.min(r, w / 2, h);
  ctx.beginPath();
  if (y1 <= y0) {
    // Upward bar
    ctx.moveTo(x, y0);
    ctx.lineTo(x, top + rad);
    ctx.quadraticCurveTo(x, top, x + rad, top);
    ctx.lineTo(x + w - rad, top);
    ctx.quadraticCurveTo(x + w, top, x + w, top + rad);
    ctx.lineTo(x + w, y0);
  } else {
    // Downward bar
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1 - rad);
    ctx.quadraticCurveTo(x, y1, x + rad, y1);
    ctx.lineTo(x + w - rad, y1);
    ctx.quadraticCurveTo(x + w, y1, x + w, y1 - rad);
    ctx.lineTo(x + w, y0);
  }
  ctx.closePath();
  ctx.fill();
}

function timeChart(id, series, suffix, bars = false, area = false) {
  const dates = period();
  const values = series.flatMap((s) => s.values).filter(Number.isFinite);

  function renderFrame(hoverIdx = -1) {
    const s = surface(id);
    if (!s) return null;
    const { el, w, h, ctx, path, text, circle } = s;
    if (!values.length) {
      text("선택 기간에 데이터가 없습니다.", w / 2, h / 2);
      return { el, points: [] };
    }

    const left = suffix === "개" ? 48 : 60;
    const right = w - 16;
    const topPad = 24;
    const base = h - 30;
    const step = Math.max(1, Math.ceil(niceStep(Math.max(1, ...values) / 4)));
    const high = step * 4;
    const low = bars
      ? -step *
        Math.ceil(
          Math.max(0, ...(series[1]?.values.filter(Number.isFinite) || [0])) /
            step,
        )
      : 0;

    const x = (i) =>
      dates.length === 1
        ? (left + right) / 2
        : left +
          (right - left) *
            (bars ? (i + 0.5) / dates.length : i / (dates.length - 1));
    const y = (v) => base - ((v - low) * (base - topPad)) / (high - low);

    text(suffix, left - 8, 12, "right", "#a1a1aa");

    // Horizontal grid lines
    for (let i = 0; i <= Math.round((high - low) / step); i++) {
      const v = low + i * step;
      const py = y(v);
      text(fmt(v), left - 10, py + 4, "right", "#71717a");
      ctx.save();
      if (v !== 0) ctx.setLineDash([3, 3]);
      path(
        [
          [left, py],
          [right, py],
        ],
        v === 0 ? "#d4d4d8" : "#ededf0",
        1,
      );
      ctx.restore();
    }

    // X-axis labels
    dates.forEach((date, i) => {
      const isHovered = i === hoverIdx;
      text(
        w < 435 && dates.length > 5 ? "’" + String(date).slice(-2) : date,
        x(i),
        h - 8,
        "center",
        isHovered ? "#09090b" : "#71717a",
        isHovered
          ? '600 11.5px "Pretendard Variable", Pretendard, sans-serif'
          : null,
      );
    });

    // Hover crosshair guide
    if (hoverIdx >= 0 && hoverIdx < dates.length) {
      const hx = x(hoverIdx);
      ctx.save();
      if (bars) {
        const bw = Math.min(48, ((right - left) / dates.length) * 0.72);
        ctx.fillStyle = "rgba(9, 9, 11, 0.035)";
        ctx.fillRect(hx - bw / 2, topPad - 4, bw, base - topPad + 8);
      } else {
        ctx.setLineDash([3, 3]);
        path(
          [
            [hx, topPad - 4],
            [hx, base],
          ],
          "#a1a1aa",
          1,
        );
      }
      ctx.restore();
    }

    // Plot series
    series.forEach((ser, n) => {
      let pts = [];
      function flush() {
        if (!pts.length) return;
        if (area && pts.length > 1) {
          const grad = ctx.createLinearGradient(0, topPad, 0, base);
          grad.addColorStop(0, ser.color + "26");
          grad.addColorStop(1, ser.color + "02");
          path(
            [...pts, [pts.at(-1)[0], base], [pts[0][0], base]],
            "transparent",
            0,
            grad,
          );
        }
        path(pts, ser.color, 2.2);
        pts.forEach(([px, py, idx]) => {
          const isHov = idx === hoverIdx;
          circle(
            px,
            py,
            isHov ? 5.2 : 3.2,
            ser.color,
            "#ffffff",
            isHov ? 2 : 1.5,
          );
        });
        pts = [];
      }

      ser.values.forEach((v, i) => {
        if (!Number.isFinite(v)) {
          flush();
          return;
        }
        if (bars) {
          ctx.fillStyle =
            hoverIdx === -1 || hoverIdx === i ? ser.color : ser.color + "66";
          const bw = Math.min(34, ((right - left) / dates.length) * 0.52);
          drawRoundedBar(ctx, x(i) - bw / 2, y(0), bw, y(n ? -v : v), 4);
        } else {
          pts.push([x(i), y(v), i]);
        }
      });
      flush();
    });

    const points = dates.map((date, i) => ({
      x: x(i),
      y: h * 0.42,
      axisOnly: true,
      html: renderTipHtml(
        `${date}년 (${suffix})`,
        series.map((ser) => ({
          color: ser.color,
          name: ser.name,
          value: fmt(ser.values[i]),
        })),
      ),
    }));
    return { el, points };
  }

  const initial = renderFrame(-1);
  if (initial && initial.points.length) {
    bindHover(initial.el, initial.points, (idx) => renderFrame(idx));
  }
}

function scatter(data) {
  function renderFrame(hoverIdx = -1) {
    const s = surface("scatter");
    if (!s) return null;
    const { w, h, ctx, el, path, text, circle } = s;

    const maxOpen = Math.max(10, ...data.map((r) => r.open ?? 0));
    const maxClosed = Math.max(10, ...data.map((r) => r.closed ?? 0));
    const xStep = niceStep((maxOpen * 1.15) / 5);
    const yStep = niceStep((maxClosed * 1.2) / 4);
    const xHigh = xStep * 5;
    const yHigh = yStep * 4;

    const left = 52;
    const right = w - 28;
    const top = 28;
    const bottom = h - 48;
    const x = (v) => left + ((right - left) * v) / xHigh;
    const y = (v) => bottom - ((bottom - top) * v) / yHigh;

    // Subtle Y grid
    for (let i = 0; i <= 4; i++) {
      const v = yStep * i;
      const py = y(v);
      text(fmt(v), left - 10, py + 4, "right", "#71717a");
      ctx.save();
      if (i > 0) ctx.setLineDash([3, 3]);
      path(
        [
          [left, py],
          [right, py],
        ],
        i === 0 ? "#d4d4d8" : "#ededf0",
        1,
      );
      ctx.restore();
    }

    // Subtle X ticks
    for (let i = 0; i <= 5; i++) {
      const v = xStep * i;
      const px = x(v);
      text(fmt(v), px, bottom + 24, "center", "#71717a");
      if (i > 0) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        path(
          [
            [px, top],
            [px, bottom],
          ],
          "#f4f4f5",
          1,
        );
        ctx.restore();
      }
    }

    text("폐점 (개)", left, 14, "left", "#71717a");
    text("신규 개점 (개)", right, h - 6, "right", "#71717a");

    // y = x reference line clipped cleanly to chart domain
    const diagMax = Math.min(xHigh, yHigh);
    ctx.save();
    ctx.setLineDash([5, 4]);
    path(
      [
        [x(0), y(0)],
        [x(diagMax), y(diagMax)],
      ],
      "#a1a1aa",
      1.2,
    );
    ctx.restore();

    // Quadrant hint labels
    text("개점 = 폐점 기준선", x(diagMax) - 6, y(diagMax) - 6, "right", "#a1a1aa");
    text("순증 우세 구간 ↘", right - 4, bottom - 10, "right", "#059669");

    const maxStores = Math.max(...data.map((r) => r.stores), 1);
    const placedLabels = [];

    const points = data.map((r, i) => {
      const px = x(r.open);
      const py = y(r.closed);
      const radius = 6 + Math.sqrt(r.stores / maxStores) * 15;
      const col = colors[i % colors.length];
      const isHovered = hoverIdx === i;
      const isDimmed = hoverIdx !== -1 && !isHovered;

      ctx.save();
      ctx.globalAlpha = isDimmed ? 0.25 : 1;
      circle(
        px,
        py,
        isHovered ? radius + 2 : radius,
        col + (isHovered ? "45" : "30"),
        col,
        isHovered ? 2.5 : 1.8,
      );

      // Direct brand label with halo and simple overlap check
      const nameStr = displayName(r.name);
      let ly = py - radius - 7;
      if (ly < top + 10) ly = py + radius + 13;
      const collision = placedLabels.some(
        (p) => Math.abs(p.x - px) < 76 && Math.abs(p.y - ly) < 15,
      );
      if (collision) ly = py + radius + 14;
      placedLabels.push({ x: px, y: ly });

      const clampedX = Math.max(left + 32, Math.min(right - 32, px));
      ctx.font = isHovered
        ? '600 12px "Pretendard Variable", Pretendard, sans-serif'
        : '500 11.5px "Pretendard Variable", Pretendard, sans-serif';
      ctx.textAlign = "center";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#ffffff";
      ctx.strokeText(nameStr, clampedX, ly);
      ctx.fillStyle = isHovered ? "#09090b" : "#3f3f46";
      ctx.fillText(nameStr, clampedX, ly);
      ctx.restore();

      return {
        x: px,
        y: py,
        html: renderTipHtml(nameStr, [
          { color: col, name: "가맹점 수", value: fmt(r.stores) + "개" },
          { name: "신규 개점", value: fmt(r.open) + "개" },
          { name: "폐점", value: fmt(r.closed) + "개" },
          {
            name: "순증",
            value: (r.net > 0 ? "+" : "") + fmt(r.net) + "개",
          },
        ]),
      };
    });

    return { el, points };
  }

  const initial = renderFrame(-1);
  if (initial && initial.points.length) {
    bindHover(initial.el, initial.points, (idx) => renderFrame(idx));
  }
}

function radar(keys, scores) {
  function renderFrame(hoverIdx = -1) {
    const s = surface("radar");
    if (!s) return null;
    const { w, h, path, ctx, text, circle, el } = s;
    const radius = Math.min(w / 2 - 74, h / 2 - 36);
    const scale = Math.max(1, ...scores.flat());
    const point = (i, v) => [
      w / 2 + Math.sin((i * Math.PI) / 3) * radius * v,
      h / 2 - Math.cos((i * Math.PI) / 3) * radius * v,
    ];

    for (const r of [0.25, 0.5, 0.75, 1]) {
      path(
        keys.map((k, i) => point(i, r)),
        "#e4e4e7",
        1,
        r === 1 ? "#fafafa" : null,
      );
    }

    ctx.save();
    ctx.setLineDash([3, 3]);
    path(
      keys.map((k, i) => point(i, 1 / scale)),
      "#a1a1aa",
      1,
    );
    ctx.restore();

    keys.forEach((k, i) => {
      path([point(i, 0), point(i, 1)], "#e4e4e7", 1);
      const [px, py] = point(i, 1);
      const lbl = lowerIsBetter.has(k) ? `${fields[k]} ↓` : fields[k];
      const align = i % 3 === 0 ? "center" : i < 3 ? "left" : "right";
      const dx = i % 3 === 0 ? 0 : i < 3 ? 10 : -10;
      const dy = i === 0 ? -12 : i === 3 ? 18 : 4;
      text(lbl, px + dx, py + dy, align, "#52525b");
    });

    const points = [];
    scores.forEach((list, n) => {
      const coords = list.map((v, i) => point(i, v / scale));
      const col = colors[n];
      path(coords, col, 2.2, col + "22");
      coords.forEach(([px, py], i) => {
        const idx = points.length;
        const isHov = idx === hoverIdx;
        circle(px, py, isHov ? 5.5 : 3.8, col, "#ffffff", 1.5);
        const r = rowAt(state.pair[n]);
        points.push({
          x: px,
          y: py,
          html: renderTipHtml(displayName(r.name), [
            {
              color: col,
              name: fields[keys[i]],
              value: `${fmt(r[keys[i]])} ${unit(keys[i])}`,
            },
            {
              name: "상위 10 대비 지수",
              value: `${Math.round(list[i] * 100)} / 100`,
            },
          ]),
        });
      });
    });
    return { el, points };
  }

  const initial = renderFrame(-1);
  if (initial && initial.points.length) {
    bindHover(initial.el, initial.points, (idx) => renderFrame(idx));
  }
}

/* ==========================================================================
   Filter Controls & Active Chip Summary
   ========================================================================== */
const modal = $("#modal");
const body = $("#body");
const apply = $("#apply");
const reset = $("#reset");
const rangesPanel = $("#ranges");
const filterPanel = $("#filterPanel");

$(".close").onclick = () => modal.close();

function modalTitle(title) {
  $("#modalTitle").textContent = title;
  apply.style.display = reset.style.display = "";
  apply.disabled = false;
  apply.textContent = "적용하기";
  reset.textContent = "초기화";
}

function formatRangeText([lo, hi], suffix) {
  if (hi == null) return `${fmt(lo)}${suffix} 이상`;
  if (lo === 0 || lo == null) return `${fmt(hi)}${suffix} 이하`;
  return `${fmt(lo)}~${fmt(hi)}${suffix}`;
}

function buildFilters() {
  rangesPanel.innerHTML = Object.entries(criteria)
    .map(([key, items]) => {
      const presets = items
        .map(([lo, hi], i) => {
          const text =
            hi == null
              ? fmt(lo) + " 이상"
              : lo === 0
                ? fmt(hi) + " 이하"
                : fmt(lo) + "~" + fmt(hi);
          const active = key === "stores" && lo >= 100;
          return `<button type="button" class="preset${active ? " on" : ""}" aria-pressed="${active}" data-index="${i}">${text}</button>`;
        })
        .join("");

      return `<section id="${key}">
        <div class="range-head">
          <h3>${fields[key]} <small>(${unit(key)})</small></h3>
          <button type="button" class="all">전체</button>
        </div>
        <div class="presets">${presets}</div>
        <div class="bounds">
          <input type="number" min="0" step="any" aria-label="${fields[key]} 최소" placeholder="최소" />
          <span>~</span>
          <input type="number" min="0" step="any" aria-label="${fields[key]} 최대" placeholder="최대" />
        </div>
      </section>`;
    })
    .join("");
}

function clearGroup(el) {
  el.querySelectorAll(".preset").forEach((b) => {
    b.classList.remove("on");
    b.setAttribute("aria-pressed", "false");
  });
  el.querySelectorAll("input").forEach((input) => (input.value = ""));
}

function updateFilters() {
  const filters = {};
  const error = $("#rangeError");
  error.hidden = true;

  for (const [key, items] of Object.entries(criteria)) {
    const el = $("#" + key);
    const ranges = [...el.querySelectorAll(".on")].map(
      (b) => items[b.dataset.index],
    );
    const inputs = [...el.querySelectorAll("input")];
    const [min, max] = inputs.map((input) =>
      input.value === "" ? null : input.valueAsNumber,
    );
    if (
      inputs.some((input) => !input.validity.valid) ||
      (min != null && max != null && min > max)
    ) {
      error.textContent =
        fields[key] +
        " 범위를 확인하세요. 0 이상이고 최소값이 최대값 이하여야 합니다.";
      error.hidden = false;
      return;
    }
    if (min != null || max != null) ranges.push([min, max]);
    if (ranges.length) filters[key] = ranges;
    el.querySelector(".all").setAttribute("aria-pressed", !ranges.length);
  }

  state.filters = filters;
  reconcile();
  render();
}

function summarizeFilterKey(key, ranges) {
  // Recognize default "100 이상" union nicely
  if (
    key === "stores" &&
    ranges.length === 4 &&
    ranges.every(([lo]) => lo >= 100)
  ) {
    return "가맹점 수: 100개 이상";
  }
  const suffix = unit(key) === "개" ? "개" : "만원";
  if (ranges.length === 1) {
    return `${fields[key]}: ${formatRangeText(ranges[0], suffix)}`;
  }
  return `${fields[key]}: ${ranges.length}개 구간`;
}

function renderActiveChips() {
  const entries = Object.entries(state.filters);
  const bar = $("#activeBar");
  const container = $("#activeChips");
  const badge = $("#filterCount");

  badge.hidden = entries.length === 0;
  badge.textContent = String(entries.length);

  bar.hidden = entries.length === 0;
  if (!entries.length) return;

  container.innerHTML = entries
    .map(
      ([key, ranges]) =>
        `<span class="active-chip"><span>${escapeText(summarizeFilterKey(key, ranges))}</span><button type="button" data-clear-key="${key}" aria-label="${fields[key]} 조건 해제">×</button></span>`,
    )
    .join("");
}

function setFilterOpen(open) {
  state.filterOpen = open;
  filterPanel.hidden = !open;
  $("#filters").setAttribute("aria-expanded", String(open));
  $("#filters").classList.toggle("is-active", open);
}

rangesPanel.onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  if (button.matches(".all")) clearGroup(button.closest("section"));
  else button.setAttribute("aria-pressed", button.classList.toggle("on"));
  updateFilters();
};

rangesPanel.oninput = (e) => {
  const group = e.target.closest("section");
  if (e.target.value !== "") {
    group.querySelectorAll(".on").forEach((b) => {
      b.classList.remove("on");
      b.setAttribute("aria-pressed", "false");
    });
  }
  updateFilters();
};

$("#activeChips").onclick = (e) => {
  const btn = e.target.closest("[data-clear-key]");
  if (!btn) return;
  const section = $("#" + btn.dataset.clearKey);
  if (section) {
    clearGroup(section);
    updateFilters();
  }
};

$("#clearRanges").onclick = $("#quickResetFilters").onclick = () => {
  rangesPanel.querySelectorAll("section").forEach(clearGroup);
  updateFilters();
};

$("#filters").onclick = () => setFilterOpen(!state.filterOpen);
$("#closeFilterPanel").onclick = () => setFilterOpen(false);

function updateFilterSummary() {
  const totalCount = (byYear.get(state.year) || []).length;
  const matches = filtered(state.year).length;
  const isFiltered = Object.keys(state.filters).length > 0;

  $("#matches").textContent =
    `${state.year}년 기준 ${fmt(matches)} / ${fmt(totalCount)}개 브랜드`;

  const subtitleText = [
    `${state.year}년 공시 기준 · ${fmt(matches)}개 브랜드 집계${isFiltered ? ` (전체 ${fmt(totalCount)}개 중 필터 적용)` : " (전체 시장)"}`,
    `${state.year}년 기준 두 브랜드의 규모·매출·창업비용 비교`,
    `${state.detail ? displayName(state.detail) : "브랜드"} 연도별 성장 추이 및 투자 회수 시뮬레이션`,
  ][state.tab];
  $("#subtitle").textContent = subtitleText;

  $("#selection").hidden = state.tab !== 0;
  $("#pickListTop").hidden = state.tab !== 0;
  $("#pickListTopLabel").textContent = `브랜드 선택 (${state.brands.length}/10)`;
  $("#pickList").textContent = `브랜드 선택 (${state.brands.length}/10)`;
  $("#pickList").disabled =
    $("#pickListTop").disabled =
    $("#topTen").disabled =
      !matches;
  $("#clearBrands").disabled = !state.brands.length;

  renderActiveChips();
}

$("#pickList").onclick = $("#pickListTop").onclick = () => pickBrands();
$("#topTen").onclick = () => {
  state.brands = filtered(state.year)
    .slice(0, 10)
    .map((r) => r.name);
  render();
};
$("#clearBrands").onclick = () => {
  state.brands = [];
  render();
};

/* ==========================================================================
   Brand Picker Modal (Consistent Display Names + Store Count Metadata)
   ========================================================================== */
function pickBrands(index) {
  const multiple = index == null;
  modalTitle(multiple ? "표시할 브랜드 선택" : "브랜드 검색");
  const choices = filtered(state.year);
  const chosen = new Set(state.brands);

  body.innerHTML = `<input type="search" placeholder="브랜드명 검색 (예: 메가, 이디야, 투썸)" aria-label="브랜드명 검색" />
    <div class="modal-meta">
      <span id="count"></span>
      <button type="button" id="clear" class="text-btn">선택 해제</button>
    </div>
    <div class="choices"></div>`;

  if (!multiple) {
    apply.style.display =
      reset.style.display =
      $("#clear").style.display =
        "none";
  }

  const search = body.querySelector("input");

  function count() {
    $("#count").textContent = multiple
      ? `${chosen.size} / 10개 선택 · 총 ${fmt(choices.length)}개 브랜드${chosen.size === 10 ? " (최대)" : ""}`
      : `총 ${fmt(choices.length)}개 브랜드`;
    apply.disabled = chosen.size === 0;
  }

  function show() {
    count();
    const q = search.value.toLowerCase().replaceAll(" ", "");
    const items = choices.filter((r) => {
      const clean = displayName(r.name).toLowerCase().replaceAll(" ", "");
      const raw = r.name.toLowerCase().replaceAll(" ", "");
      return clean.includes(q) || raw.includes(q);
    });
    const list = $(".choices");
    list.innerHTML =
      items
        .map((r, i) => {
          const cleanName = label(r.name);
          const countMeta = `<span class="choice-sub">${fmt(r.stores)}개점</span>`;
          return multiple
            ? `<label><span class="choice-left"><input type="checkbox" data-i="${i}" ${chosen.has(r.name) ? "checked" : ""} /><span class="choice-name">${cleanName}</span></span>${countMeta}</label>`
            : `<button type="button" data-i="${i}"><span class="choice-name">${cleanName}</span>${countMeta}</button>`;
        })
        .join("") || '<p style="padding:20px;text-align:center;color:var(--muted)">검색 결과가 없습니다.</p>';

    list.scrollTop = 0;

    list.onchange = (e) => {
      const name = items[e.target.dataset.i].name;
      if (e.target.checked && chosen.size === 10) {
        e.target.checked = false;
        return;
      }
      if (e.target.checked) chosen.add(name);
      else chosen.delete(name);
      count();
    };

    list.onclick = (e) => {
      if (multiple) return;
      const btn = e.target.closest("button");
      if (!btn) return;
      const name = items[btn.dataset.i].name;
      if (state.tab === 2) state.detail = name;
      else if (name === state.pair[1 - index]) state.pair.reverse();
      else state.pair[index] = name;
      modal.close();
      render();
    };
  }

  search.oninput = show;
  $("#clear").onclick = () => {
    chosen.clear();
    show();
  };
  reset.onclick = () => {
    chosen.clear();
    choices.slice(0, 5).forEach((r) => chosen.add(r.name));
    search.value = "";
    show();
  };
  apply.onclick = () => {
    state.brands = [...chosen];
    modal.close();
    render();
  };
  show();
  modal.showModal();
  search.focus();
}

/* ==========================================================================
   CSV Export & Navigation
   ========================================================================== */
function exportData() {
  const lines = [
    [
      "연도",
      "브랜드",
      ...Object.entries(fields).map(([k, t]) => t + " (" + unit(k) + ")"),
    ],
  ];
  for (const y of state.tab === 1 ? [state.year] : period()) {
    for (const name of selectedNames()) {
      const row = rowAt(name, y);
      if (row) {
        lines.push([
          y,
          /^[=+@-]/.test(name) ? "'" + name : name,
          ...Object.keys(fields).map((k) => row[k]),
        ]);
      }
    }
  }
  const csv = lines
    .map((line) =>
      line
        .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "brew-index-" + state.year + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

let charts = [];

function empty(msg) {
  return `<section class="panel empty"><p>${msg}</p><button type="button" class="btn btn-primary" id="resetFilters">전체 브랜드 보기</button></section>`;
}

function navigate(tab, useCurrentYear = false) {
  const { year, from, to } = state;
  state.yearsByTab[state.tab] = { year, from, to };
  state.tab = tab;
  Object.assign(state, state.yearsByTab[tab]);
  if (useCurrentYear) {
    state.year = year;
    if (tab === 2) {
      state.to = year;
      state.from = Math.min(from, year);
    }
  }
  reconcile();
  render();
  window.scrollTo(0, 0);
}

function render() {
  tip.hidden = true;
  charts = [];
  $("#title").textContent = [
    "커피 프랜차이즈 시장 개요",
    "브랜드 비교",
    "브랜드 상세 분석",
  ][state.tab];

  document.querySelectorAll("[data-tab]").forEach((b) => {
    const isActive = Number(b.dataset.tab) === state.tab;
    b.classList.toggle("active", isActive);
    b.setAttribute("aria-pressed", String(isActive));
  });

  updateFilterSummary();
  $("#year").value = state.year;

  const hasData = selectedNames().length > 0;
  $("#content").innerHTML = hasData
    ? [overview, compare, detail][state.tab]()
    : state.tab === 0 && filtered(state.year).length
      ? '<section class="panel empty"><p>표시할 브랜드를 선택하세요.</p><button type="button" class="btn btn-primary" id="brands">브랜드 선택</button></section>'
      : empty("현재 필터 조건에 맞는 브랜드가 없습니다.");

  $("#download").disabled =
    !hasData ||
    (state.tab === 2 && !period().some((y) => rowAt(state.detail, y)));

  drawIcons();
  charts.forEach((draw) => draw());

  for (const id of ["from", "to", "rank", "rate"]) {
    const input = $("#" + id);
    if (input) {
      input.onchange = () => {
        state[id] = id === "rank" ? input.value : Number(input.value);
        if (state.from > state.to) {
          state[id === "from" ? "to" : "from"] = state[id];
        }
        if (state.tab === 2 && (id === "from" || id === "to")) {
          state.year = state.to;
          reconcile();
        }
        render();
        if (id === "rate") $("#rate").focus({ preventScroll: true });
      };
    }
  }

  if ($("#rate")) {
    $("#rate").oninput = (e) => {
      $("#rateLabel").textContent = e.target.value + "%";
    };
  }
}

$("#content").onclick = (event) => {
  const b = event.target.closest("button");
  if (!b) return;
  const { open, pick, metric, sort } = b.dataset;
  if (open != null) {
    state.detail = state.brands[Number(open)];
    navigate(2, true);
    return;
  }
  if (pick != null) {
    pickBrands(Number(pick));
    return;
  }
  if (metric) {
    state.metric = metric;
    render();
    return;
  }
  if (sort) {
    if (state.sortKey === sort) state.sortDir *= -1;
    else {
      state.sortKey = sort;
      state.sortDir = -1;
    }
    render();
    return;
  }
  if (b.id === "brands") pickBrands();
  if (b.id === "resetFilters") $("#clearRanges").click();
  if (b.id === "swapPair") {
    state.pair.reverse();
    render();
  }
  if (b.id === "compare") {
    state.pair = [...new Set([...state.brands, ...state.pair])].slice(0, 2);
    navigate(1, true);
  }
};

$("nav").onclick = (e) => {
  const btn = e.target.closest("[data-tab]");
  if (btn) navigate(Number(btn.dataset.tab));
};

$("#year").innerHTML = options([...years].reverse(), state.year, "년");
$("#year").onchange = (e) => {
  state.year = Number(e.target.value);
  if (state.tab === 2) {
    state.to = state.year;
    state.from = Math.min(state.from, state.to);
  }
  reconcile();
  render();
};

$("#download").onclick = exportData;

let resizeTimer;
window.addEventListener("resize", () => {
  tip.hidden = true;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => charts.forEach((draw) => draw()), 60);
});
window.addEventListener("scroll", () => (tip.hidden = true));

// Initialize
setFilterOpen(false);
buildFilters();
updateFilters();
