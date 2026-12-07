// The working files can also be opened directly from the repository in Live Server.
export function contentBaseFor(moduleURL) {
  const town=new URL('../',moduleURL);
  return new URL(town.pathname.endsWith('/27_town/src/')?'../../docs/':'../',town);
}
export const contentBase=contentBaseFor(import.meta.url);
export const directSource=new URL('../',import.meta.url).pathname.endsWith('/27_town/src/');
