const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
test('ruby expansion reuses lines and invalidates when names or token arrays change',()=>{
 const window={rubies:{1:{to_customer:{body:{lines:[[{t:'{{user_name}}',isVariable:true}],[{t:'確認',r:'かくにん'}]]}}}}};
 const context=vm.createContext({window});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../30_src/scripts/ruby.js'),'utf8'),context);
 const first=window.getExpandedLineCharacters(1,0);
 assert.strictEqual(window.getExpandedLineCharacters(1,0),first);
 assert.strictEqual(window.getAllLinesCharacters(1)[0],first);
 window.setReplacementValues({'{{user_name}}':'新しい担当'});
 const changed=window.getExpandedLineCharacters(1,0);
 assert.notStrictEqual(changed,first);assert.equal(changed.map(c=>c.char).join(''),'新しい担当');
 assert.equal(window.getExpandedLineCharacters(1,1)[0].ruby,'かくにん');
 window.rubies[1].to_customer.body.lines[0]=[{t:'置換後'}];
 assert.equal(window.getExpandedLineCharacters(1,0).map(c=>c.char).join(''),'置換後');
 assert.equal(window.getExpandedLineCharacters(99,0).length,0);
});
