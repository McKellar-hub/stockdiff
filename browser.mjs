import {createRequire} from 'node:module';
import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const cfg={headless:true};
if(process.env.STOCKDIFF_CHROMIUM)cfg.executablePath=process.env.STOCKDIFF_CHROMIUM;
else if(process.env.STOCKDIFF_CLOUD_CHROMIUM){const p=(await import(pathToFileURL(process.env.STOCKDIFF_CLOUD_CHROMIUM).href)).default;cfg.executablePath=await p.executablePath();cfg.args=p.args}
const browser=await chromium.launch(cfg),checks=[],errors=[],network=[];
function check(n,condition){assert(condition,n);checks.push(n);console.log('PASS',n)}
try{
 const p=await browser.newPage({viewport:{width:1200,height:900},deviceScaleFactor:1});
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
 await p.goto(pathToFileURL(path.resolve('index.html')).href);
 await p.locator('#compare').click();check('Empty input rejected',(await p.locator('#message').innerText()).includes('Sélectionnez'));
 await p.locator('#demo').click();check('Demo gives 7 rows',await p.locator('#body tr').count()===7);check('Net known -5000 FCFA',(await p.locator('#metrics').innerText()).includes('-5000'));check('One missing count distinguished',await p.locator('#body').getByText('Non compté',{exact:true}).count()===1);
 await p.screenshot({path:'demo-desktop.png',fullPage:true});
 await p.locator('#filter').selectOption('DIFF');check('Filter gives 6 anomalies',await p.locator('#body tr').count()===6);
 const downloading=p.waitForEvent('download');await p.locator('#download').click();const d=await downloading;const txt=await fs.readFile(await d.path(),'utf8');check('Export is full despite filter',txt.includes('SH-002')&&txt.includes('SH-007'));
 await p.locator('#reset').click();check('Reset removes old results',!(await p.locator('#results').isVisible()));
 await p.locator('#theoretical').setInputFiles(path.resolve('theorique.csv'));await p.locator('#physical').setInputFiles(path.resolve('physique.csv'));await p.locator('#compare').click();await p.waitForSelector('#results:not(.hide)');check('Both CSV inputs read locally',await p.locator('#body tr').count()===7);
 const buf=Buffer.from('sku;emplacement;unite;quantite\nX;A;piece;1\nX;A;piece;2');
 await p.locator('#physical').setInputFiles({name:'doublon.csv',mimeType:'text/csv',buffer:buf});await p.locator('#compare').click();await p.waitForFunction(()=>document.querySelector('#message').textContent.includes('doublon'));check('Duplicate refuses export',!(await p.locator('#results').isVisible()));
 await p.locator('#reset').click();
 const arbitrary=Buffer.from('reference;depot;mesure;stock;prix\nP;A;piece;5;100\nP;B;piece;5;100');
 const actual=Buffer.from('article;zone;unite;compte\nP;A;piece;2\nP;B;piece;8');
 await p.locator('#theoretical').setInputFiles({name:'stock.csv',mimeType:'text/csv',buffer:arbitrary});await p.locator('#physical').setInputFiles({name:'count.csv',mimeType:'text/csv',buffer:actual});
 await p.locator('#mapping').click();await p.waitForSelector('#mappingPanel:not(.hide)');
 for(const [side,fields] of Object.entries({theoretical:{sku:'reference',emplacement:'depot',unite:'mesure',quantite:'stock',cout_unitaire_fcfa:'prix'},physical:{sku:'article',emplacement:'zone',unite:'unite',quantite:'compte'}}))for(const [field,header] of Object.entries(fields))await p.getByLabel(side+' '+field,{exact:true}).selectOption(header);
 await p.locator('#snapshotDate').fill('2026-12-27');await p.locator('#countDate').fill('2026-12-28');await p.locator('#compare').click();await p.waitForSelector('#results:not(.hide)');
 check('Explicit mapping + exact offset detection',await p.locator('#body tr').count()===2&&(await p.locator('#transfers').innerText()).includes('HYPOTHESE_UNIQUE'));
 check('Cutoff warning',(await p.locator('#cutoff').innerText()).includes('DATES_DIFFERENTES'));
 const getDownload=async sel=>{const pending=p.waitForEvent('download');await p.locator(sel).click();return fs.readFile(await (await pending).path(),'utf8')};
 const blind=await getDownload('#blind');check('Blind file omits quantities and costs',!blind.includes('100')&&!blind.includes('5')&&blind.includes('quantite'));
 const recount=await getDownload('#recount');check('Recount contains both anomalies',recount.includes('"A"')&&recount.includes('"B"'));
 const proposed=await getDownload('#proposals');check('Proposals are pending only',proposed.includes('A_VALIDER')&&proposed.includes('"-3"'));
 const audit=JSON.parse(await getDownload('#manifest'));check('Audit input SHA-256 and mapping',audit.sha256?.theorique?.length===64&&audit.mapping.theoretical.sku==='reference'&&audit.summary.ecarts_bruts_connus_fcfa==='600');
 await p.locator('#demo').click();for(const width of [320,390,1200]){await p.setViewportSize({width,height:844});const dim=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);check('No page overflow '+width,dim[0]===dim[1])}
 await p.setViewportSize({width:390,height:844});await p.screenshot({path:'demo-mobile.png',fullPage:true});
 check('No JS errors',errors.length===0);check('No network',network.length===0);
 await fs.writeFile('browser-qa.json',JSON.stringify({status:'PASS',checks,errors,network},null,2));
}catch(e){await fs.writeFile('browser-qa.json',JSON.stringify({status:'FAIL',checks,errors,network,error:e.message},null,2));throw e}
finally{await browser.close()}
