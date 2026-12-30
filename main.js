"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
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
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => CsvCanvasPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/csv.ts
function detectDelimiter(text) {
  var _a;
  const firstLine = (_a = text.split(/\r?\n/).find((l) => l.trim() !== "")) != null ? _a : "";
  return firstLine.includes("	") ? "	" : ",";
}
function parseCsvRows(text, delimiter) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === "") {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      continue;
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  rows.push(row);
  return rows.filter((r) => r.length > 1 || r.length === 1 && r[0].trim() !== "");
}
function parseCsv(text) {
  const delimiter = detectDelimiter(text);
  const all = parseCsvRows(text, delimiter);
  if (all.length === 0) return { headers: [], rows: [], delimiter };
  const headers = all[0].map((h, i) => h.trim() === "" ? `column_${i + 1}` : h.trim());
  const width = headers.length;
  const rows = all.slice(1).map((r) => {
    const out = r.slice(0, width);
    while (out.length < width) out.push("");
    return out;
  });
  return { headers, rows, delimiter };
}
function mdCell(value) {
  return value.replace(/\|/g, "\\|").replace(/\r\n|\r|\n/g, " ");
}
function csvToMarkdown(table, maxRows) {
  const truncated = maxRows !== void 0 && table.rows.length > maxRows;
  const rows = truncated ? table.rows.slice(0, maxRows) : table.rows;
  if (table.headers.length === 0) {
    return { text: "", recordCount: 0, truncated: false };
  }
  const lines = [
    `| ${table.headers.map(mdCell).join(" | ")} |`,
    `| ${table.headers.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.map(mdCell).join(" | ")} |`)
  ];
  return { text: lines.join("\n"), recordCount: table.rows.length, truncated };
}
function csvToJson(table, maxRows) {
  const truncated = maxRows !== void 0 && table.rows.length > maxRows;
  const rows = truncated ? table.rows.slice(0, maxRows) : table.rows;
  const records = rows.map((row) => {
    const rec = {};
    table.headers.forEach((h, i) => {
      var _a;
      rec[h] = (_a = row[i]) != null ? _a : "";
    });
    return rec;
  });
  return {
    text: JSON.stringify(records, null, 2) + "\n",
    recordCount: table.rows.length,
    truncated
  };
}

