// Below this ground speed the vertical/horizontal ratio is dominated by GPS
// and barometer noise, so we freeze the gradient instead of letting it spike.
var MIN_SPEED = 0.3; // m/s

// EMA smoothing factor for the gradient. Fusion/Altitude/VerticalSpeed is
// already filtered by the watch, so this only needs to take the edge off
// single-sample jitter. 0.4 reaches ~78% of a slope change in 3 s and ~92% in
// 5 s (0.2 took ~10 s to reach 89%, which felt laggy on the bike).
var GRADIENT_ALPHA = 0.4;

// VAM is averaged over a rolling window instead of the whole session, so it
// reflects current effort rather than a slow-moving all-ride average. Assumes
// evaluate() runs about once per second, per the comment on evaluate() below.
var VAM_WINDOW_SECONDS = 30;

// Number of consecutive evaluate() runs (about 1 s each) the exercise must be
// manually paused before the Climb screen is swapped to its paused copy.
var MANUAL_PAUSE_TICKS = 2;

// Climb category thresholds, in percent gradient. Values fixed to match the comments
var DESCENT = 0;      // < 0%: descent - blue
var CLIMB_FLAT = 2;  // < 2%: flat - gray
var CLIMB_CAT4 = 5;  // < 5%: very easy - green
var CLIMB_CAT3 = 7;  // < 7%: easy - blue
var CLIMB_CAT2 = 8;  // < 8%: moderate - yellow
var CLIMB_CAT1 = 10; // < 10%: hard - orange
var CLIMB_HC = 12;   // < 12%: very hard - red
                     // >= 12%: HC+, very very hard - dark red

var smoothedGradient;
var maxgradient;
var ascentHistory;
var gradientSum;
var gradientSamples;
var lastAscent;
var movingAscent;
var movingSeconds;
var currentTemplate;
var isPaused;
var manualPauseTicks;
var pausedTemplateShown;

function onLoad(input, output) {
  smoothedGradient = 0;
  maxgradient = 0;
  ascentHistory = [];
  gradientSum = 0;
  gradientSamples = 0;
  lastAscent = undefined;
  movingAscent = 0;
  movingSeconds = 0;
  currentTemplate = 't';
  isPaused = 0;
  manualPauseTicks = 0;
  pausedTemplateShown = 0;
  output.gradient = 0;
  output.vam = 0;
  output.avgVam = 0;
  output.category = 0;
  output.maxgradient = 0;
  output.totalAscent = 0;
  output.avgGradient = 0;
}

// Fired when the up/down button is pressed (see the <userInput> block in
// t.html/t2.html), toggling between the Climb screen and the Profile screen.
function onEvent(input, output, eventId) {
  currentTemplate = currentTemplate === 't' ? 't2' : 't';
  // Coming back to the Climb screen during a manual pause must land on t_p
  // straight away, so the down button is never claimed while paused.
  pausedTemplateShown = currentTemplate === 't' && isPaused && !input.autopause ? 1 : 0;
  unload('_cm');
}

