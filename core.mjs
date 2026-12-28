// StockDiff — reconciliation of inventory snapshots. Pure functions, no I/O.
export const STATUSES=Object.freeze({MATCH:'CONFORME',SHORT:'MANQUANT',OVER:'EXCEDENT',UNCOUNTED:'NON_COMPTE',UNKNOWN:'HORS_REFERENTIEL',UNIT:'UNITE_INCOMPATIBLE'});
export function parseCSV(text,delimiter=';',required=[],withHeaders=false){
 if(typeof text!=='string'||text.length>5_000_000)throw Error('CSV vide ou supérieur à 5 Mo.');
 if(![';',',','\t'].includes(delimiter))throw Error('Séparateur invalide.');
 text=text.replace(/^\uFEFF/,'');
 let rows=[],row=[],cell='',quoted=false,closed=false;
 const pushCell=()=>{if(cell.length>10000)throw Error('Cellule trop longue.');row.push(cell);cell='';closed=false};
 const pushRow=()=>{pushCell();if(row.some(x=>x.trim()!==''))rows.push(row);row=[];if(rows.length>10001)throw Error('Maximum 10 000 lignes de données.')};
 for(let i=0;i<text.length;i++){
  let c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else cell+=c;continue}
  if(closed&&![delimiter,'\r','\n'].includes(c))throw Error('Caractère après guillemet fermant, ligne '+(rows.length+1));
  if(c==='"'){if(cell.length)throw Error('Guillemet mal placé.');quoted=true}
  else if(c===delimiter)pushCell();
  else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow()}
  else cell+=c;
 }
 if(quoted)throw Error('Champ entre guillemets non fermé.');
 if(row.length||cell.length||closed)pushRow();
 if(!rows.length)throw Error('CSV vide.');
 const headers=rows.shift().map(x=>x.trim().toLowerCase().normalize('NFC'));
 if(headers.some(x=>!x)||new Set(headers).size!==headers.length)throw Error('En-têtes vides ou dupliqués.');
 if(required.some(h=>!headers.includes(h)))throw Error('En-tête obligatoire manquant : '+required.filter(h=>!headers.includes(h)).join(', '));
 const records=rows.map((vals,i)=>{if(vals.length!==headers.length)throw Error('Nombre de colonnes incorrect à la ligne '+(i+2));return Object.fromEntries(headers.map((h,j)=>[h,vals[j]]))});
 return withHeaders?{headers,records}:records;
}
export function scaledQuantity(raw){
 const s=String(raw??'').trim();if(!/^\d{1,9}(?:[.,]\d{1,3})?$/.test(s))throw Error('Quantité non négative requise (max. 3 décimales, sans séparateur de milliers).');
 const [n,f='']=s.replace(',','.').split('.');return BigInt(n)*1000n+BigInt(f.padEnd(3,'0'));
}
export function formatScaled(x){
 if(x===null||x===undefined)return '';
 const neg=x<0n;x=neg?-x:x;const frac=String(x%1000n).padStart(3,'0').replace(/0+$/,'');
 return (neg?'-':'')+String(x/1000n)+(frac?'.'+frac:'');
}
function cost(raw){
 const s=String(raw??'').trim();if(!s)return null;if(!/^\d{1,10}$/.test(s))throw Error('Coût unitaire FCFA entier non négatif requis.');return BigInt(s)
}
const id=(x,label)=>{x=String(x??'').trim().normalize('NFC');if(!x||x.length>150||/[\u0000-\u001f]/.test(x))throw Error(label+' obligatoire, 150 caractères maximum.');return x};
const key=(sku,location)=>JSON.stringify([sku,location]);
function validated(rows,kind,allowBlank=false){
 if(!Array.isArray(rows)||rows.length>10000)throw Error('Liste de lignes invalide.');
 let map=new Map();
 rows.forEach((row,i)=>{
  let sku,location,unit,qty,c;
  try{sku=id(row.sku,'SKU');location=id(row.emplacement,'Emplacement');unit=id(row.unite,'Unité');qty=allowBlank&&kind==='Comptage physique'&&String(row.quantite??'').trim()===''?null:scaledQuantity(row.quantite);c=kind==='Stock théorique'?cost(row.cout_unitaire_fcfa):null}
  catch(e){throw Error(kind+' ligne '+(i+2)+' : '+e.message)}
  let k=key(sku,location);
  if(map.has(k))throw Error(kind+' ligne '+(i+2)+' : doublon SKU/emplacement '+sku+' / '+location+'. Agréger ou corriger explicitement avant rapprochement.');
  map.set(k,{sku,location,unit,qty,cost:c});
 });
 return map
}
export function reconcile(theoretical,counted,{allowBlank=false}={}){
 const t=validated(theoretical,'Stock théorique'),p=validated(counted,'Comptage physique',allowBlank);
 const lines=[];let knownValue=0n,valued=0,unvalued=0;const counts=Object.fromEntries(Object.values(STATUSES).map(s=>[s,0]));
 for(const k of new Set([...t.keys(),...p.keys()])){
  const a=t.get(k),b=p.get(k);let status,delta=null,value=null;
  if(!b)status=STATUSES.UNCOUNTED;
  else if(!a)status=STATUSES.UNKNOWN;
  else if(a.unit!==b.unit)status=STATUSES.UNIT;
  else if(b.qty===null)status=STATUSES.UNCOUNTED;
  else{delta=b.qty-a.qty;status=delta===0n?STATUSES.MATCH:delta<0n?STATUSES.SHORT:STATUSES.OVER;
   if(a.cost!==null){value=delta*a.cost;knownValue+=value;valued++}else unvalued++;
  }
  counts[status]++;
  lines.push({sku:(a||b).sku,emplacement:(a||b).location,unite_theorique:a?.unit??'',unite_physique:b?.unit??'',theorique:a?formatScaled(a.qty):'',physique:b?formatScaled(b.qty):'',ecart:formatScaled(delta),statut:status,ecart_valeur_fcfa:formatScaled(value)});
 }
 return {lines,summary:{total:lines.length,counts,valorisation_connue_fcfa:formatScaled(knownValue),lignes_valorisees:valued,lignes_comparables_sans_cout:unvalued,lignes_non_comparables:counts.NON_COMPTE+counts.HORS_REFERENTIEL+counts.UNITE_INCOMPATIBLE,...auditSummary(lines)},transfers:transferHypotheses(lines)}
}
function quote(s){return '"'+String(s??'').replace(/"/g,'""')+'"'}
const textCell=s=>quote(/^[\s\uFEFF]*[=+\-@]/.test(String(s??''))?"'"+s:s);
export function exportCSV(lines){
 const keys=['sku','emplacement','unite_theorique','unite_physique','theorique','physique','ecart','statut','ecart_valeur_fcfa'];
 const numbers=new Set(['theorique','physique','ecart','ecart_valeur_fcfa']);
 return '\uFEFF'+keys.join(';')+'\r\n'+lines.map(r=>keys.map(k=>numbers.has(k)&&/^(?:-?\d+(?:\.\d{1,3})?)?$/.test(String(r[k]??''))?quote(r[k]):textCell(r[k])).join(';')).join('\r\n')+'\r\n'
}
export function reconcileCSV(a,b,delimiter=';'){
 const required=['sku','emplacement','unite','quantite'];return reconcile(parseCSV(a,delimiter,required),parseCSV(b,delimiter,required))
}

// Explicit import mapping and audit tools. No inferred or automatic stock corrections.
export const REQUIRED_FIELDS=Object.freeze(['sku','emplacement','unite','quantite']);
export function inspectCSV(text,delimiter=';'){
 return parseCSV(text,delimiter,[],true);
}
export function mappedRows(text,delimiter=';',mapping={},isTheoretical=false){
 const {headers,records}=inspectCSV(text,delimiter);
 const fields=[...REQUIRED_FIELDS,...(isTheoretical?['cout_unitaire_fcfa']:[])];
 const canonical=Object.fromEntries(fields.map(f=>[f,Object.hasOwn(mapping,f)?mapping[f]:headers.includes(f)?f:'']));
 if(REQUIRED_FIELDS.some(f=>!canonical[f]))throw Error('Associez les quatre colonnes obligatoires.');
 const selected=Object.values(canonical).filter(Boolean);
 if(selected.some(h=>!headers.includes(h))||new Set(selected).size!==selected.length)throw Error('Colonnes absentes ou utilisées deux fois.');
 return records.map(r=>Object.fromEntries(fields.map(f=>[f,canonical[f]?r[canonical[f]]:''])));
}
const signedScaled=s=>{if(!/^-?\d+(?:\.\d{1,3})?$/.test(s))throw Error('Valeur interne invalide.');const [i,f='']=s.replace(/^-/, '').split('.');return (s.startsWith('-')?-1n:1n)*(BigInt(i)*1000n+BigInt(f.padEnd(3,'0')))};
export function auditSummary(lines){
 let shortage=0n,surplus=0n,theoretical=0,comparable=0;const locations=new Map();
 for(const l of lines){
  const ref=l.theorique!=='';const comp=l.ecart!=='';if(ref)theoretical++;if(comp)comparable++;
  let group=locations.get(l.emplacement);if(!group){group={emplacement:l.emplacement,referentiel:0,comparables:0,manquants:0,excedents:0,autres:0,pertes:0n,gains:0n};locations.set(l.emplacement,group)}
  if(ref)group.referentiel++;if(comp)group.comparables++;
  if(l.statut===STATUSES.SHORT)group.manquants++;else if(l.statut===STATUSES.OVER)group.excedents++;else if(l.statut!==STATUSES.MATCH)group.autres++;
  if(l.ecart_valeur_fcfa!==''){const n=signedScaled(l.ecart_valeur_fcfa);if(n<0n){shortage-=n;group.pertes-=n}else{surplus+=n;group.gains+=n}}
 }
 const top=lines.filter(l=>l.ecart_valeur_fcfa!==''&&l.ecart_valeur_fcfa!=='0').sort((a,b)=>{
  const x=signedScaled(a.ecart_valeur_fcfa),y=signedScaled(b.ecart_valeur_fcfa),aa=x<0n?-x:x,bb=y<0n?-y:y;return aa===bb?0:aa>bb?-1:1
 }).slice(0,10);
 return {lignes_referentiel:theoretical,lignes_comparables:comparable,couverture_pct:theoretical?Math.round(comparable*10000/theoretical)/100:null,manquants_connus_fcfa:formatScaled(shortage),excedents_connus_fcfa:formatScaled(surplus),ecarts_bruts_connus_fcfa:formatScaled(shortage+surplus),par_emplacement:[...locations.values()].map(g=>({...g,pertes:formatScaled(g.pertes),gains:formatScaled(g.gains)})),priorites_valorisees:top};
}
export function transferHypotheses(lines){
 const groups=new Map();
 for(const l of lines){
  if(![STATUSES.SHORT,STATUSES.OVER].includes(l.statut))continue;
  const abs=l.ecart.replace(/^-/,'');const k=JSON.stringify([l.sku,l.unite_theorique,abs]);let g=groups.get(k);
  if(!g){g={sku:l.sku,unite:l.unite_theorique,quantite:abs,origines:[],destinations:[]};groups.set(k,g)}
  (l.statut===STATUSES.SHORT?g.origines:g.destinations).push(l.emplacement)
 }
 return [...groups.values()].filter(g=>g.origines.length&&g.destinations.length).map(g=>({...g,statut:g.origines.length===1&&g.destinations.length===1?'HYPOTHESE_UNIQUE':'AMBIGUE'}));
}
function exportRows(fields,rows,numbers=[]){
 const n=new Set(numbers);
 return '\uFEFF'+fields.join(';')+'\r\n'+rows.map(r=>fields.map(k=>n.has(k)&&/^(?:-?\d+(?:\.\d{1,3})?)?$/.test(String(r[k]??''))?quote(r[k]):textCell(r[k])).join(';')).join('\r\n')+'\r\n'
}
function safeWorksheetIdentities(rows){
 if(rows.some(r=>['sku','emplacement','unite'].some(k=>/^[\s\uFEFF]*[=+\-@]/.test(String(r[k]??'')))))throw Error('Identifiant commençant par un caractère de formule : export de fiche refusé pour préserver les identifiants.');return rows;
}
export function blindCountCSV(theoretical,location=''){
 const t=validated(theoretical,'Stock théorique');
 return exportRows(REQUIRED_FIELDS,safeWorksheetIdentities([...t.values()].filter(x=>!location||x.location===location).map(x=>({sku:x.sku,emplacement:x.location,unite:x.unit,quantite:''}))),['quantite']);
}
export function recountCSV(lines,location=''){
 return exportRows(REQUIRED_FIELDS,safeWorksheetIdentities(lines.filter(l=>l.statut!==STATUSES.MATCH&&(!location||l.emplacement===location)).map(l=>({sku:l.sku,emplacement:l.emplacement,unite:l.unite_theorique||l.unite_physique,quantite:''}))),['quantite']);
}
export function proposalsCSV(lines){
 return exportRows(['sku','emplacement','unite','ecart_propose','statut','decision_superviseur','motif'],lines.filter(l=>[STATUSES.SHORT,STATUSES.OVER].includes(l.statut)).map(l=>({sku:l.sku,emplacement:l.emplacement,unite:l.unite_theorique,ecart_propose:l.ecart,statut:'A_VALIDER',decision_superviseur:'',motif:''})),['ecart_propose']);
}
export function cutoffStatus(snapshot,count){
 const valid=x=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 if((snapshot&&!valid(snapshot))||(count&&!valid(count)))throw Error('Date invalide.');
 if(!snapshot||!count)return 'DATES_NON_RENSEIGNEES';
 return snapshot===count?'MEME_JOUR_HEURES_NON_VERIFIEES':'DATES_DIFFERENTES_MOUVEMENTS_A_RAPPROCHER';
}
export async function sha256Bytes(bytes){
 if(!globalThis.crypto?.subtle)throw Error('SHA-256 indisponible dans ce navigateur.');
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
