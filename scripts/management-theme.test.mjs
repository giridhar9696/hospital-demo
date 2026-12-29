import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('management palette is scoped and covers standalone clinical/receipt and auth routes',async()=>{
 const css=(await readFile('src/frontend/styles/management.css','utf8')).replace(/\/\*[\s\S]*?\*\//g,'');
 for(const color of ['#E63946','#F1FAEE','#A8DADC','#457B9D','#1D3557'])assert.ok(css.includes(color));
 for(const match of css.matchAll(/([^{}]+)\{/g)){const selector=match[1].trim();if(!selector.startsWith('@'))assert.ok(selector.startsWith('.management-theme'),`Unscoped selector: ${selector}`);}
 for(const route of ['staff','reception','laboratory','pharmacy','inpatient'])assert.ok((await readFile(`src/app/${route}/layout.tsx`,'utf8')).includes('<ManagementTheme>'));
 assert.ok(!css.includes('.management-theme aside'), 'Only the portal sidebar receives inverse colours');
 assert.ok((await readFile('src/app/(auth)/layout.tsx','utf8')).includes('management-theme'));
 assert.ok((await readFile('src/frontend/components/common/portal-shell.tsx','utf8')).includes('management-theme'));
 for(const route of ['admin','patient'])assert.ok((await readFile(`src/app/${route}/layout.tsx`,'utf8')).includes('PortalShell'));
 assert.ok(!(await readFile('src/app/(public)/layout.tsx','utf8')).includes('management-theme'));
});
test('management reading and action colour pairs retain text contrast',()=>{
 const light=hex=>{const v=hex.match(/[0-9a-f]{2}/gi).map(h=>parseInt(h,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
 const contrast=(a,b)=>{const x=light(a),y=light(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 for(const [a,b] of [['1D3557','F1FAEE'],['1D3557','A8DADC'],['415D75','FFFFFF'],['A51D30','FFFFFF']])assert.ok(contrast(a,b)>=4.5,`${a}/${b} text contrast`);
});
