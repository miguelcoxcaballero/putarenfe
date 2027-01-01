from pathlib import Path
import os,sys
r=Path(os.environ['R'])/'dist/red'
out=r if '--instalar' in sys.argv else Path.cwd()
p=r/'empresa.js'
s=p.read_text()
a=s.index('function compare(g,id')
b=s.index('function buy(g,id)',a)
s=s[:a]+Path('galeria.js').read_text()+s[b:]
s=s.replace(',newBrand,brandImage}', '}')
s=s.replace("btn('compare-fleet','Libreas','palette'", "btn('compare-fleet','Taller 3D','box'")
s=s.replace("  if(!finished)return;\n  if(el.dataset.compare!==undefined){compare(g,value);return true}", """  if(el.dataset.curtain!==undefined){
    const value=clamp(Number(el.value),0,100);
    el.parentElement.style.setProperty('--cut',value+'%');
    el.setAttribute('aria-valuetext',`${value} % de 2026 y ${100-value} % de 2027`);
    return true;
  }
  if(!finished)return;
  if(el.dataset.compare!==undefined){
    const mode=el.closest('[data-gallery]')?.dataset.gallery;
    compare(g,value,mode);return true;
  }""")
if "'plate-mode':" not in s:s=s.replace("  'compare-fleet':", """  'plate-mode':(g,key)=>{
    const [id,mode]=key.split('|');compare(g,id,mode);
  },
  'compare-fleet':""")
if 'backToGallery:' not in s:
 s=s.replace("    return visit(g,'','home',{model,date:day,product:", """    const mode=$('[data-gallery]')?.dataset.gallery||'pair';
    const split=$('[data-curtain]')?.valueAsNumber??50;
    return visit(g,'','home',{model,date:day,backToGallery:()=>{
      compare(g,model,mode);
      const curtain=$('[data-curtain]');
      if(curtain){curtain.value=split;curtain.dispatchEvent(new Event('input',{bubbles:true}))}
    },product:""")
# Mantener el taller y los datos del vehículo a la vista en la ficha grande.
s=s.replace("const trainCards=(g,list)=>galeria(list.map(m=>{","const trainCards=(g,list)=>galeria(list.map((m,i)=>{")
s=s.replace("m.photo,g.s.date,m.name,'',true),marca:num(m.speed)","m.photo,g.s.date,m.name,'',i<4),marca:num(m.speed)")
a=s.index("function model(g,")
b=s.index("// Se conservan las dos tomas",a)
z=s[a:b]
cta="""${btn('compare-fleet','Comparar libreas de 2026 y 2027','palette',id,'wide')}"""
z=z.replace(cta,'')
z=z.replace("""<div class="stack">${content.join('')}</div>""","""<div class="model-layout">
      <div class="stack model-feature">${content[0]}"""+cta+"""</div>
      <div class="stack">${content.slice(1).join('')}</div>
    </div>""")
assert z.count(cta)==1 and 'model-layout' in z
s=s[:a]+z+s[b:]
(out/'empresa.js').write_text(s)
p=r/'paradas.js'
s=p.read_text()
if 'train?.backToGallery' not in s:
 s=s.replace("    g.updateMarkers();g.audio?.exitStation?.();", """    g.updateMarkers();g.audio?.exitStation?.();
    if(train?.backToGallery&&!back.depart&&g.ready)train.backToGallery();""")
 s=s.replace("const act=(action,key)=>{close();return g.run", "const act=(action,key)=>{close({depart:true});return g.run")
(out/'paradas.js').write_text(s)
css=(r/'paneles.css').read_text()
if '/* El borde móvil' not in css:
 a=css.index('.compare-fleet{display:grid')
 b=css.index('\n',css.index('.compare-fleet figcaption',a))
 css=css[:a]+Path('galeria.css').read_text().rstrip()+css[b:]
 css=css.replace('.train-strip{position:relative;', '.train-strip{aspect-ratio:3/2;position:relative;')
(out/'paneles.css').write_text(css)
# Al visitar la ficha en 3D y al superponer pinturas, usar siempre el original.
p=out/'empresa.js'
s=p.read_text()
s=s.replace("m.photo,g.s.date,m.name,'',i<4)","m.photo,g.s.date,m.name,'',i<4,true)")
p.write_text(s)
p=r/'trenespop.js'
s=p.read_text()
a=s.index('const foto=')
b=s.index('\n',a)
s=s[:a]+"""const foto=(g,a,grande=false)=>g.photos.image(a.foto?'rescate/tren-'+a.foto:'train-photos/'+a.m.photo,
  g.s.date,titulo(a),'',grande,!grande);"""+s[b:]
s=s.replace("m.photo,s.date,m.name)","m.photo,s.date,m.name,'',false,true)")
(out/'trenespop.js').write_text(s)
p=r/'ui.js'
s=p.read_text()
a=s.index('  image(id,day,alt,')
b=s.index('\n  }',a)
s=s[:a]+'''  image(id,day,alt,cls='',eager=false,card=false){
    const row=this.items.get(id),mini=row?.[newBrand(day)?'mini2027':'mini'];
    const src=card&&mini?file(mini.url):this.url(id,day);
    // El inventario ya incluye el primer encuadre. Así la tarjeta puede
    // ocupar su sitio antes de que llegue la lámina de la edición elegida.
    const preview=mini&&/^[a-zA-Z0-9+/=]+$/.test(mini.sample)?
      ` style="background:center/cover no-repeat url(data:image/webp;base64,${mini.sample})"`:'';
    return `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" data-fallback="yes" loading="${eager?'eager':'lazy'}" decoding="async"${preview}>`;'''+s[b:]
(out/'ui.js').write_text(s)
