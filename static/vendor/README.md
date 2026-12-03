# Vendored libraries

Kept in the game's own files so the page makes no outside request and needs no build step.

| File | Library | Version | Licence | Source |
|---|---|---|---|---|
| `three.module.min.js` | three.js | 0.170.0 | MIT (`three.LICENSE.txt`) | `build/three.module.min.js` from the npm package `three-0.170.0.tgz`, checked against the registry's sha512 integrity |
| `three-addons/postprocessing/` and `three-addons/shaders/` | three.js add-ons: `EffectComposer`, `Pass`, `RenderPass`, `ShaderPass`, `MaskPass`, `UnrealBloomPass`, `OutputPass`, `CopyShader`, `LuminosityHighPassShader` and `OutputShader` | 0.170.0 | MIT (`three.LICENSE.txt`) | `examples/jsm/` from the same package, with one change, below |

The add-ons import `three` by its bare name, which a browser can only resolve through an import map. So each add-on's
`from 'three';` is rewritten to the vendored file, by a relative path so the game works at any address, and nothing
else is changed:

    sed "s#from 'three';#from '../../three.module.min.js';#" package/examples/jsm/<file> > three-addons/<file>

To update: download the new package from the npm registry, check its integrity, copy the same files (rewriting the
add-ons' import as above), and note the new version here. Don't edit the files by hand.
