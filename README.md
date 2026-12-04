# Model gallery

A static website comparing native `<model>` rendering with Three.js:

- **GLB gallery** (`index.html`): all 46 GLB files from
  `/Users/cabanier/local/three.js/examples/models/gltf`.
- **STL gallery** (`stl.html`): 24 unchanged STL files downloaded from Trimesh,
  Three.js, and the official 3DBenchy repository. Examples range from 12 to 225,706
  triangles and include ASCII and binary STL, primitives, CAD and robotics parts,
  multiple solids, a teapot, a color extension sample, and a boat benchmark.

## Run

```sh
cd /Users/cabanier/local/model-gallery
python3 serve.py 8080 --bind 127.0.0.1
```

Open **http://localhost:8080** for GLB or **http://localhost:8080/stl.html** for STL.
No package installation or internet connection is needed. The format links switch
between the two pages.

Use the included server so STL responses have `Content-Type: model/stl`. Python's
default HTTP server on macOS can identify `.stl` as a certificate trust list
(`application/vnd.ms-pki.stl`), which can prevent native model loading. For another
server, configure `.stl` / `.STL` as `model/stl` and `.glb` as `model/gltf-binary`.

Choose an asset from the dropdown, or enable **Cycle all models**. Both views load the
same source file. Once both finish loading, the model is displayed for five seconds before
advancing. The collection loops back to the first model after the last. Selecting a
model manually while cycling resets its display interval; switching cycling off
keeps the current model. Failed assets show a message and cycling continues. Loads
time out after ten seconds; an independent advancement timer also prevents a stalled
renderer from blocking the sequence. Cycling resumes when a background tab becomes
visible again.

Both models spin around their vertical axis, completing a full turn every five
seconds. Rotation starts together after loading; enabling automatic cycling restarts
the turn so each displayed model completes one rotation before advancing. Manual
selection also starts a fresh turn. The models keep spinning when cycling is off.
The Three.js view supports dragging to orbit and scrolling to zoom.

The left view uses the native `<model>` element with `autoplay` and `loop`. It first
uses `stagemode="orbit"` to fit the model, then switches to `none` so script can rotate
`entityTransform` around the bounding-box center. The fit adjusts when the viewport
resizes. It needs a browser with native model support enabled and a secure context
(localhost qualifies). If native support is unavailable, the Three.js view still works.
Some GLB extensions may be unsupported by a particular native implementation.
The STL page additionally requires native STL support; it passes the original STL
URL directly to `<model src="…">` without converting it to GLB.

Both views use the same brighter Royal Esplanade daylight JPEG for environment lighting
and reflections. The native view sets `environmentMap` and waits for
`environmentMapReady`; Three.js generates a filtered environment texture from the
same image. Cycling waits for the environment lighting as well as the models.

The right view uses the bundled local Three.js build, image-based lighting, orbit
controls, and the first animation clip when available. Draco, Meshopt, and Basis/KTX2
decoders are bundled locally. Browser AVIF and WebP support is required for assets
using those texture formats. Each renderer chooses its own camera fit and processes
the shared environment image using its own rendering pipeline.

For STL, the Three.js view uses the locally bundled `STLLoader`, preserves the
original triangles and orientation, and derives face normals for lighting. It uses
a neutral, double-sided material; Magics binary STL colors and alpha are honored
when present. STL does not define a standard material, units, or up axis, so native
and Three.js appearances can differ. The dropdown is sorted by triangle count;
the footer shows encoding, triangle count, file size, source, and license links.
Complexity labels are Low below 1,000 triangles, Medium below 20,000, and High
from 20,000 upward. [Collection credits and licenses](models/stl/README.md) include
revision-pinned online sources for every file.

## Files

- `index.html`, `stl.html`, `styles.css`, `app.js`: both interfaces and shared cycling logic.
- `three-viewer.js`: GLB/STL loading, Three.js rendering, and model cleanup.
- `serve.py`: local HTTP server with explicit model MIME types.
- `native-rotation.js`: native model rotation and fitting after resize.
- `environment.js`, `environment/`: shared environment-map URL and equirectangular images.
- `models.json`: the complete collection, sorted by name.
- `models/`: unchanged copies of the source GLBs, preserving relative paths.
- `stl-models.json`, `models/stl/`: 24 STL assets, triangle counts, SHA-256 hashes,
  online source links, and license notices.
- `vendor/three/`: the local Three.js build, required addons, decoders, and license.
  The STL addon comes from the compatible
  [Three.js r186 loader](https://github.com/mrdoob/three.js/blob/r186/examples/jsm/loaders/STLLoader.js).

Source collection: [Three.js glTF examples](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf).

## Cycling checks

```sh
node --experimental-vm-modules --test test/*.test.mjs
```

These checks use a simulated clock and renderers to cover repeated full-collection
loops, stalled loads, rendering and cleanup errors, and cycling controls.
STL checks parse every downloaded asset with the actual Three.js loader and verify
its recorded size, hash, triangle count, finite geometry, and color extension.
An HTTP check also exercises the loader's integration with the bundled Three.js
build for both ASCII and binary STL.
