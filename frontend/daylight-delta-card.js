import { configuredEntity, formatDuration, readDuration } from "./daylight-common.js";

class DaylightDeltaCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card {
          display: block;
          color: var(--primary-text-color);
          background: var(--card-background-color);
          padding: 20px;
        }
        h2 { margin: 0 0 12px; font-size: 1.1rem; font-weight: 600; }
        .delta { font-size: 2rem; font-weight: 700; line-height: 1.2; }
        .caption, .detail { color: var(--secondary-text-color); font-size: .9rem; }
        .caption { margin: 4px 0 18px; }
        dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
             gap: 12px; margin: 0; }
        dt { color: var(--secondary-text-color); font-size: .85rem; }
        dd { margin: 5px 0 0; font-size: 1rem; font-weight: 600; overflow-wrap: anywhere; }
        .detail { margin: 14px 0 0; overflow-wrap: anywhere; }
        @media (max-width: 420px) { dl { grid-template-columns: 1fr; gap: 10px; } }
      </style>
      <ha-card>
        <h2 id="title"></h2>
        <div class="delta" id="delta"></div>
        <p class="caption">Daylight change compared with yesterday</p>
        <dl>
          <div><dt>Today's daylight</dt><dd id="duration"></dd></div>
          <div><dt>Since winter solstice</dt><dd id="recovered"></dd></div>
          <div><dt>Next solstice</dt><dd id="solstice"></dd></div>
        </dl>
        <p class="detail" id="detail"></p>
      </ha-card>
    `;
  }

  setConfig(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      throw new Error("Card configuration is required");
    }
    if (config.title !== undefined && typeof config.title !== "string") {
      throw new Error("title must be a string");
    }
    this._config = {
      title: config.title ?? "Daylight",
      delta: configuredEntity(config, "delta_entity", "sensor.daylight_delta"),
      duration: configuredEntity(config, "duration_entity", "sensor.daylight_duration"),
      recovered: configuredEntity(
        config, "recovered_entity", "sensor.net_daylight_recovered",
      ),
      solstice: configuredEntity(
        config, "solstice_entity", "sensor.days_until_solstice",
      ),
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._hass || !this._config) return;
    const root = this.shadowRoot;
    const values = {};
    const errors = [];
    for (const key of ["delta", "duration", "recovered", "solstice"]) {
      values[key] = readDuration(this._hass, this._config[key]);
      if (values[key].error) {
        errors.push(`${this._config[key]}: ${values[key].error}`);
      }
    }
    root.getElementById("title").textContent = this._config.title;
    root.getElementById("delta").textContent = values.delta.error
      ? "Unavailable"
      : formatDuration(values.delta.seconds, true);
    root.getElementById("duration").textContent = values.duration.error
      ? "Unavailable"
      : formatDuration(values.duration.seconds);
    root.getElementById("recovered").textContent = values.recovered.error
      ? "Unavailable"
      : formatDuration(values.recovered.seconds, true);

    let solstice = "Unavailable";
    if (!values.solstice.error) {
      const days = values.solstice.seconds / 86400;
      if (days < 0 || !Number.isInteger(days)) {
        errors.push(`${this._config.solstice}: Invalid calendar-day countdown`);
      } else {
        const season = values.solstice.entity.attributes?.season;
        const label = season === "winter" || season === "summer" ? ` (${season})` : "";
        solstice = days === 0 ? `Today${label}`
          : `${days} ${days === 1 ? "day" : "days"}${label}`;
      }
    }
    root.getElementById("solstice").textContent = solstice;
    root.getElementById("detail").textContent = errors.join(" • ");
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6 };
  }

  static getStubConfig() {
    return {};
  }
}

if (!customElements.get("daylight-delta-card")) {
  customElements.define("daylight-delta-card", DaylightDeltaCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === "daylight-delta-card")) {
  window.customCards.push({
    type: "daylight-delta-card",
    name: "Daylight Delta",
    description: "Daily daylight, change, and the next solstice.",
  });
}
