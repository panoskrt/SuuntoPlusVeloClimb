# Changelog

VeloClimb changes

## 2026-12-28

- Fixed a conflict with the watch's autopause: with Velo Climb active the watch could stop pausing/resuming by itself. The climb screen was reloaded on every pause and continue (to release the down button, see 2026-11-18), which collided with the autopause overlay. It is now reloaded only for a manual pause, a moment after the pause, and never during an autopause.

## 2026-12-02

- The heart icon and heart rate reading on the climb screen are now hidden when no heart rate is available, instead of always showing a white heart and `--`. They appear once a heart rate comes in (HR belt or wrist HR) and hide again if it stops.

## 2026-11-24

- Live gradient reacts faster to slope changes: its smoothing factor went from 0.2 to 0.4, so a change shows ~92% within 5 s instead of ~10 s. The watch's vertical speed is already filtered, so the extra smoothing was mostly adding lag.

## 2026-11-19

- Heart icon zone colours now match the default Suunto heart rate zone gauge: cyan, green, yellow, orange, red for Zone 1-5 (was gray, blue, green, orange, red).

## 2026-11-18

- Fixed the app being deactivated when no HR belt is paired (wrist HR): the heart rate and zone-limit manifest inputs and the `hrZone` output are gone, and the climb screen now works the heart rate zone out itself from the same resources.
- Fixed the down button on the climb screen while the exercise is paused: it switched to the profile screen instead of ending/saving the activity. The climb screen now releases the down button while paused (`t_p.html`) so the watch handles it.

## 2026-11-14

- Fixed the workout summary's `Avg VAM`: it showed the last 30-second rolling VAM at the end of the workout. It now shows a real session average (ascent gained while moving / seconds spent moving), published as a new `avgVam` output.
- Added heart rate zone colouring to the climb screen: the heart icon now changes colour with the user's heart rate zone (Zone 1-5, read from the zone limits set in the Suunto app), via a new `hrZone` output.
- Guarded against a missing ascent input: total ascent and VAM no longer become undefined/NaN before `Fusion/Altitude/Ascent` resolves, and a missed sample no longer shortens the VAM window.

## 2026-09-12

- Fixed the heart-rate icon on the climb screen not rendering on-device: it was declared as a `<span>` with absolute positioning, which the on-watch renderer doesn't support the way the browser-based emulator does. Changed to a `<div>`, matching every other positioned icon in the app.

## 2026-09-11

- Minor colouring tweaks.

## 2026-09-10

- Added remaining route ascent to the profile screen (`t2.html`); minor UI colouring.
- Updated README to match the two-screen layout.
- Merged the second-screen work (`feat/secondPage`) into `main`.

## 2026-08-06

- UI fixes.

## 2026-08-04

- Removed the unfinished altitude-profile graph from the profile screen (kept commented out for reference) and added remaining route ascent in its place; minor UI tweaks.
- Updated README.

## 2026-07-30

- Added a live heart-rate field to the climb screen; simplified some UI bits; added a cadence field for testing.

## 2026-07-26

- Refactored the climb-category corona gauge and introduced a dedicated Descent category, so negative gradients are no longer lumped into Flat.

## 2026-07-25

- Added the animated corona gauge with a needle pointing at the current climb category (first working version).

## 2026-07-24

- Added the second (profile) screen with climb duration and average gradient; various UI fixes.

## 2026-07-23

- Reworked VAM into a genuine 30-second rolling-window calculation instead of using raw vertical speed directly.
- Removed unused code/manifest entries; small JSON fix.

## 2026-07-22

- Added an early, untested climb-arc visualization on the climb screen.
- Fixed total-ascent output formatting.
- Replaced manual rounding with format-based rounding for summary outputs.

## 2026-07-21

- Introduced an altitude-profile graph on a second screen and a five-field screen layout (both later reworked/removed); rounded total ascent and VAM for display; various UI fixes.

## 2026-07-20

- Initial app commit: gradient, VAM, and climb-category logic in `main.js`, first climb-screen template, manifest, and license.
- Added max-gradient tracking, debug fixes, simulator-only button behaviour, a 5-second update interval, and early UI polish (title, category font size).

