// Rebuild the local Three WebGPU bundle. Run from proyecto/ after installing
// three@0.188.0 and esbuild@0.28.2 in a scratch directory with npm install --prefix.
// node tools/estaciones/vendor.mjs /path/to/scratch
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const base=path.resolve(process.argv[2]||process.cwd());
const output=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../dist/estaciones/vendor');
const require=createRequire(path.join(base,'package.json'));
const {build,version}=require('esbuild');
const three=path.resolve(path.dirname(require.resolve('three/webgpu')),'..');
const pkg=JSON.parse(await fs.readFile(path.join(three,'package.json'),'utf8'));
assert.equal(pkg.version,'0.188.0');
assert.equal(version,'0.28.2');
const api=`
  WebGPURenderer, Scene, Group, Object3D, PerspectiveCamera, OrthographicCamera,
  HemisphereLight, DirectionalLight, AmbientLight, PointLight, SpotLight, Fog, FogExp2,
  Mesh, InstancedMesh, Sprite, SpriteMaterial, MeshStandardMaterial, MeshBasicMaterial,
  MeshLambertMaterial, MeshPhongMaterial, MeshPhysicalMaterial, ShadowMaterial,
  BoxGeometry, PlaneGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, CircleGeometry,
  RingGeometry, IcosahedronGeometry, TubeGeometry, CatmullRomCurve3, LineCurve3, ShapeUtils,
  BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, BufferAttribute,
  InstancedBufferAttribute, DynamicDrawUsage, Color, Vector2, Vector3, Vector4, Plane, Matrix4,
  Quaternion, Euler, Box3, Frustum, Raycaster, MathUtils, CanvasTexture, TextureLoader,
  DataTexture, RGBAFormat, UnsignedByteType, RepeatWrapping, ClampToEdgeWrapping, LinearFilter,
  SRGBColorSpace, LinearSRGBColorSpace, EquirectangularReflectionMapping, PMREMGenerator,
  ACESFilmicToneMapping, AgXToneMapping, NoToneMapping, NeutralToneMapping, FrontSide,
  DoubleSide, BackSide, AdditiveBlending, NormalBlending, BasicShadowMap, PCFShadowMap,
  VSMShadowMap, REVISION
`;
await fs.mkdir(output,{recursive:true});
await fs.copyFile(path.join(three,'LICENSE'),path.join(output,'THREE-LICENSE.txt'));
await build({
  stdin:{contents:`export { ${api} } from 'three/webgpu'; export { HDRLoader } from 'three/addons/loaders/HDRLoader.js';`,resolveDir:base,loader:'js'},
  outfile:path.join(output,'three.js'),bundle:true,minify:true,format:'esm',target:'es2022',
  // WebGPU changed the optional texture swizzle descriptor from a dictionary
  // to a string. r188 declares an identity swizzle even though it never
  // changes it. Omitting that default is equivalent on both API revisions.
  plugins:[{name:'identity-view',setup(b){
    b.onLoad({filter:/three\.webgpu\.js$/}, async ({path:filename})=>{
      const source=await fs.readFile(filename,'utf8');
      const assignment="this.swizzle = 'rgba';";
      assert.equal(source.split(assignment).length-1,2);
      return {contents:source.replaceAll(assignment,''),loader:'js'};
    });
  }}],
  banner:{js:`/* Three.js ${pkg.version} • MIT • see THREE-LICENSE.txt */`},legalComments:'none'
});
