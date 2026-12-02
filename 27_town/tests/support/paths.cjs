const path=require('node:path');
const docs=path.resolve(__dirname,'../../..','docs');
const source=path.resolve(__dirname,'../../src');
const within=(root,file)=>file.startsWith(root+path.sep);

function resolveFile(root,pathname) {
  const file=path.resolve(root,pathname);
  const town=path.join(docs,'town');
  return file===town||within(town,file)
    ? path.resolve(source,path.relative(town,file)) : file;
}
function isServable(file) { return within(docs,file)||within(source,file); }
module.exports={resolveFile,isServable};
