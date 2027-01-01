import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SONGS} from '../../../dist/red/repertorio.js';
import {nextSong} from '../../../dist/red/album.js';
test('La página pide antes que nada la misma pieza con la que abre el álbum',()=>{
  const html=readFileSync(new URL('../../../../index.html',import.meta.url),'utf8');
  const s=nextSong(null,'auto','estacion');
  assert.ok(SONGS.includes(s)&&html.includes('assets/musica/'+s.id+'.mp3?v='+s.version),s.id+' '+s.version);
});
