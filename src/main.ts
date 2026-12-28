import {
  FuzzySuggestModal,
  MarkdownView,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  TFile,
} from "obsidian";
import { csvToJson, csvToMarkdown, parseCsv } from "./csv";

const FREE_ROW_LIMIT = 200;
const PURCHASE_URL = "https://tabulane.gumroad.com/l/csvcanvas-pro";
// Gumroad product ID for CsvCanvas Pro (see LAUNCH_CHECKLIST.md).
const DEFAULT_PRODUCT_ID = "e762eHJJNhHvFhmgW3uaFw==";
// Tabulane All-Access subscription product ID (filled in when created).
const ALL_ACCESS_PRODUCT_ID = "";

interface CsvCanvasSettings {
  licenseKey: string;
  verifiedProductId: string;
}

const DEFAULT_SETTINGS: CsvCanvasSettings = {
  licenseKey: "",
  verifiedProductId: "",
};

interface VerifyResponse {
  success?: boolean;
  message?: string;
  purchase?: {
    refunded?: boolean;
    chargebacked?: boolean;
    subscription_cancelled_at?: string | null;
    subscription_ended_at?: string | null;
    subscription_failed_at?: string | null;
  };
}

async function verifyLicense(
  productId: string,
  licenseKey: string
): Promise<{ ok: boolean; reason: string }> {
  if (!productId) return { ok: false, reason: "Product ID is not configured in this build." };
  let res: Response;
  try {
    const body = new URLSearchParams();
    body.append("product_id", productId);
    body.append("license_key", licenseKey.trim());
    body.append("increment_uses_count", "false");
    res = await fetch("https://api.gumroad.com/v2/licenses/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: body.toString(),
    });
  } catch {
    return { ok: false, reason: "Could not reach Gumroad. Check your connection." };
  }
  const data = (await res.json().catch(() => ({}))) as VerifyResponse;
  if (!res.ok || data.success !== true) {
    return { ok: false, reason: data.message?.trim() || "This license key is not valid." };
  }
  const p = data.purchase ?? {};
  if (p.refunded || p.chargebacked) {
    return { ok: false, reason: "This purchase was refunded, so the license is no longer active." };
  }
  if (p.subscription_cancelled_at || p.subscription_ended_at || p.subscription_failed_at) {
    return { ok: false, reason: "This subscription is no longer active." };
  }
  return { ok: true, reason: "active" };
}

class CsvFileModal extends FuzzySuggestModal<TFile> {
  constructor(
    private readonly plugin: CsvCanvasPlugin,
    private readonly onPick: (file: TFile) => void
  ) {
    super(plugin.app);
    this.setPlaceholder("Choose a CSV file in your vault");
  }

  getItems(): TFile[] {
    return this.app.vault.getFiles().filter((f) => f.extension.toLowerCase() === "csv");
  }

  getItemText(file: TFile): string {
    return file.path;
  }

  onChooseItem(file: TFile): void {
    this.onPick(file);
  }
}

export default class CsvCanvasPlugin extends Plugin {
  settings: CsvCanvasSettings = DEFAULT_SETTINGS;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.addCommand({
      id: "convert-csv-file",
      name: "Convert CSV file to Markdown table",
      callback: () => this.pickAndConvert("markdown"),
    });

    this.addCommand({
      id: "export-csv-json",
      name: "Export CSV file as JSON (Pro)",
      callback: () => this.pickAndConvert("json"),
    });

    this.addSettingTab(new CsvCanvasSettingTab(this.app, this));
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  isPro(): boolean {
    const accepted = [DEFAULT_PRODUCT_ID, ALL_ACCESS_PRODUCT_ID].filter(Boolean);
    return (
      accepted.length > 0 &&
      accepted.includes(this.settings.verifiedProductId) &&
      !!this.settings.licenseKey
    );
  }

  async ensurePro(feature: string): Promise<boolean> {
    if (this.isPro()) return true;
    new Notice(
      `${feature} is a Pro feature. Open Settings > CsvCanvas to activate your license key.`
    );
    return false;
  }

  private pickAndConvert(kind: "markdown" | "json"): void {
    if (kind === "json") {
      void this.ensurePro("JSON export").then((ok) => {
        if (ok) this.openCsvPicker(kind);
      });
      return;
    }
    this.openCsvPicker(kind);
  }

  private openCsvPicker(kind: "markdown" | "json"): void {
    const modal = new CsvFileModal(this, (file) => {
      void this.convertFile(file, kind);
    });
    modal.open();
  }

  private async convertFile(file: TFile, kind: "markdown" | "json"): Promise<void> {
    const text = await this.app.vault.read(file);
    const table = parseCsv(text);
    if (table.headers.length === 0) {
      new Notice("CsvCanvas: the file looks empty.");
      return;
    }
    const limit = this.isPro() ? undefined : FREE_ROW_LIMIT;
    const result =
      kind === "markdown" ? csvToMarkdown(table, limit) : csvToJson(table, limit);

    if (kind === "json") {
      const out = await this.app.vault.create(
        file.path.replace(/\.csv$/i, ".json"),
        result.text
      );
      await this.app.workspace.getLeaf(false).openFile(out);
      new Notice(`CsvCanvas: wrote ${out.path} (${result.recordCount} row(s)).`);
      return;
    }

    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (view) {
      const editor = view.editor;
      const cursor = editor.getCursor();
      editor.replaceRange(`${result.text}\n`, cursor);
      new Notice(`CsvCanvas: inserted a table with ${result.recordCount} row(s).`);
    } else {
      const out = await this.app.vault.create(
        file.path.replace(/\.csv$/i, ".md"),
        result.text + "\n"
      );
      await this.app.workspace.getLeaf(false).openFile(out);
      new Notice(`CsvCanvas: created ${out.path}.`);
    }
    if (result.truncated) {
      new Notice(
        `CsvCanvas: free preview is limited to the first ${FREE_ROW_LIMIT} rows. Activate Pro for unlimited rows.`
      );
    }
  }
}

class CsvCanvasSettingTab extends PluginSettingTab {
  constructor(
    app: import("obsidian").App,
    private readonly plugin: CsvCanvasPlugin
  ) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "CsvCanvas" });

    new Setting(containerEl)
      .setName("License key")
      .setDesc("Paste the key from your Gumroad receipt to unlock Pro (unlimited rows and JSON export).")
      .addText((text) =>
        text
          .setPlaceholder("XXXXXXXX-XXXXXXXX-XXXXXXXX")
          .setValue(this.plugin.settings.licenseKey)
          .onChange(async (value) => {
            this.plugin.settings.licenseKey = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl).addButton((btn) =>
      btn
        .setButtonText(this.plugin.isPro() ? "Pro is active ✓" : "Activate license")
        .setCta()
        .onClick(async () => {
          if (!this.plugin.settings.licenseKey) {
            new Notice("CsvCanvas: paste your license key first.");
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
            new Notice("CsvCanvas Pro is activated. Thank you!");
          } else {
            this.plugin.settings.verifiedProductId = "";
            await this.plugin.saveSettings();
            new Notice(`CsvCanvas: activation failed — ${outcome.reason}`);
          }
          this.display();
        })
    );

    new Setting(containerEl).addButton((btn) =>
      btn.setButtonText("Buy Pro on Gumroad").onClick(() => {
        window.open(PURCHASE_URL, "_blank");
      })
    );
  }
}
