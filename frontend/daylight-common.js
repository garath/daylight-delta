/** Shared duration handling for the Daylight Delta cards. */

const UNIT_SECONDS = Object.freeze({
  "µs": 0.000001,
  "μs": 0.000001,
  ms: 0.001,
  s: 1,
  min: 60,
  h: 3600,
  d: 86400,
});

export function configuredEntity(config, key, fallback) {
  const value = config[key] === undefined ? fallback : config[key];
  if (typeof value !== "string" || !/^[a-z0-9_]+\.[a-z0-9_]+$/.test(value)) {
    throw new Error(`${key} must be a valid entity ID`);
  }
  return value;
}

export function readDuration(hass, entityId) {
  const entity = hass.states[entityId];
  if (!entity) {
    return { error: "Entity not found", entity: null };
  }
  if (entity.state === "unknown" || entity.state === "unavailable") {
    return { error: entity.state, entity };
  }
  if (typeof entity.state !== "string" || entity.state.trim() === "") {
    return { error: "Invalid numeric state", entity };
  }
  const value = Number(entity.state);
  if (!Number.isFinite(value)) {
    return { error: "Invalid numeric state", entity };
  }
  const unit = entity.attributes?.unit_of_measurement;
  if (!Object.hasOwn(UNIT_SECONDS, unit)) {
    return { error: `Unsupported duration unit: ${unit ?? "(none)"}`, entity };
  }
  return { seconds: value * UNIT_SECONDS[unit], entity };
}

export function formatDuration(seconds, signed = false) {
  const total = Math.round(Math.abs(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  const parts = [];
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (remainder || parts.length === 0) parts.push(`${remainder}s`);
  const sign = seconds < 0 ? "-" : signed && seconds > 0 ? "+" : "";
  return sign + parts.join(" ");
}
