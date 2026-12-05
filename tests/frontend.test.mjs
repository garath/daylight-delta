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
const { currentDate, FOOTERS, MESSAGE_POOLS, selectDaily } = await import("../frontend/daylight-messages.js");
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

test("encouragement renders daily notes, unsigned gains and the core footer", () => {
  const Card = customElements.get("daylight-encouragement-card");
  const card = new Card();
  card.setConfig({ entity: "sensor.custom_delta" });
  card.hass = hass({ "sensor.custom_delta": state(90, "s") });
  const date = currentDate(card._hass);
  const note = selectDaily(MESSAGE_POOLS.increasing, date, "increasing");
  assert.equal(text(card, "heading"), `🌅 ${note[0]} 🎉`);
  assert.equal(text(card, "message"), note[1].replaceAll("{time}", "1m 30s"));
  assert.equal(text(card, "footer"), "Have a great day.\nRemember, you are awesome.\nDon't let the bastards grind you down!");
  assert.equal(card.shadowRoot.getElementById("footer").hidden, false);
  card.hass = hass({ "sensor.custom_delta": state(-1, "min") });
  assert.equal(text(card, "message"), selectDaily(MESSAGE_POOLS.decreasing, date, "decreasing")[1]);
  assert.equal(text(card, "detail"), "");
  assert.equal(card.shadowRoot.getElementById("detail").hidden, true);
  card.hass = hass({ "sensor.custom_delta": state(0, "s") });
  assert.equal(text(card, "message"), selectDaily(MESSAGE_POOLS.steady, date, "steady")[1]);
  card.hass = hass({ "sensor.custom_delta": state("unavailable", "s") });
  assert.equal(text(card, "message"), "Daylight information is unavailable right now.");
  assert.match(text(card, "detail"), /sensor.custom_delta: unavailable/);
  assert.equal(card.shadowRoot.getElementById("detail").hidden, false);
});

test("daily selection survives refreshes and new instances, and changes across days", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-04T12:00:00Z") });
  const Card = customElements.get("daylight-encouragement-card");
  const data = { ...hass({ "sensor.daylight_delta": state(90, "s") }), config: { time_zone: "UTC" } };
  const card = new Card();
  card.setConfig({ footer_style: "rotating" });
  card.hass = data;
  const original = [text(card, "heading"), text(card, "message"), text(card, "footer")];
  t.mock.timers.setTime(new Date("2026-12-04T23:59:00Z").getTime());
  card.hass = data;
  const refreshed = new Card();
  refreshed.setConfig({ footer_style: "rotating" });
  refreshed.hass = data;
  assert.deepEqual([text(refreshed, "heading"), text(refreshed, "message"), text(refreshed, "footer")], original);
  assert.deepEqual([text(card, "heading"), text(card, "message"), text(card, "footer")], original);
  const notes = new Set();
  const footers = new Set();
  for (let day = 5; day <= 31; day++) {
    t.mock.timers.setTime(new Date(`2026-12-${day.toString().padStart(2, "0")}T12:00:00Z`).getTime());
    card.hass = data;
    notes.add(text(card, "message"));
    footers.add(text(card, "footer"));
  }
  assert.ok(notes.size > 1);
  assert.ok(footers.size > 1);
});

test("dates follow Home Assistant's timezone rather than UTC or stale sensor dates", () => {
  const now = new Date("2026-12-05T01:00:00Z");
  assert.equal(currentDate({ config: { time_zone: "America/Los_Angeles" } }, now), "2026-12-04");
  assert.equal(currentDate({ config: { time_zone: "Pacific/Auckland" } }, now), "2026-12-05");
  assert.equal(currentDate({ config: { time_zone: "UTC" } }, now), "2026-12-05");
  assert.equal(currentDate({}, now), currentDate({ config: { time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone } }, now));
});

