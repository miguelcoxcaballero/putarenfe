// Membership is by image, not by rolling-stock class alone. Keep the two
// derivatives of each scene linked even if an old saved game opens the scene.
const catalogue={
  ave:['100','103','106','106v','112','future','etr1000','euroduplex'],
  avant:['104','114'],
  avlo:['106avlo'],
  intercity:['120','130','334','730'],
  mercancias:['253','333'],
  regional:['2400','2700','3600','440','449','592','594','599'],
  cercanias:['402','446','450','452','465']
};
const events={
  intercity:['tech-bimodo','tren-dorfler'],
  cercanias:['fin-derrota','impago','tech-regulacion'],
  ave:['fin-victoria','mega-estacion','mega-mediterraneo','mega-taller','tech-app','tren-bcbb'],
  regional:[
    'autobus-aume','autobus-tenfe','autobus-tenfe-rescate',
    'etapa-s1','etapa-s2','etapa-s5','evento-averia','evento-nevada','evento-tuneles','hito',
    'portada-rescate','tech-contrato','tech-predictivo','tech-segunda',
    'territorio-extremadura','viajeros-tirados'
  ]
};
export const livery2027 = new Map(
  [['train-photos',catalogue],['rescate',events]].flatMap(([family,groups])=>
    Object.entries(groups).flatMap(([key,models])=>models.map(model=>[family+'/'+model,key])))
);
for(const expression of ['happy','angry','worried','proud','surprised','disappointed','determined']) {
  livery2027.set('portraits/workshop/'+expression,'ave');
}
