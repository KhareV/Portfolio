// The game canvas is 240 × 160 and the LCD box spans 360 × 240 layout units,
// so each game pixel covers 1.5 units. Scale the box so every game pixel
// covers the same whole number of device pixels: fractional factors make
// some columns one device pixel wider than others, and the uneven columns
// shimmer whenever the camera moves.
export const UNITS_PER_PIXEL = 1.5;

export function integerScale(ideal, ratio = 1) {
  const device = UNITS_PER_PIXEL * ideal * ratio;
  // Tolerate float error so an exact fit is not floored to the next size.
  const whole = Math.floor(device + 1e-6);
  return whole >= 1 ? whole / (UNITS_PER_PIXEL * ratio) : ideal;
}

// Device pixels per game pixel at a given LCD scale.
export function devicePixels(scale, ratio = 1) {
  return UNITS_PER_PIXEL * scale * ratio;
}

// Snap a CSS length to the device pixel grid.
export function snap(value, ratio = 1) {
  return Math.round(value * ratio) / ratio;
}
