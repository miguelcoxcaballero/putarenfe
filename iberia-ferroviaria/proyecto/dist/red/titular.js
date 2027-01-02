// Las noticias nuevas salen en la tableta, con El Raíl abierto por su página. Aquí se elige cuáles:
// si el calendario corre mucho solo avisan las de más peso y el resto espera en el periódico.
import {avisa} from './tableta.js';
const cuenta=a=>+String(a.id).slice(1)||0;

export class Titulares {
  constructor(g){this.g=g;this.visto=null}
  // Al abrir una partida, lo ya publicado no vuelve a salir.
  empieza(s){this.visto=s?.nextNews??0}
  recoge(){
    const s=this.g.s;if(!s)return;
    if(this.visto===null){this.visto=s.nextNews;return}
    if(s.nextNews<=this.visto)return;
    const nuevas=s.press.filter(a=>cuenta(a)>=this.visto&&!a.read&&!a.brand);this.visto=s.nextNews;
    // Sin trenes no hay cuentas que dar.
    const a=nuevas.filter(q=>(q.topic||q.section)!=='Resultados'||s.services?.length).sort((x,y)=>y.weight-x.weight)[0];
    if(a&&this.activo())avisa(this.g,'noticia',a);
  }
  activo(){return this.g.pref.titulares!==false}
}
