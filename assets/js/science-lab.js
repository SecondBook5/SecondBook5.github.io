"use strict";

const blue = "#167288";
const coral = "#aa3b36";
const ink = "#18323c";

/**
 * Draw a stroke from ordered plot coordinates. Both simulated curves and
 * reference guides use the same primitive and the canvas' intrinsic scale.
 * @param {CanvasRenderingContext2D} context
 * @param {Array<[number, number]>} points
 * @param {string} color
 * @param {number} width
 */
function stroke(context, points, color, width = 2) {
  // Start a fresh path so prior drawing state cannot add extra segments.
  context.beginPath();
  // Apply the series style.
  context.strokeStyle = color;
  context.lineWidth = width;
  // Connect the ordered coordinates in one path.
  points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
  context.stroke();
}

/** @param {CanvasRenderingContext2D} context @param {number} x @param {number} y @param {string} color */
function dot(context, x, y, color) {
  // Draw a filled observation or endpoint marker.
  context.beginPath();
  context.fillStyle = color;
  context.arc(x, y, 6, 0, 2 * Math.PI);
  context.fill();
}

/** @param {CanvasRenderingContext2D} context @param {string} label @param {number} x @param {number} y */
function label(context, label, x, y) {
  // Use dark text against the same light background on every plot.
  context.fillStyle = ink;
  context.font = "19px system-ui";
  context.fillText(label, x, y);
}

/**
 * Pair sorted observations with equal sample counts. Keeping the same two
 * endpoint populations makes the coupling rule the sole comparison.
 * @param {HTMLElement} section
 * @param {CanvasRenderingContext2D} context
 * @returns {string}
 */
function transport(section, context) {
  // Read the shift and construct two fixed, equally sized strata.
  const shift = Number(section.querySelector("#transport-shift").value);
  const source = Array.from({ length: 12 }, (_, i) => ({ value: 0.18 + i * 0.041, group: i % 2 }));
  // A context-specific displacement changes the pooled rank ordering.
  const target = source.map(({ value, group }) => ({ value: value + 0.2 * shift * (group ? -1 : 1), group }));
  const stratified = section.querySelector("#transport-mode").value === "stratified";
  const strata = stratified ? [0, 1] : [null];
  const x = value => 122 + value * 550;
  let crossings = 0;
  // Sort within the chosen comparison set before drawing rank matches.
  for (const group of strata) {
    const eligible = point => group === null || group === point.group;
    const start = source.filter(eligible).sort((a, b) => a.value - b.value);
    const end = target.filter(eligible).sort((a, b) => a.value - b.value);
    start.forEach((point, index) => {
      const match = end[index];
      crossings += Number(point.group !== match.group);
      stroke(context, [[x(point.value), 95], [x(match.value), 280]], point.group === match.group ? "#92a6aa" : "#aa3b36", 1.6);
      dot(context, x(point.value), 95, point.group ? coral : blue);
      dot(context, x(match.value), 280, match.group ? coral : blue);
    });
  }
  // Label the endpoints and summarize the discrete result in text.
  label(context, "Source", 30, 102);
  label(context, "Target", 30, 287);
  label(context, "Regulatory coordinate", 268, 342);
  return `Niche shift ${shift.toFixed(2)} · ${crossings} of 12 pairs cross niche labels.`;
}

/** @param {number} x @param {number} y @param {number} c @returns {[number, number]} */
function velocity(x, y, c) {
  // Evaluate the same vector field for arrows and integrated trajectories.
  return [1 - 0.32 * x, -0.75 * y + c * (0.4 + 0.22 * x)];
}