// System starts calling this about once per second after the sports app is selected
// i.e. before the exercise is actually started.
function evaluate(input, output) {
  // Swap the Climb screen to/from its paused copy (t_p.html) here instead of
  // in onExercisePause/onExerciseContinue: reloading the view from those
  // callbacks collided with the watch's own autopause overlay and broke
  // autopause. The swap is only for a manual pause, and waits
  // MANUAL_PAUSE_TICKS evaluations so Activity/Current/Autopause has settled.
  if (isPaused && !input.autopause) {
    if (manualPauseTicks < MANUAL_PAUSE_TICKS) manualPauseTicks++;
  } else {
    manualPauseTicks = 0;
  }
  var wantPausedTemplate = currentTemplate === 't' && manualPauseTicks >= MANUAL_PAUSE_TICKS ? 1 : 0;
  if (wantPausedTemplate !== pausedTemplateShown) {
    pausedTemplateShown = wantPausedTemplate;
    unload('_cm');
  }

  var hasRealTelemetry = typeof input.speed === 'number' && typeof input.vSpeed === 'number' && input.speed > MIN_SPEED;

  if (hasRealTelemetry) {
    // Instantaneous climbing gradient (%) = rise/run = vertical speed / ground speed.
    // Guard against unresolved inputs (e.g. a resource the simulator doesn't feed):
    // dividing by/using a non-number here would poison the EMA with NaN forever.
    var rawGradient = (input.vSpeed / input.speed) * 100;
    if (rawGradient > 60) rawGradient = 60;
    if (rawGradient < -60) rawGradient = -60;
    smoothedGradient = smoothedGradient + GRADIENT_ALPHA * (rawGradient - smoothedGradient);
    gradientSum += smoothedGradient;
    gradientSamples++;
  }
  if (smoothedGradient > maxgradient) {
    maxgradient = smoothedGradient;
  }

  output.gradient = smoothedGradient;
  output.maxgradient = maxgradient;
  output.avgGradient = gradientSamples > 0 ? gradientSum / gradientSamples : 0;

  // Ascent can be unresolved for a while (e.g. before the barometer/fusion has
  // settled). Hold the last known value instead of letting undefined/NaN leak
  // into the outputs and the VAM window.
  var hasAscent = typeof input.ascent === 'number' && !isNaN(input.ascent);
  if (hasAscent) {
    // Session-average VAM only counts ascent gained while moving, so time spent
    // stopped (and barometer drift during it) doesn't skew the summary value.
    if (hasRealTelemetry && lastAscent !== undefined && input.ascent > lastAscent) {
      movingAscent += input.ascent - lastAscent;
    }
    lastAscent = input.ascent;
  }
  if (hasRealTelemetry) movingSeconds++;
  output.avgVam = movingSeconds > 0 ? movingAscent / movingSeconds : 0;

  if (lastAscent === undefined) {
    output.vam = 0;
  } else {
    output.totalAscent = lastAscent;

    // VAM (m/s) = ascent gained over the last VAM_WINDOW_SECONDS, i.e. the slope of
    // the ascent curve over that window rather than the whole-session average.
    // A missed sample repeats the last known ascent so the window still spans
    // the right number of seconds.
    ascentHistory.push(lastAscent);
    if (ascentHistory.length > VAM_WINDOW_SECONDS + 1) ascentHistory.shift();
    output.vam = ascentHistory.length > 1
      ? (lastAscent - ascentHistory[0]) / (ascentHistory.length - 1)
      : 0;
  }

  if (smoothedGradient < DESCENT) {
    output.category = 0; // Descent
  } else if (smoothedGradient < CLIMB_FLAT) {
    output.category = 1; // Flat
  } else if (smoothedGradient < CLIMB_CAT4) {
    output.category = 2; // Cat4 - very easy
  } else if (smoothedGradient < CLIMB_CAT3) {
    output.category = 3; // Cat3 - easy
  } else if (smoothedGradient < CLIMB_CAT2) {
    output.category = 4; // Cat2 - moderate
  } else if (smoothedGradient < CLIMB_CAT1) {
    output.category = 5; // Cat1 - hard
  } else if (smoothedGradient < CLIMB_HC) {
    output.category = 6; // HC - very hard
  } else {
    output.category = 7; // HC+ - hardest
  }
}

/* Other available callbacks:
function onExerciseStart() {}    // Is evaluated on exercise start
function onLap() {}              // Is evaluated on every lap change
function onAutoLap() {}          // Is evaluated on every autolap change
function onInterval() {}         // Is evaluated on interval
function onPoolLength() {}       // Is evaluated after each pool length (swimming)
*/

// While the exercise is manually paused the Climb screen must not claim the
// down button: the watch uses it to end/save the activity. A template's
// <userInput> can't be toggled at runtime, so the screen is reloaded with
// t_p.html - a copy of t.html without the down-button binding - and with
// t.html again on continue. These callbacks only record the state; the reload
// itself happens in evaluate() and never during an autopause.
// TODO: Need to skip ascent calculation. Need to skip altitude graph
function onExercisePause(input, output) {
  isPaused = 1;
}

function onExerciseContinue(input, output) {
  isPaused = 0;
}

// Is evaluated when a user enters the SuuntoPlus sports app screen the first
// time and when the screen is reloaded. Essentially defines what is shown on
// the screen by returning the wanted HTML template.
function getUserInterface() {
  return {
    template: currentTemplate === 't' && pausedTemplateShown ? 't_p' : currentTemplate
  };
}

function getSummaryOutputs(input, output) {
  return [
    {
      id: 'vam',
      name: 'Avg VAM',
      format: 'VerticalSpeedMountain_Fourdigits',
      value: output.avgVam
    },
    {
      id: 'gradient',
      name: 'Avg gradient',
      format: 'Percentage_Fourdigits',
      value: output.avgGradient
    },
    {
      id: 'maxGradient',
      name: 'Max gradient',
      format: 'Percentage_Fourdigits',
      value: output.maxgradient
    }
  ];
}
