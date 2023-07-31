export default class CachedDao {
    cacheRateMap = reactive<{ [key: string]: any }>({});
    dbMetaMap = reactive<{ [key: string]: any }>({});
    dbCache: any = {};

    putDbCache(json: any): void {
        // 計算dbMetaMap
        for (let key in this.dbMetaMap) {
            delete this.dbMetaMap[key];
        }
        Object.assign(this.dbMetaMap, json.dbMeta ?? {});

        // 計算dbCache
        delete json.dbMeta;
        this.dbCache = json;
    }        

    putExRateData: (exRate: { [key: string]: any }) => void = (exRate) => {
        // 計算cacheRateMap
        for (let key in this.cacheRateMap) {
            delete this.cacheRateMap[key];
        }
        Object.assign(this.cacheRateMap, exRate);
    }
}