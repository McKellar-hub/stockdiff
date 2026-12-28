#!/usr/bin/env node
import fs from 'node:fs/promises';
import {reconcileCSV,exportCSV} from './core.mjs';
const [a,b,out]=process.argv.slice(2);
if(!a||!b||!out){console.error('Usage: node cli.mjs theorique.csv physique.csv rapport.csv');process.exit(2)}
try{
 const paths=await Promise.all([a,b].map(x=>fs.realpath(x)));
 const {resolve}=await import('node:path');const target=resolve(out);
 if(paths.includes(target))throw Error('Le rapport ne doit pas écraser un fichier source.');
 const result=reconcileCSV(await fs.readFile(paths[0],'utf8'),await fs.readFile(paths[1],'utf8'));
 await fs.writeFile(target,exportCSV(result.lines),{encoding:'utf8',flag:'wx'});
 console.log(JSON.stringify(result.summary,null,2));
}catch(e){console.error(e.message);process.exitCode=1}
