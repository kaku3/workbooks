import {contentBase} from './content-base.js';
// Wait for the shared data before constructing shops, in either source or publication layouts.
await import(new URL('assets/content-data.js',contentBase).href);
const content = window.workbooksContent;
const contentURL = path => new URL(path, contentBase).href;
const shops=[
{model:0,name:'駅',en:'STATION',desc:'街の入口',color:0xc9bca3,roof:0x587b89,kind:'station'},
{model:6,name:'学びのアトリエ',en:'WORKSHOP',desc:'カジュアル｜仕事の合間に、ひとつ。',color:0xc9bca3,roof:0x587b89,category:'casual'},
{model:1,name:'喫茶 じっくり',en:'CAFE',desc:'じっくり｜腰を据えて考える時間。',color:0xd9b383,roof:0x795346,category:'deep'},
{model:2,name:'町の研究所',en:'LAB',desc:'AI・思考｜コードを読み、考える。',color:0xa8bcb8,roof:0x536e75,category:'thinking'},
{model:7,name:'まちの広場',en:'PARK',desc:'緑の広場で、ひと休み。',kind:'park'},
{model:3,name:'市民会館',en:'HALL',desc:'基礎・社会人力｜仕事の土台を育てる。',color:0xd0b9a4,roof:0x837e69,category:'basics'},
{model:4,name:'ゲームセンター',en:'ARCADE',desc:'Pick Up｜仕事を疑似体験。',color:0xcda08e,roof:0x755d83,kind:'pickups'},
{model:5,name:'うんちく書房',en:'BOOKS',desc:'気になる本を、パラパラと。',color:0xd8c8a5,roof:0x78664c,kind:'books'}];
shops.forEach((shop,index) => {
  shop.x=index*12;
  if(shop.kind==='station'||shop.kind==='park'){shop.items=[];return;}
  if (shop.kind === 'pickups') {
    shop.items = content.pickups.map(item => ({...item, image:item.poster, imageAlt:item.title, description:item.description.join(' ')}));
  } else if (shop.kind === 'books') {
    shop.items = content.readings.map((book, bookIndex) => ({title:book.title, description:book.subtitle, kind:'book', bookIndex}));
  } else {
    shop.items = content.categories.find(category => category.id === shop.category)?.items || [];
  }
});
const copies=['ちょっとした時間に、頭の体操。','たまには、じっくり考えてみる。','AI時代の働き方を考える。','日常を、ちょっとよくする教養。','仕事の経験を、ゲームで。',content.readings[0].title];
copies.splice(1,0,copies[0]);
copies[0]="WORKBOOKS TOWN";
copies.splice(4,0,'緑の広場で、ひと休み。');
shops.forEach((shop,index)=>shop.copy=copies[index]);
export {content,contentURL,shops};
