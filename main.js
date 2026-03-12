"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => CraftDatatablePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var BADGE_GREEN = /* @__PURE__ */ new Set(["active", "passing", "success", "done"]);
var BADGE_RED = /* @__PURE__ */ new Set(["revoked", "failed", "error"]);
function parseDatatableJson(code) {
  try {
    const raw = JSON.parse(code);
    if (Array.isArray(raw.columns) && Array.isArray(raw.rows)) {
      return {
        title: raw.title,
        columns: raw.columns,
        rows: raw.rows
      };
    }
    return null;
  } catch (e) {
    return null;
  }
}
function formatCell(value, type) {
  if (value === null || value === void 0) {
    const span = document.createElement("span");
    span.className = "text-null";
    span.textContent = "\u2014";
    return span;
  }
  switch (type) {
    case "currency": {
      const num = typeof value === "number" ? value : Number(value);
      if (isNaN(num)) return document.createTextNode(String(value));
      const span = document.createElement("span");
      span.className = "tabular-nums";
      span.textContent = num.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      });
      return span;
    }
    case "percent": {
      const pct = typeof value === "number" ? value : Number(value);
      if (isNaN(pct)) return document.createTextNode(String(value));
      const formatted = (pct * 100).toFixed(1) + "%";
      const positive = pct > 0;
      const span = document.createElement("span");
      const classes = ["tabular-nums"];
      if (positive) classes.push("text-success");
      if (pct < 0) classes.push("text-destructive");
      span.className = classes.join(" ");
      span.textContent = positive ? "+" + formatted : formatted;
      return span;
    }
    case "number": {
      const n = typeof value === "number" ? value : Number(value);
      if (isNaN(n)) return document.createTextNode(String(value));
      const span = document.createElement("span");
      span.className = "tabular-nums";
      span.textContent = n.toLocaleString();
      return span;
    }
    case "boolean": {
      const span = document.createElement("span");
      if (value) {
        span.className = "text-success";
        span.textContent = "Yes";
      } else {
        span.className = "text-muted";
        span.textContent = "No";
      }
      return span;
    }
    case "badge": {
      const s = String(value).toLowerCase();
      const span = document.createElement("span");
      let colorClass;
      if (BADGE_GREEN.has(s)) {
        colorClass = "badge-green";
      } else if (BADGE_RED.has(s)) {
        colorClass = "badge-red";
      } else {
        colorClass = "badge-gray";
      }
      span.className = "badge " + colorClass;
      span.textContent = String(value);
      return span;
    }
    case "date": {
      const d = new Date(value);
      const span = document.createElement("span");
      span.textContent = isNaN(d.getTime()) ? String(value) : d.toLocaleDateString();
      return span;
    }
    default:
      return document.createTextNode(String(value));
  }
}
function getAlignClass(type, explicit) {
  if (explicit) return "align-" + explicit;
  if (type === "number" || type === "currency" || type === "percent") return "align-right";
  return "align-left";
}
function createSortIcon(dir) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("fill", "currentColor");
  svg.classList.add("sort-icon", dir ? "active" : "inactive");
  if (dir === "asc") {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M8 3l4 5H4l4-5z");
    svg.appendChild(path);
  } else if (dir === "desc") {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M8 13l4-5H4l4 5z");
    svg.appendChild(path);
  } else {
    const up = document.createElementNS("http://www.w3.org/2000/svg", "path");
    up.setAttribute("d", "M8 3l3 4H5l3-4z");
    svg.appendChild(up);
    const down = document.createElementNS("http://www.w3.org/2000/svg", "path");
    down.setAttribute("d", "M8 13l3-4H5l3 4z");
    svg.appendChild(down);
  }
  return svg;
}
function renderDatatable(container, data) {
  container.empty();
  container.classList.add("craft-datatable");
  let sortKey = null;
  let sortDir = null;
  const titleBar = container.createDiv({ cls: "craft-datatable-title" });
  titleBar.textContent = data.title || "Data Table";
  const scrollWrapper = container.createDiv({ cls: "craft-datatable-scroll" });
  const table = scrollWrapper.createEl("table");
  const thead = table.createEl("thead");
  const headerRow = thead.createEl("tr");
  const tbody = table.createEl("tbody");
  const headerCells = [];
  for (const col of data.columns) {
    const th = headerRow.createEl("th", { cls: getAlignClass(col.type, col.align) });
    const content = th.createDiv({ cls: "header-content" });
    if (getAlignClass(col.type, col.align) === "align-right") {
      content.style.justifyContent = "flex-end";
    }
    content.createSpan({ text: col.label });
    const iconSpan = content.createSpan();
    iconSpan.appendChild(createSortIcon(null));
    headerCells.push({ th, key: col.key, iconContainer: iconSpan });
    th.addEventListener("click", () => {
      if (sortKey === col.key) {
        sortDir = sortDir === "asc" ? "desc" : sortDir === "desc" ? null : "asc";
        if (sortDir === null) sortKey = null;
      } else {
        sortKey = col.key;
        sortDir = "asc";
      }
      updateSortIcons();
      rebuildBody();
    });
  }
  function sortRows(rows) {
    if (!sortKey || !sortDir) return rows;
    const key = sortKey;
    const dir = sortDir;
    return [...rows].sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      if (av === bv) return 0;
      if (av === null || av === void 0) return 1;
      if (bv === null || bv === void 0) return -1;
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
      return dir === "asc" ? cmp : -cmp;
    });
  }
  function rebuildBody() {
    tbody.empty();
    const sorted = sortRows(data.rows);
    if (sorted.length === 0) {
      const tr = tbody.createEl("tr");
      const td = tr.createEl("td", { cls: "no-rows" });
      td.setAttribute("colspan", String(data.columns.length));
      td.textContent = "No rows";
      return;
    }
    for (const row of sorted) {
      const tr = tbody.createEl("tr");
      for (const col of data.columns) {
        const td = tr.createEl("td", { cls: getAlignClass(col.type, col.align) });
        td.appendChild(formatCell(row[col.key], col.type));
      }
    }
  }
  function updateSortIcons() {
    for (const cell of headerCells) {
      cell.iconContainer.empty();
      const dir = sortKey === cell.key ? sortDir : null;
      cell.iconContainer.appendChild(createSortIcon(dir));
    }
  }
  rebuildBody();
}
function renderFallback(container, code) {
  const pre = container.createEl("pre", { cls: "craft-datatable-fallback" });
  pre.createEl("code", { text: code });
}
var CraftDatatablePlugin = class extends import_obsidian.Plugin {
  async onload() {
    const processor = (source, el) => {
      const data = parseDatatableJson(source);
      if (!data) {
        renderFallback(el, source);
        return;
      }
      renderDatatable(el, data);
    };
    this.registerMarkdownCodeBlockProcessor("datatable", processor);
    this.registerMarkdownCodeBlockProcessor("spreadsheet", processor);
  }
};