// src/main.ts
var FREE_ROW_LIMIT = 200;
var PURCHASE_URL = "https://tabulane.gumroad.com/l/csvcanvas-pro";
var DEFAULT_PRODUCT_ID = "e762eHJJNhHvFhmgW3uaFw==";
var ALL_ACCESS_PRODUCT_ID = "GAvZUdcqLS-XBgHiMd9l8A==";
var DEFAULT_SETTINGS = {
  licenseKey: "",
  verifiedProductId: ""
};
async function verifyLicense(productId, licenseKey) {
  var _a, _b;
  if (!productId) return { ok: false, reason: "Product ID is not configured in this build." };
  let res;
  try {
    const body = new URLSearchParams();
    body.append("product_id", productId);
    body.append("license_key", licenseKey.trim());
    body.append("increment_uses_count", "false");
    res = await fetch("https://api.gumroad.com/v2/licenses/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json"
      },
      body: body.toString()
    });
  } catch (e) {
    return { ok: false, reason: "Could not reach Gumroad. Check your connection." };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success !== true) {
    return { ok: false, reason: ((_a = data.message) == null ? void 0 : _a.trim()) || "This license key is not valid." };
  }
  const p = (_b = data.purchase) != null ? _b : {};
  if (p.refunded || p.chargebacked) {
    return { ok: false, reason: "This purchase was refunded, so the license is no longer active." };
  }
  if (p.subscription_cancelled_at || p.subscription_ended_at || p.subscription_failed_at) {
    return { ok: false, reason: "This subscription is no longer active." };
  }
  return { ok: true, reason: "active" };
}
var CsvFileModal = class extends import_obsidian.FuzzySuggestModal {
  constructor(plugin, onPick) {
    super(plugin.app);
    __publicField(this, "plugin", plugin);
    __publicField(this, "onPick", onPick);
    this.setPlaceholder("Choose a CSV file in your vault");
  }
  getItems() {
    return this.app.vault.getFiles().filter((f) => f.extension.toLowerCase() === "csv");
  }
  getItemText(file) {
    return file.path;
  }
  onChooseItem(file) {
    this.onPick(file);
  }
};
var CsvCanvasPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    __publicField(this, "settings", DEFAULT_SETTINGS);
  }
  async onload() {
    await this.loadSettings();
    this.addCommand({
      id: "convert-csv-file",
      name: "Convert CSV file to Markdown table",
      callback: () => this.pickAndConvert("markdown")
    });
    this.addCommand({
      id: "export-csv-json",
      name: "Export CSV file as JSON (Pro)",
      callback: () => this.pickAndConvert("json")
    });
    this.addSettingTab(new CsvCanvasSettingTab(this.app, this));
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  isPro() {
    const accepted = [DEFAULT_PRODUCT_ID, ALL_ACCESS_PRODUCT_ID].filter(Boolean);
    return accepted.length > 0 && accepted.includes(this.settings.verifiedProductId) && !!this.settings.licenseKey;
  }
  async ensurePro(feature) {
    if (this.isPro()) return true;
    new import_obsidian.Notice(
      `${feature} is a Pro feature. Open Settings > CsvCanvas to activate your license key.`
    );
    return false;
  }
  pickAndConvert(kind) {
    if (kind === "json") {
      void this.ensurePro("JSON export").then((ok) => {
        if (ok) this.openCsvPicker(kind);
      });
      return;
    }
    this.openCsvPicker(kind);
  }
  openCsvPicker(kind) {
    const modal = new CsvFileModal(this, (file) => {
      void this.convertFile(file, kind);
    });
    modal.open();
  }
  async convertFile(file, kind) {
    const text = await this.app.vault.read(file);
    const table = parseCsv(text);
    if (table.headers.length === 0) {
      new import_obsidian.Notice("CsvCanvas: the file looks empty.");
      return;
    }
    const limit = this.isPro() ? void 0 : FREE_ROW_LIMIT;
    const result = kind === "markdown" ? csvToMarkdown(table, limit) : csvToJson(table, limit);
    if (kind === "json") {
      const out = await this.app.vault.create(
        file.path.replace(/\.csv$/i, ".json"),
        result.text
      );
      await this.app.workspace.getLeaf(false).openFile(out);
      new import_obsidian.Notice(`CsvCanvas: wrote ${out.path} (${result.recordCount} row(s)).`);
      return;
    }
    const view = this.app.workspace.getActiveViewOfType(import_obsidian.MarkdownView);
    if (view) {
      const editor = view.editor;
      const cursor = editor.getCursor();
      editor.replaceRange(`${result.text}
`, cursor);
      new import_obsidian.Notice(`CsvCanvas: inserted a table with ${result.recordCount} row(s).`);
    } else {
      const out = await this.app.vault.create(
        file.path.replace(/\.csv$/i, ".md"),
        result.text + "\n"
      );
      await this.app.workspace.getLeaf(false).openFile(out);
      new import_obsidian.Notice(`CsvCanvas: created ${out.path}.`);
    }
    if (result.truncated) {
      new import_obsidian.Notice(
        `CsvCanvas: free preview is limited to the first ${FREE_ROW_LIMIT} rows. Activate Pro for unlimited rows.`
      );
    }
  }
};
var CsvCanvasSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    __publicField(this, "plugin", plugin);
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "CsvCanvas" });
    new import_obsidian.Setting(containerEl).setName("License key").setDesc("Paste the key from your Gumroad receipt to unlock Pro (unlimited rows and JSON export).").addText(
      (text) => text.setPlaceholder("XXXXXXXX-XXXXXXXX-XXXXXXXX").setValue(this.plugin.settings.licenseKey).onChange(async (value) => {
        this.plugin.settings.licenseKey = value.trim();
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).addButton(
      (btn) => btn.setButtonText(this.plugin.isPro() ? "Pro is active \u2713" : "Activate license").setCta().onClick(async () => {
        if (!this.plugin.settings.licenseKey) {
          new import_obsidian.Notice("CsvCanvas: paste your license key first.");
          return;
        }
        let outcome = await verifyLicense(
          DEFAULT_PRODUCT_ID,
          this.plugin.settings.licenseKey
        );
        let usedProductId = DEFAULT_PRODUCT_ID;
        if (!outcome.ok && ALL_ACCESS_PRODUCT_ID) {
          const alt = await verifyLicense(
            ALL_ACCESS_PRODUCT_ID,
            this.plugin.settings.licenseKey
          );
          if (alt.ok) {
            outcome = alt;
            usedProductId = ALL_ACCESS_PRODUCT_ID;
          }
        }
        if (outcome.ok) {
          this.plugin.settings.verifiedProductId = usedProductId;
          await this.plugin.saveSettings();
          new import_obsidian.Notice("CsvCanvas Pro is activated. Thank you!");
        } else {
          this.plugin.settings.verifiedProductId = "";
          await this.plugin.saveSettings();
          new import_obsidian.Notice(`CsvCanvas: activation failed \u2014 ${outcome.reason}`);
        }
        this.display();
      })
    );
    new import_obsidian.Setting(containerEl).addButton(
      (btn) => btn.setButtonText("Buy Pro on Gumroad").onClick(() => {
        window.open(PURCHASE_URL, "_blank");
      })
    );
  }
};
