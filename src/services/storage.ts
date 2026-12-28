import { SareeDesign, Order, User, SearchLog, LoginLog } from '../types';
import { STARTER_DESIGNS } from '../data/seed';
import { SAMPLE_ORDERS } from '../data/products';

const DB_NAME = 'HandloomDesignNetworkDB';
const DB_VERSION = 1;
const STORE_DESIGNS = 'designs';
const STORE_ORDERS = 'orders';
const STORE_SEARCHES = 'searches';
const STORE_LOGINS = 'logins';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_DESIGNS)) {
        db.createObjectStore(STORE_DESIGNS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ORDERS)) {
        db.createObjectStore(STORE_ORDERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SEARCHES)) {
        db.createObjectStore(STORE_SEARCHES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_LOGINS)) {
        db.createObjectStore(STORE_LOGINS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const StorageRepo = {
  async init(): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_DESIGNS, STORE_ORDERS], 'readwrite');
      const designStore = tx.objectStore(STORE_DESIGNS);
      const orderStore = tx.objectStore(STORE_ORDERS);

      const countReq = designStore.count();
      countReq.onsuccess = () => {
        if (countReq.result === 0) {
          // Seed initial starter designs
          STARTER_DESIGNS.forEach((d) => designStore.put(d));
        }
      };

      const orderCountReq = orderStore.count();
      orderCountReq.onsuccess = () => {
        if (orderCountReq.result === 0) {
          SAMPLE_ORDERS.forEach((o) => orderStore.put(o));
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async getAllDesigns(): Promise<SareeDesign[]> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DESIGNS, 'readonly');
      const store = tx.objectStore(STORE_DESIGNS);
      const req = store.getAll();
      req.onsuccess = () => {
        const results = req.result as SareeDesign[];
        if (!results || results.length === 0) {
          resolve(STARTER_DESIGNS);
        } else {
          resolve(results);
        }
      };
      req.onerror = () => reject(req.error);
    });
  },

  async saveDesign(design: SareeDesign): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DESIGNS, 'readwrite');
      const store = tx.objectStore(STORE_DESIGNS);
      const req = store.put(design);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async deleteDesign(id: string): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DESIGNS, 'readwrite');
      const store = tx.objectStore(STORE_DESIGNS);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async getAllOrders(): Promise<Order[]> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ORDERS, 'readonly');
      const store = tx.objectStore(STORE_ORDERS);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async saveOrder(order: Order): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ORDERS, 'readwrite');
      const store = tx.objectStore(STORE_ORDERS);
      const req = store.put(order);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async updateOrderStatus(orderId: string, status: Order['status']): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ORDERS, 'readwrite');
      const store = tx.objectStore(STORE_ORDERS);
      const getReq = store.get(orderId);
      getReq.onsuccess = () => {
        const order = getReq.result as Order;
        if (order) {
          order.status = status;
          store.put(order);
        }
        resolve();
      };
      getReq.onerror = () => reject(getReq.error);
    });
  },

  async logSearch(query: string, user?: User | null, resultsCount = 0): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_SEARCHES, 'readwrite');
      const store = tx.objectStore(STORE_SEARCHES);
      const log: SearchLog = {
        id: 'sch-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        userId: user?.id || 'guest',
        userName: user?.name || 'Guest Explorer',
        query,
        timestamp: new Date().toISOString(),
        resultsCount
      };
      store.put(log);
      tx.oncomplete = () => resolve();
    });
  },

  async getSearchHistory(): Promise<SearchLog[]> {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_SEARCHES, 'readonly');
      const store = tx.objectStore(STORE_SEARCHES);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result || []).reverse().slice(0, 50));
      req.onerror = () => resolve([]);
    });
  },

  async logLogin(user: User): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_LOGINS, 'readwrite');
      const store = tx.objectStore(STORE_LOGINS);
      const log: LoginLog = {
        id: 'log-' + Date.now(),
        userId: user.id,
        userName: user.name,
        email: user.email,
        role: user.role,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        ipAddress: '127.0.0.1 (Local Session)'
      };
      store.put(log);
      tx.oncomplete = () => resolve();
    });
  },

  async getLoginHistory(): Promise<LoginLog[]> {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_LOGINS, 'readonly');
      const store = tx.objectStore(STORE_LOGINS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result || []).reverse().slice(0, 50));
      req.onerror = () => resolve([]);
    });
  }
};
