let connection;

function database() {
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('workbooks-town-gallery', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('works', {keyPath: 'id'});
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        connection = undefined;
      };
      db.onclose = () => { connection = undefined; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {
    connection = undefined;
    throw error;
  });
  return connection;
}

async function transact(mode, action) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('works', mode);
    const request = action(transaction.objectStore('works'), transaction);
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error || new Error('作品を保存できませんでした'));
  });
}

export const listWorks = () => transact('readonly', store => store.getAll());
export const addWork = work => transact('readwrite', store => store.add(work));
export const deleteWork = (id, replacement) => transact('readwrite', store => {
  if (replacement) store.add(replacement);
  return store.delete(id);
});
export const updateWork = work => transact('readwrite', (store, transaction) => {
  const existing = store.getKey(work.id);
  existing.onsuccess = () => {
    if (existing.result === undefined) transaction.abort();
    else store.put(work);
  };
  return existing;
});
