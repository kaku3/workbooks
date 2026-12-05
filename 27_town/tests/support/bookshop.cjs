async function openBookshop(page) {
  await page.waitForFunction(()=>!document.body.classList.contains('town-loading'));
  // Native dialog close events run in a later task than the click/key dispatch.
  await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,0)));
  if(await page.$eval('#book',node=>node.open)){
    await page.click('#shut');await page.waitForFunction(()=>document.querySelector('#bookshop').open);
  }
  if(!await page.$eval('#bookshop',node=>node.open)) {
    await page.click('#all');await page.click('#catalogItems .bookshop-entry');
  }
  await page.waitForFunction(()=>document.querySelector('#bookshop').open);
}
async function chooseBook(page,index=0) {
  await openBookshop(page);
  await page.click(`#bookshopGrid button:nth-child(${index+1})`);
  await page.waitForFunction(()=>document.querySelector('#book').open);
}
module.exports={openBookshop,chooseBook};
