// Ningún módulo puede usar un nombre que no existe: el fallo solo saltaría al pulsar el botón.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const raiz=fileURLToPath(new URL('../../../',import.meta.url));
const hay=spawnSync('eslint',['--version']).status===0;
test('Ningún módulo usa nombres sin declarar',{skip:!hay&&'eslint no está instalado'},()=>{
  const r=spawnSync('eslint',['-c','tools/sin-definir.config.mjs','dist/red','dist/estaciones','dist/complementos','--ignore-pattern','**/vendor/**'],{cwd:raiz,encoding:'utf8',maxBuffer:1e8});
  assert.equal(r.status,0,r.stdout.slice(0,3000)+r.stderr.slice(0,500));
});
