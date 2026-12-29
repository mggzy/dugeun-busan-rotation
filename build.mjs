import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const root=import.meta.dirname;
let source=readFileSync(resolve(root,'worker.js'),'utf8');
source=source.replace('__INDEX_HTML__',JSON.stringify(readFileSync(resolve(root,'index.html'),'utf8'))).replace('__ADMIN_HTML__',JSON.stringify(readFileSync(resolve(root,'admin.html'),'utf8')));
mkdirSync(resolve(root,'dist/server'),{recursive:true});
writeFileSync(resolve(root,'dist/server/index.js'),source);
