import fs from 'node:fs/promises';
const core=(await fs.readFile('core.mjs','utf8')).replace(/^export /gm,'');
const data={theoretical:await fs.readFile('theorique.csv','utf8'),physical:await fs.readFile('physique.csv','utf8')};
let html=(await fs.readFile('template.html','utf8')).replace('/*__CORE__*/',()=>core).replace('/*__DATA__*/',()=>JSON.stringify(data).replace(/</g,'\\u003c'));
await fs.writeFile('index.html',html);
