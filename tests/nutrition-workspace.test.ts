import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import data from '../lib/nutrition/ciqual-2025.json';
import {alimentsCiqual,chercherAliments,foodById,groupesCiqual} from '../lib/nutrition/ciqual';
import {foodPhotos,photoAliment} from '../lib/nutrition/photos';
import {activerEspaceCompte} from '../lib/storage';
import {basculerFavori,choisirRecent,emptyPreferences,enregistrerPreferences,lirePreferences,normaliserPreferences,NUTRITION_PREFS_KEY} from '../lib/nutrition/preferences';
import {ajouterAliment,modifierPortion,retirerAliment,totalRepas,type MealLine} from '../lib/nutrition/meal';
test('les 3484 valeurs et libellés nutritionnels sont strictement préservés',()=>{const baseline=data.foods.map(({id,nom,glucidesPour100g,valeurSource})=>({id,nom,glucidesPour100g,valeurSource}));assert.equal(createHash('sha256').update(JSON.stringify(baseline)).digest('hex'),'726dc4de8b9e97f874afefb5260a3a4d4bd2f193088c93ca55c5d3963ed54b0e');});
test('catégories officielles, accents, préparation et filtres personnels se combinent',()=>{for(const groupe of groupesCiqual){const r=chercherAliments('',{groupe});assert.ok(r.total>0);assert.ok(r.foods.every(f=>f.groupe===groupe));}assert.deepEqual(chercherAliments('PÂTES'),chercherAliments('pates'));assert.ok(chercherAliments('riz',{etat:'Cuit'}).foods.every(f=>f.etat==='Cuit'));assert.equal(chercherAliments('introuvablezzz').total,0);assert.equal(chercherAliments('',{ids:[]}).total,0);assert.deepEqual(chercherAliments('',{ids:['ciqual:9104','ciqual:9100']}).foods.map(f=>f.id),['ciqual:9104','ciqual:9100']);});
test('photos : fichiers JPEG légers et correspondances explicites sans repli approximatif',()=>{for(const p of foodPhotos){const f=foodById.get(p.foodId)!;assert.equal(f.nom,p.expectedName);assert.equal(photoAliment(f)?.src,p.src);const bytes=readFileSync('public'+p.src);assert.equal(bytes.readUInt16BE(0),0xffd8);assert.ok(bytes.length<=48000);assert.ok(p.author&&/^https:\/\/(creativecommons\.org|www\.gnu\.org|commons\.wikimedia\.org)\//.test(p.licenseUrl));}assert.equal(photoAliment(foodById.get('ciqual:9103')!),undefined);const apple=foodById.get('ciqual:13039')!;assert.equal(photoAliment({...apple,nom:'Pomme cuite'}),undefined);});
test('favoris et récents sont uniques, filtrés et limités à douze',()=>{let p=emptyPreferences();p=basculerFavori(p,'ciqual:9100');assert.deepEqual(p.favoris,['ciqual:9100']);p=basculerFavori(p,'ciqual:9100');assert.deepEqual(p.favoris,[]);for(const f of alimentsCiqual.slice(0,20))p=choisirRecent(p,f.id);assert.equal(p.recents.length,12);const id=p.recents[5];p=choisirRecent(p,id);assert.equal(p.recents[0],id);assert.equal(new Set(p.recents).size,12);assert.deepEqual(normaliserPreferences({version:1,favoris:['inconnu',id,id],recents:[]}).favoris,[id]);});
test('persistance, changement de compte et stockage corrompu sans écrasement',()=>{const map=new Map<string,string>();Object.defineProperty(globalThis,'window',{value:{dispatchEvent(){}},configurable:true});Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)},configurable:true});activerEspaceCompte('diabia:fiction-A');const p=choisirRecent(basculerFavori(emptyPreferences(),'ciqual:9104'),'ciqual:13005');assert.equal(enregistrerPreferences(p),true);assert.deepEqual(lirePreferences(),p);activerEspaceCompte('diabia:fiction-B');assert.deepEqual(lirePreferences(),emptyPreferences());assert.equal(enregistrerPreferences(basculerFavori(emptyPreferences(),'ciqual:9100')),true);activerEspaceCompte('diabia:fiction-A');assert.deepEqual(lirePreferences(),p);const key=[...map.keys()].find(k=>k.includes('fiction-A')&&k.endsWith(NUTRITION_PREFS_KEY))!;map.set(key,'{invalid');assert.equal(enregistrerPreferences(emptyPreferences()),false);assert.equal(map.get(key),'{invalid');});
test('sélection, modification, retrait, valeurs absentes et total arrondi après addition',()=>{let lines:MealLine[]=[];lines=ajouterAliment(lines,'ciqual:9104');lines=ajouterAliment(lines,'ciqual:9104');assert.equal(lines.length,1);lines=modifierPortion(lines,'ciqual:9104','150,5');assert.equal(totalRepas(lines),49.97);lines=ajouterAliment(lines,'ciqual:9100');assert.equal(totalRepas(lines),127.47);assert.equal(totalRepas(modifierPortion(lines,'ciqual:9100','-1')),null);assert.equal(totalRepas(modifierPortion(lines,'ciqual:9100','2001')),null);assert.equal(retirerAliment(lines,'ciqual:9100').length,1);assert.equal(totalRepas([{foodId:'ciqual:9100',grammes:'0.02'},{foodId:'ciqual:9104',grammes:'0.02'}]),0.02);const absent=alimentsCiqual.find(f=>f.glucidesPour100g===null)!;assert.equal(totalRepas([{foodId:absent.id,grammes:'100'}]),null);let many:MealLine[]=[];for(const f of alimentsCiqual.slice(0,25))many=ajouterAliment(many,f.id);assert.equal(many.length,20);assert.equal(ajouterAliment([], 'inconnu').length,0);});

test('le catalogue entier est consultable et les ligatures sont équivalentes', () => {
 const catalogue = chercherAliments('');
 assert.equal(catalogue.foods.length, 3484);
 const oeufs = chercherAliments('oeuf');
 assert.ok(oeufs.total > 0);
 assert.deepEqual(chercherAliments('œuf'), oeufs);
});

test('une étiquette corrige uniquement la ligne du repas', () => {
 const line = {foodId:'ciqual:9100', grammes:'150'};
 assert.equal(totalRepas([{...line, glucidesEtiquette:'20,5'}]), 30.75);
 assert.equal(totalRepas([{...line, glucidesEtiquette:'0'}]), 0);
 assert.equal(totalRepas([{...line, glucidesEtiquette:''}]), totalRepas([line]));
 for (const value of ['-1','101','NaN']) {
  assert.equal(totalRepas([{...line, glucidesEtiquette:value}]), null);
 }
});
