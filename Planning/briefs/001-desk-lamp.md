---
title: Model the desk lamp in four parts
agent: chatgpt
lane: models
status: held
---

Model the desk lamp a customer brings in, in the same way as `assets/toolbox`.

## Build

- A script at `assets/desk-lamp/build.py` that makes the whole lamp, run through `tools/blender.mjs`.
- Four named parts that come apart in this order: Base, Switch, Arm, Shade.
- Real size: about 42 centimeters tall. No more than 8,000 triangles.
- Two files, `desk-lamp-whole.glb` and `desk-lamp-apart.glb`, and a render called `preview.png`.
- An `asset.json` with the id `desk-lamp`, in the category Props.

## Done when

The lamp shows in Asset review with both files, every part is named, nothing floats, and you have looked at the render yourself.
