import { configuredEntity, formatDuration, readDuration } from "./daylight-common.js";
import { currentDate, FOOTERS, MESSAGE_POOLS, selectDaily } from "./daylight-messages.js";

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
        .hello { font-size: 1.35rem; font-weight: 700; margin: 0 0 12px;
                 overflow-wrap: anywhere; }
        .message { font-size: 1.05rem; line-height: 1.5; margin: 0 0 16px;
                   white-space: pre-line; }
        .closing { line-height: 1.6; margin: 0; white-space: pre-line;
                   border-top: 1px solid var(--divider-color); padding-top: 16px; }
        [hidden] { display: none; }
        .detail { color: var(--secondary-text-color); font-size: .85rem;
                  margin: 14px 0 0; overflow-wrap: anywhere; }
      </style>
      <ha-card>
        <p class="hello" id="heading">Hey.</p>
        <p class="message" id="message"></p>
        <p class="closing" id="footer"></p>
        <p class="detail" id="detail"></p>
      </ha-card>
    `;
  }

  setConfig(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      throw new Error("Card configuration is required");
    }
    this._entity = configuredEntity(config, "entity", "sensor.daylight_delta");
    this._solsticeEntity = configuredEntity(config, "solstice_entity", "sensor.days_until_solstice");
    if (config.footer_style !== undefined && !["fixed", "rotating"].includes(config.footer_style)) {
      throw new Error("footer_style must be fixed or rotating");
    }
    if (config.show_footer !== undefined && typeof config.show_footer !== "boolean") {
      throw new Error("show_footer must be a boolean");
    }
    this._footerStyle = config.footer_style ?? "fixed";
    this._showFooter = config.show_footer ?? true;
    this._render();
  }

  connectedCallback() {
    this._render();
    clearInterval(this._dayTimer);
    // Also advance an open dashboard when no sensor update arrives at midnight.
    this._dayTimer = setInterval(() => {
      if (currentDate(this._hass) !== this._date) this._render();
    }, 60000);
  }

  disconnectedCallback() {
    clearInterval(this._dayTimer);
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._hass || !this._entity) return;
    const date = currentDate(this._hass);
    this._date = date;
    const value = readDuration(this._hass, this._entity);
    const solstice = this._hass.states[this._solsticeEntity];
    const season = solstice?.attributes?.season;
    const isSolstice = solstice?.attributes?.solstice_date === date
      && readDuration(this._hass, this._solsticeEntity).seconds === 0
      && ["winter", "summer"].includes(season);
    let category;
    let heading;
    let message;
    let detail;
    if (value.error) {
      heading = "Hey. I'm rooting for you.";
      message = "Daylight information is unavailable right now.";
      detail = `${this._entity}: ${value.error}`;
    } else if (isSolstice) {
      category = season;
      detail = "";
    } else if (value.seconds > 0) {
      category = "increasing";
      detail = "";
    } else if (value.seconds < 0) {
      category = "decreasing";
      detail = "";
    } else {
      category = "steady";
      detail = "";
    }
    if (category) {
      const [title, body] = selectDaily(MESSAGE_POOLS[category], date, category);
      heading = `🌅 ${title} 🎉`;
      message = body.replaceAll("{time}", formatDuration(Math.abs(value.seconds)));
    }
    this.shadowRoot.getElementById("heading").textContent = heading;
    this.shadowRoot.getElementById("message").textContent = message;
    this.shadowRoot.getElementById("detail").textContent = detail;
    this.shadowRoot.getElementById("detail").hidden = !detail;
    const footer = this.shadowRoot.getElementById("footer");
    footer.textContent = this._footerStyle === "rotating"
      ? selectDaily(FOOTERS, date, "footer") : FOOTERS[0];
    footer.hidden = !this._showFooter;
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
    description: "A daily note from a friend who's rooting for you.",
  });
}
