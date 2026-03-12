import { Plugin } from "obsidian";

// ── Types ────────────────────────────────────────────────────────────────

interface ColumnDef {
  key: string;
  label: string;
  type?: "text" | "number" | "currency" | "percent" | "boolean" | "date" | "badge";
  align?: "left" | "center" | "right";
}

interface DatatableData {
  title?: string;
  columns: ColumnDef[];
  rows: Record<string, unknown>[];
}

type SortDir = "asc" | "desc" | null;

// ── Badge color sets (exact match with Craft source) ─────────────────────

const BADGE_GREEN = new Set(["active", "passing", "success", "done"]);
const BADGE_RED = new Set(["revoked", "failed", "error"]);

// ── Parse ────────────────────────────────────────────────────────────────

function parseDatatableJson(code: string): DatatableData | null {
  try {
    const raw = JSON.parse(code);
    if (Array.isArray(raw.columns) && Array.isArray(raw.rows)) {
      return {
        title: raw.title,
        columns: raw.columns,
        rows: raw.rows,
      };
    }
    return null;
  } catch {
    return null;
  }
}

// ── Cell formatting (mirrors Craft MarkdownDatatableBlock.tsx) ───────────

function formatCell(value: unknown, type?: ColumnDef["type"]): HTMLElement | Text {
  if (value === null || value === undefined) {
    const span = document.createElement("span");
    span.className = "text-null";
    span.textContent = "—";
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
        maximumFractionDigits: 0,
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
      let colorClass: string;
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
      const d = new Date(value as string | number);
      const span = document.createElement("span");
      span.textContent = isNaN(d.getTime()) ? String(value) : d.toLocaleDateString();
      return span;
    }

    default:
      return document.createTextNode(String(value));
  }
}

// ── Column alignment ─────────────────────────────────────────────────────

function getAlignClass(type?: string, explicit?: string): string {
  if (explicit) return "align-" + explicit;
  if (type === "number" || type === "currency" || type === "percent") return "align-right";
  return "align-left";
}

// ── Sort icon SVG ────────────────────────────────────────────────────────

function createSortIcon(dir: SortDir): SVGSVGElement {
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

// ── Core renderer ────────────────────────────────────────────────────────

function renderDatatable(container: HTMLElement, data: DatatableData): void {
  container.empty();
  container.classList.add("craft-datatable");

  // State (per-instance closure)
  let sortKey: string | null = null;
  let sortDir: SortDir = null;

  // Title bar
  const titleBar = container.createDiv({ cls: "craft-datatable-title" });
  titleBar.textContent = data.title || "Data Table";

  // Scroll wrapper
  const scrollWrapper = container.createDiv({ cls: "craft-datatable-scroll" });

  // Table
  const table = scrollWrapper.createEl("table");
  const thead = table.createEl("thead");
  const headerRow = thead.createEl("tr");
  const tbody = table.createEl("tbody");

  // Track header cells for sort icon updates
  const headerCells: { th: HTMLElement; key: string; iconContainer: HTMLElement }[] = [];

  for (const col of data.columns) {
    const th = headerRow.createEl("th", { cls: getAlignClass(col.type, col.align) });
    const content = th.createDiv({ cls: "header-content" });

    // Right-aligned headers need flex justification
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

  function sortRows(rows: Record<string, unknown>[]): Record<string, unknown>[] {
    if (!sortKey || !sortDir) return rows;
    const key = sortKey;
    const dir = sortDir;
    return [...rows].sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv));
      return dir === "asc" ? cmp : -cmp;
    });
  }

  function rebuildBody(): void {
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

  function updateSortIcons(): void {
    for (const cell of headerCells) {
      cell.iconContainer.empty();
      const dir: SortDir = sortKey === cell.key ? sortDir : null;
      cell.iconContainer.appendChild(createSortIcon(dir));
    }
  }

  rebuildBody();
}

// ── Fallback renderer ────────────────────────────────────────────────────

function renderFallback(container: HTMLElement, code: string): void {
  const pre = container.createEl("pre", { cls: "craft-datatable-fallback" });
  pre.createEl("code", { text: code });
}

// ── Plugin ───────────────────────────────────────────────────────────────

export default class CraftDatatablePlugin extends Plugin {
  async onload() {
    const processor = (source: string, el: HTMLElement) => {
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
}
