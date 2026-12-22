"""Runs before every build: Cycles renders on the graphics card, not the processor.

Blender in the background uses the processor for Cycles unless it is told
otherwise, which is slow and holds up everything else on the computer. Pass
--cpu to tools/blender.mjs to skip this.
"""
import bpy
from bpy.app.handlers import persistent


def _find_card():
    addon = bpy.context.preferences.addons.get('cycles')
    if not addon:
        return False
    prefs = addon.preferences
    for kind in ('METAL', 'OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
        except Exception:
            continue
        cards = [d for d in prefs.devices if d.type == kind]
        if cards:
            for device in prefs.devices:
                device.use = device.type == kind
            return True
    return False


_CARD = _find_card()


@persistent
def _use_card(scene, *_):
    if _CARD and scene.render.engine == 'CYCLES':
        scene.cycles.device = 'GPU'


bpy.app.handlers.render_pre.append(_use_card)
