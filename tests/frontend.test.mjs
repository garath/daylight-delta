import assert from "node:assert/strict";
import test from "node:test";

class ShadowRootStub {
  set innerHTML(markup) {
    this.elements = new Map(
      [...markup.matchAll(/id="([^"]+)"/g)].map((match) => [
        match[1], { textContent: "" },
      ]),
    );
  }

  getElementById(id) {
    return this.elements.get(id);
  }
}

globalThis.HTMLElement = class {
  attachShadow() {
    this.shadowRoot = new ShadowRootStub();
    return this.shadowRoot;
  }
};

const elements = new Map();
globalThis.customElements = {
  define: (name, implementation) => elements.set(name, implementation),
  get: (name) => elements.get(name),
};
globalThis.window = {};

const { formatDuration, readDuration } = await import("../frontend/daylight-common.js");
await import("../frontend/daylight-delta-card.js");
await import("../frontend/daylight-encouragement-card.js");

const state = (value, unit, attributes = {}) => ({
  state: String(value),
  attributes: { unit_of_measurement: unit, ...attributes },
});
const hass = (states) => ({ states });
const text = (card, id) => card.shadowRoot.getElementById(id).textContent;

test("duration parsing handles conversion, unavailable states and bad units", () => {
  assert.equal(readDuration(hass({ "sensor.test": state(1.5, "min") }), "sensor.test").seconds, 90);
  assert.equal(readDuration(hass({ "sensor.test": state(2, "h") }), "sensor.test").seconds, 7200);
  assert.equal(readDuration(hass({ "sensor.test": state("unavailable", "s") }), "sensor.test").error, "unavailable");
  assert.equal(readDuration(hass({}), "sensor.test").error, "Entity not found");
  assert.match(readDuration(hass({ "sensor.test": state(3, "m") }), "sensor.test").error, /Unsupported/);
  assert.match(readDuration(hass({ "sensor.test": state("not-a-number", "s") }), "sensor.test").error, /Invalid/);
  assert.equal(formatDuration(-3661, true), "-1h 1m 1s");
  assert.equal(formatDuration(90, true), "+1m 30s");
  assert.equal(formatDuration(0, true), "0s");
});

test("dashboard card renders signed changes and converted units", () => {
  const Card = customElements.get("daylight-delta-card");
  const card = new Card();
  card.setConfig({ title: "Daylight <safe>" });
  card.hass = hass({
    "sensor.daylight_delta": state(1.5, "min"),
    "sensor.daylight_duration": state(12, "h"),
    "sensor.net_daylight_recovered": state(-0.5, "min"),
    "sensor.days_until_solstice": state(1, "d", { season: "winter" }),
  });
  assert.equal(text(card, "title"), "Daylight <safe>");
  assert.equal(text(card, "delta"), "+1m 30s");
  assert.equal(text(card, "duration"), "12h");
  assert.equal(text(card, "recovered"), "-30s");
  assert.equal(text(card, "solstice"), "1 day (winter)");
  assert.equal(text(card, "detail"), "");
});

test("dashboard card reports missing and invalid states without inventing values", () => {
  const Card = customElements.get("daylight-delta-card");
  const card = new Card();
  card.setConfig({});
  card.hass = hass({
    "sensor.daylight_delta": state(0, "s"),
    "sensor.daylight_duration": state("unknown", "s"),
    "sensor.net_daylight_recovered": state(0, "s"),
    "sensor.days_until_solstice": state(1.5, "d"),
  });
  assert.equal(text(card, "delta"), "0s");
  assert.equal(text(card, "duration"), "Unavailable");
  assert.equal(text(card, "solstice"), "Unavailable");
  assert.match(text(card, "detail"), /sensor.daylight_duration: unknown/);
  assert.match(text(card, "detail"), /Invalid calendar-day countdown/);
});

test("encouragement reflects positive, negative, zero and unavailable daylight", () => {
  const Card = customElements.get("daylight-encouragement-card");
  const card = new Card();
  card.setConfig({ entity: "sensor.custom_delta" });
  card.hass = hass({ "sensor.custom_delta": state(90, "s") });
  assert.equal(text(card, "message"), "The world is a little brighter today.");
  assert.equal(text(card, "detail"), "1m 30s more daylight than yesterday");
  card.hass = hass({ "sensor.custom_delta": state(-1, "min") });
  assert.equal(text(card, "message"), "The daylight is a little shorter today.");
  assert.equal(text(card, "detail"), "1m less daylight than yesterday");
  card.hass = hass({ "sensor.custom_delta": state(0, "s") });
  assert.equal(text(card, "message"), "Today has the same amount of daylight as yesterday.");
  card.hass = hass({ "sensor.custom_delta": state("unavailable", "s") });
  assert.equal(text(card, "message"), "Daylight information is unavailable right now.");
  assert.match(text(card, "detail"), /sensor.custom_delta: unavailable/);
});

test("cards validate configuration and register once", () => {
  const Delta = customElements.get("daylight-delta-card");
  const Encouragement = customElements.get("daylight-encouragement-card");
  assert.throws(() => new Delta().setConfig(null), /configuration/);
  assert.throws(() => new Delta().setConfig([]), /configuration/);
  assert.throws(() => new Delta().setConfig({ title: 42 }), /title/);
  assert.throws(() => new Delta().setConfig({ delta_entity: "not-an-entity" }), /entity ID/);
  assert.throws(() => new Encouragement().setConfig({ entity: 42 }), /entity ID/);
  assert.throws(() => new Encouragement().setConfig([]), /configuration/);
  assert.deepEqual(window.customCards.map((card) => card.type), [
    "daylight-delta-card", "daylight-encouragement-card",
  ]);
});