test("an open card advances at local midnight and cancels its timer on disconnect", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: new Date("2026-12-05T07:59:30Z") });
  const Card = customElements.get("daylight-encouragement-card");
  const card = new Card();
  card.setConfig({ footer_style: "rotating" });
  card.hass = {
    ...hass({ "sensor.daylight_delta": state(90, "s", { local_date: "2026-12-04" }) }),
    config: { time_zone: "America/Los_Angeles" },
  };
  card.connectedCallback();
  t.mock.timers.tick(60000);
  assert.equal(card._date, "2026-12-05");
  assert.equal(text(card, "message"), selectDaily(MESSAGE_POOLS.increasing, "2026-12-05", "increasing")[1].replaceAll("{time}", "1m 30s"));
  assert.equal(text(card, "footer"), selectDaily(FOOTERS, "2026-12-05", "footer"));
  card.disconnectedCallback();
  t.mock.timers.tick(86400000);
  assert.equal(card._date, "2026-12-05");
});

test("solstice notes override either delta sign using local, hemisphere-aware attributes", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-06-21T12:00:00Z") });
  const Card = customElements.get("daylight-encouragement-card");
  const card = new Card();
  card.setConfig({ solstice_entity: "sensor.custom_solstice" });
  for (const season of ["summer", "winter"]) {
    for (const delta of [-60, 0, 60]) {
      card.hass = {
        ...hass({
          "sensor.daylight_delta": state(delta, "s"),
          "sensor.custom_solstice": state(0, "d", { solstice_date: "2026-06-21", season }),
        }),
        config: { time_zone: "UTC" },
      };
      assert.equal(text(card, "message"), selectDaily(MESSAGE_POOLS[season], "2026-06-21", season)[1]);
      assert.equal(text(card, "detail"), "");
    }
  }
  for (const countdown of [
    state(1, "d", { solstice_date: "2026-06-22", season: "summer" }),
    state("unavailable", "d", { solstice_date: "2026-06-21", season: "summer" }),
    state("bad", "d", { solstice_date: "2026-06-21", season: "summer" }),
    state(0, "d", { solstice_date: "2026-06-21", season: "invalid" }),
  ]) {
    card.hass = { ...hass({ "sensor.daylight_delta": state(-60, "s"), "sensor.custom_solstice": countdown }), config: { time_zone: "UTC" } };
    assert.equal(text(card, "message"), selectDaily(MESSAGE_POOLS.decreasing, "2026-06-21", "decreasing")[1]);
  }
});

test("footer options can hide, rotate and restore the default footer", () => {
  const Card = customElements.get("daylight-encouragement-card");
  const card = new Card();
  card.setConfig({ footer_style: "rotating", show_footer: false });
  card.hass = hass({});
  assert.equal(card.shadowRoot.getElementById("footer").hidden, true);
  card.setConfig({ footer_style: "rotating" });
  assert.equal(text(card, "footer"), selectDaily(FOOTERS, currentDate(card._hass), "footer"));
  assert.equal(card.shadowRoot.getElementById("footer").hidden, false);
  card.setConfig({});
  assert.equal(text(card, "footer"), FOOTERS[0]);
});

test("message catalogs meet minimum sizes, uniqueness and optimistic seasonal constraints", () => {
  for (const [category, minimum] of Object.entries({ increasing: 20, decreasing: 20, winter: 10, summer: 10 })) {
    const pool = MESSAGE_POOLS[category];
    assert.ok(pool.length >= minimum);
    assert.equal(new Set(pool.map(([title]) => title)).size, pool.length);
    assert.equal(new Set(pool.map(([, body]) => body)).size, pool.length);
    for (const [title, body] of pool) {
      assert.ok(title && body);
      if (category === "increasing") assert.ok(body.includes("{time}"));
      if (category === "summer" || category === "decreasing") {
        assert.doesNotMatch(`${title} ${body}`, /\b(loss|less daylight|shorter|darkness|darkest)\b/i);
      }
    }
  }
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
  assert.throws(() => new Encouragement().setConfig({ footer_style: "random" }), /footer_style/);
  assert.throws(() => new Encouragement().setConfig({ footer_style: null }), /footer_style/);
  assert.throws(() => new Encouragement().setConfig({ show_footer: "false" }), /show_footer/);
  assert.throws(() => new Encouragement().setConfig({ solstice_entity: 42 }), /entity ID/);
  assert.deepEqual(window.customCards.map((card) => card.type), [
    "daylight-delta-card", "daylight-encouragement-card",
  ]);
});
