import { configuredEntity, formatDuration, readDuration } from "./daylight-common.js";

class DaylightEncouragementCard extends HTMLElement {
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
          padding: 22px;
        }
        .hello { font-size: 1.35rem; font-weight: 700; margin: 0 0 12px; }
        .message { font-size: 1.05rem; line-height: 1.5; margin: 0 0 16px; }
        .closing { line-height: 1.5; margin: 0; }
        .detail { color: var(--secondary-text-color); font-size: .85rem;
                  margin: 14px 0 0; overflow-wrap: anywhere; }
      </style>
      <ha-card>
        <p class="hello">Hey.</p>
        <p class="message" id="message"></p>
        <p class="closing">Have a great day.<br>You're awesome.</p>
        <p class="detail" id="detail"></p>
      </ha-card>
    `;
  }

  setConfig(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      throw new Error("Card configuration is required");
    }
    this._entity = configuredEntity(config, "entity", "sensor.daylight_delta");
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._hass || !this._entity) return;
    const value = readDuration(this._hass, this._entity);
    let message;
    let detail;
    if (value.error) {
      message = "Daylight information is unavailable right now.";
      detail = `${this._entity}: ${value.error}`;
    } else if (value.seconds > 0) {
      message = "The world is a little brighter today.";
      detail = `${formatDuration(value.seconds)} more daylight than yesterday`;
    } else if (value.seconds < 0) {
      message = "The daylight is a little shorter today.";
      detail = `${formatDuration(value.seconds).slice(1)} less daylight than yesterday`;
    } else {
      message = "Today has the same amount of daylight as yesterday.";
      detail = "No change in daylight duration";
    }
    this.shadowRoot.getElementById("message").textContent = message;
    this.shadowRoot.getElementById("detail").textContent = detail;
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

if (!customElements.get("daylight-encouragement-card")) {
  customElements.define("daylight-encouragement-card", DaylightEncouragementCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === "daylight-encouragement-card")) {
  window.customCards.push({
    type: "daylight-encouragement-card",
    name: "Daylight Encouragement",
    description: "A thoughtful daily message informed by daylight.",
  });
}
