# Blender assets for Aftermath3D

Needs Blender 3.6 or newer (free, blender.org). Run these from the repo root, in a terminal.

## Modern house (matches the reference render)
```
blender -b -P blender/build_modern_house.py                  # writes public/models/house-modern.glb
blender -b -P blender/build_modern_house.py -- --render      # also writes public/img/modern-house.png (Cycles, slow on CPU)
```
## Roofed house kit used by the neighborhood scene
```
blender -b -P blender/build_house_kit.py                     # writes public/models/house-kit.glb
```
If `blender` is not recognised, use its full path, for example:
- Windows: `"C:\Program Files\Blender Foundation\Blender 4.2\blender.exe" -b -P blender/build_modern_house.py`
- Mac: `/Applications/Blender.app/Contents/MacOS/Blender -b -P blender/build_modern_house.py`

Then add the generated files to the repo (`public/models/*.glb`, `public/img/*.png`) and push. Visit `/showcase` on the site to see them.
These scripts have not been run by me. If one errors, send me the traceback (and the render) and I will fix it.