/** @param {HTMLElement} section @param {CanvasRenderingContext2D} context @returns {string} */
function field(section, context) {
  // Map regulatory coordinates into the plotting rectangle.
  const selected = Number(section.querySelector("#field-context").value);
  const point = (x, y) => [82 + 195 * x, 171 - 98 * y];
  // Sample local directions at regular grid points.
  for (let i = 0; i <= 11; i++) {
    for (let j = -4; j <= 4; j++) {
      const x = i / 4;
      const y = j / 3;
      const [dx, dy] = velocity(x, y, selected);
      const start = point(x, y);
      const end = point(x + 0.08 * dx, y + 0.08 * dy);
      const angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
      stroke(context, [start, end], "#9aafb0", 1.5);
      stroke(context, [[end[0] - 6 * Math.cos(angle + 0.55), end[1] - 6 * Math.sin(angle + 0.55)], end, [end[0] - 6 * Math.cos(angle - 0.55), end[1] - 6 * Math.sin(angle - 0.55)]], "#9aafb0", 1.5);
    }
  }
  let endpointDelta = 0;
  // Integrate the reference and selected fields with equal steps.
  [0, selected].forEach((c, index) => {
    let x = 0.1;
    let y = -0.25;
    const points = [point(x, y)];
    for (let i = 0; i < 90; i++) {
      const [dx, dy] = velocity(x, y, c);
      x += 0.025 * dx;
      y += 0.025 * dy;
      points.push(point(x, y));
    }
    const color = index ? coral : blue;
    stroke(context, points, color, index ? 3 : 6);
    dot(context, ...point(x, y), color);
    endpointDelta += index ? y : -y;
  });
  label(context, "Regulatory coordinate x", 250, 361);
  label(context, "y", 26, 40);
  return `Context ${selected.toFixed(2)} · Endpoint Δy relative to zero context: ${endpointDelta.toFixed(2)}.`;
}

/** @param {number} intensity @param {number} mean @param {number} spread @returns {number} */
function gaussian(intensity, mean, spread) {
  // Include the normalization constant because the component spreads differ.
  return Math.exp(-0.5 * ((intensity - mean) / spread) ** 2) / (spread * Math.sqrt(2 * Math.PI));
}

/** @param {HTMLElement} section @param {CanvasRenderingContext2D} context @returns {string} */
function composition(section, context) {
  // Combine the priors and Gaussian likelihoods in the same units.
  const intensity = Number(section.querySelector("#tissue-intensity").value);
  const prior = Number(section.querySelector("#tissue-prior").value);
  const weightedFat = hu => (1 - prior) * gaussian(hu, -85, 28);
  const weightedTissue = hu => prior * gaussian(hu, 35, 31);
  const x = hu => 53 + (hu + 155) * 2.38;
  const y = density => 294 - density * 17900;
  const intensityGrid = Array.from({ length: 256 }, (_, i) => i - 155);
  // Draw weighted densities and report the posterior at the chosen observation.
  stroke(context, [[x(-155), 294], [x(100), 294]], "#9aafb0");
  stroke(context, intensityGrid.map(hu => [x(hu), y(weightedFat(hu))]), blue, 4);
  stroke(context, intensityGrid.map(hu => [x(hu), y(weightedTissue(hu))]), coral, 4);
  stroke(context, [[x(intensity), 294], [x(intensity), 45]], ink, 2);
  [-150, -100, -50, 0, 50, 100].forEach(hu => label(context, hu, x(hu) - 16, 321));
  label(context, "CT intensity (HU)", 289, 360);
  label(context, "Prior-weighted density", 53, 37);
  const probability = weightedTissue(intensity) / (weightedTissue(intensity) + weightedFat(intensity));
  return `${intensity} HU · Prior ${Math.round(prior * 100)}% · Posterior soft-tissue probability ${(probability * 100).toFixed(1)}%.`;
}

const renderers = { transport, field, composition };

// Initialize each plot independently and update only when its controls change.
document.querySelectorAll("[data-demo]").forEach(section => {
  const canvas = section.querySelector("canvas");
  const context = canvas?.getContext("2d");
  const result = section.querySelector(".demo-result");
  const renderer = renderers[section.dataset.demo];
  if (!context || !result || !renderer) return;
  const render = () => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    result.textContent = renderer(section, context);
  };
  section.addEventListener("input", render);
  section.addEventListener("submit", event => event.preventDefault());
  render();
});
