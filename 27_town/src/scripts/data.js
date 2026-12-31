import {contentBase} from './content-base.js';
import {LEFT_EDGE} from './movement.js';
// Wait for the shared data before constructing shops, in either source or publication layouts.
await import(new URL('assets/content-data.js',contentBase).href);
const content = window.workbooksContent;
const contentURL = path => new URL(path, contentBase).href;
const shops=[
{model:0,width:9.5,name:'駅',en:'STATION',desc:'街の入口',color:0xc9bca3,roof:0x587b89,kind:'station'},
{model:6,width:8,name:'学びのアトリエ',en:'WORKSHOP',desc:'カジュアル｜仕事の合間に、ひとつ。',color:0xc9bca3,roof:0x587b89,category:'casual'},
{model:1,width:6.8,name:'喫茶 じっくり',en:'CAFE',desc:'じっくり｜腰を据えて考える時間。',color:0xd9b383,roof:0x795346,category:'deep'},
{model:2,width:8.2,name:'町の研究所',en:'LAB',desc:'AI・思考｜コードを読み、考える。',color:0xa8bcb8,roof:0x536e75,category:'thinking'},
{model:7,width:10.6,name:'まちの広場',en:'PARK',desc:'緑の広場で、ひと休み。',kind:'park'},
{model:3,width:9.6,name:'市民会館',en:'HALL',desc:'基礎・社会人力｜仕事の土台を育てる。',color:0xd0b9a4,roof:0x837e69,category:'basics'},
{model:8,width:8.8,name:'コウカンゲン',company:'株式会社',en:'OFFICE',desc:'Pick Up｜仕事を疑似体験。',kind:'pickups'},
{model:5,width:7,name:'うんちく書房',en:'BOOKS',desc:'気になる本を、パラパラと。',color:0xd8c8a5,roof:0x78664c,kind:'books'},
{model:4,width:7.8,name:'MONACa',en:'ARCADE',color:0xcda08e,roof:0x755d83,kind:'arcade'},
{model:9,width:6.8,x:LEFT_EDGE,name:'ドット堂',en:'GALLERY',kind:'gallery',href:'shops/gallery/index.html',returnId:'town/shops/gallery'}];
shops.forEach((shop,index) => {
  shop.x??=index*12;
  if(['station','park','arcade','gallery'].includes(shop.kind)){shop.items=[];return;}
  if (shop.kind === 'pickups') {
    shop.items = content.pickups.map(item => ({...item, image:item.poster, imageAlt:item.title, description:item.description.join(' ')}));
  } else if (shop.kind === 'books') {
    shop.items = content.readings.map((book, bookIndex) => ({title:book.title, description:book.subtitle, kind:'book', bookIndex}));
  } else {
    shop.items = content.categories.find(category => category.id === shop.category)?.items || [];
  }
});
export {content,contentURL,shops};
