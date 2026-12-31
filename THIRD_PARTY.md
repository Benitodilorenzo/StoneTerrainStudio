# Libraries and material sources

Original Stone & Terrain Studio code is available under the [MIT license](LICENSE). The following libraries retain their own copyright notices. The build embeds their license texts in the offline HTML.

## Runtime

| Component | Source and license | Role |
| --- | --- | --- |
| Three.js 0.187.0 | [Upstream](https://github.com/mrdoob/three.js) · [MIT](THREE-LICENSE.txt) | Scene graph, WebGPU, TSL materials, OrbitControls, HDR lighting, geometry tools and OBJ export |
| GeoloJS 0.4.0 | [Pinned source](https://github.com/maxliebscher/GeoloJS/tree/d38f4ffe668a8fba8365d0889eda968bedc059d1) · [MIT](geolo/LICENSE) · [Changes](geolo/SOURCE.md) | Five geometry modules for generating and fracturing rocks |
| meshoptimizer 1.1 | [Upstream](https://github.com/zeux/meshoptimizer) · [MIT](MESHOPT-LICENSE.md) | Embedded WebAssembly simplifier from the Three.js add-ons for distant mesh sections |
| fflate 0.8.3 | [Upstream](https://github.com/101arrowz/fflate) · [MIT](FFLATE-LICENSE.txt) | View atlas import and export, offline ZIP packaging |

## Development tools

[esbuild](https://github.com/evanw/esbuild) 0.28.2 bundles the application and templates. [Playwright](https://github.com/microsoft/playwright) 1.66.0 runs local Chrome for browser checks and CLI rendering. The offline HTML excludes the development tools and browser. See `package-lock.json` for pinned dependencies.

## Assets

The included material maps and [Forest Slope](https://polyhaven.com/a/forest_slope) environment come from [Poly Haven](https://polyhaven.com/license) and [ambientCG Moss 001](https://ambientcg.com/view?id=Moss001). The asset files are [CC0](https://creativecommons.org/publicdomain/zero/1.0/). See the [ambientCG license](https://docs.ambientcg.com/license/) and the linked Poly Haven terms.

The [media manifest](medien.json) lists packaged files. [Rock source metadata](Steinquellen.json) records selected materials. Poly Haven filenames begin with the asset ID followed by a hyphen.

The gallery contains local editor captures and comparisons. Imported masks, external designs and additional assets retain their respective rights.
