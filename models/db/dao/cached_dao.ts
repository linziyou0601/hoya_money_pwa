export default class CachedDao {
    cacheRateMap = reactive<{ [key: string]: any }>({});
    dbMetaMap = reactive<{ [key: string]: any }>({});
    dbCache: any = {};

    putDbCache(json: any, queryDocs?: string[]): void {
        // 計算dbMetaMap
        for (let key in this.dbMetaMap) {
            delete this.dbMetaMap[key];
        }
        Object.assign(this.dbMetaMap, json.dbMeta ?? {});

        // 計算dbCache
        delete json.dbMeta;
        // 若有queryDocs，則僅取得該資料；否則取得全部資料；但忽略user及announcements
        const ignoreKeys = ['user', 'announcements'];
        for (let key in json) {
            if (queryDocs === undefined || queryDocs.includes(key) || ignoreKeys.includes(key)) {
                this.dbCache[key] = json[key];
            }
        }
    }        

    putExRateData(exRate: { [key: string]: any }): void {
        // 計算cacheRateMap
        for (let key in this.cacheRateMap) {
            delete this.cacheRateMap[key];
        }
        Object.assign(this.cacheRateMap, exRate);
    }

    clearAll(): void {
        for (let key in this.cacheRateMap) {
            delete this.cacheRateMap[key];
        }
        for (let key in this.dbMetaMap) {
            delete this.dbMetaMap[key];
        }
        for (let key in this.dbCache) {
            delete this.dbCache[key];
        }
    }
}