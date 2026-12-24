# Project rules

Every agent reads these before it starts, and names the ones that applied in its report. Each rule is a mistake that was already caught once. Keep the list short: when new feedback fits a rule, sharpen that rule instead of adding another.

## Every piece of work

### R1. Look at the result before you report it

Open the file, the screen or the render and compare it with the brief. A log that says it worked is not a look.

### R2. Fix the whole family, not the one spot

When a note names one instance of a problem, check everything built the same way and fix all of it. Say in the report what else you checked.

### R3. Follow the notes that are already there

Read the open notes in Planning/feedback/notes.md for what you are about to change. A fix that breaks an older fix counts as not done.

### R4. Leave nothing behind

Delete your scratch files, old versions and test renders before you report. Git keeps the history.

### R11. Check once, and only what you changed

Run the checks that read what you changed, not all of them. The same check on the same code says the same thing, so do not run it again. The full check runs once, where the pieces are put together.

### R12. One piece of work, then stop

A brief is one thing that takes about an hour. Build it, look at it, report it and stop. Do not stay open to wait for a check or for another agent. What you found beside it goes into the report as one line.

## Models

### R5. Nothing floats and nothing flickers

Every part touches what holds it up. Two surfaces never share the same plane: sink one in or lift it out by at least half a millimeter.

### R6. Build to real sizes

One unit is one meter. Look up how big the real thing is and write the size in the build script.

### R7. Name every part

A part's name says what it is, such as Lid or Latch. Notes and game code both point at parts by name.

### R8. Stay under the triangle budget

The budget for each kind of asset is in hub.config.json. Spend triangles on the outline and on what the player gets close to.

## Screens

### R9. Check the smallest phone first

Every screen works on the smallest device in the UI playground before it is ready. Nothing is cut off, and nothing covers what the player has to touch.

### R10. Text on a phone is at least 12 pixels, and buttons at least 44

Measure them on the device, not in the design file.
